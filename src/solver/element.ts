import type { Material, Member, MemberLoad, Node, SectionProps, Vec3 } from '../types/model.ts';
import { invert, type Matrix, zeros } from './linalg.ts';

export const GRAVITY = 9.80665;

/* ------------------------------- Vetores ------------------------------- */

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
export const scale = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const unit = (a: Vec3): Vec3 => scale(a, 1 / norm(a));

/**
 * Eixos locais da barra (linhas da matriz de rotação 3×3).
 * x' = do nó i para o nó j.
 * Barras não verticais: z' = x' × Z (horizontal), y' = z' × x' (aponta "para cima").
 * Barras verticais: y' = X global, z' = x' × y'.
 * O ângulo β gira y' e z' em torno de x'.
 */
export function localAxes(pi: Vec3, pj: Vec3, betaDeg = 0): { L: number; ex: Vec3; ey: Vec3; ez: Vec3 } {
  const d = sub(pj, pi);
  const L = norm(d);
  const ex = scale(d, 1 / L);
  let ey: Vec3, ez: Vec3;
  if (Math.abs(ex[2]) > 0.999) {
    ey = [1, 0, 0];
    ez = unit(cross(ex, ey));
    ey = cross(ez, ex);
  } else {
    ez = unit(cross(ex, [0, 0, 1]));
    ey = cross(ez, ex);
  }
  if (betaDeg) {
    const b = (betaDeg * Math.PI) / 180;
    const c = Math.cos(b), s = Math.sin(b);
    const ey2 = add(scale(ey, c), scale(ez, s));
    const ez2 = add(scale(ey, -s), scale(ez, c));
    ey = ey2;
    ez = ez2;
  }
  return { L, ex, ey, ez };
}

/** Matriz de transformação 12×12: d_local = T · d_global. */
export function transformation(ex: Vec3, ey: Vec3, ez: Vec3): Matrix {
  const R = [ex, ey, ez];
  const T = zeros(12);
  for (let b = 0; b < 4; b++)
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) T[3 * b + r][3 * b + c] = R[r][c];
  return T;
}

/**
 * Matriz de rigidez local 12×12 de barra de pórtico espacial.
 * GL por nó: [u, v, w, θx, θy, θz]. Φ = 0 → Euler-Bernoulli; Φ > 0 → Timoshenko.
 */
export function localStiffness(
  L: number,
  E: number,
  G: number,
  p: SectionProps,
  timoshenko: boolean,
): Matrix {
  const k = zeros(12);
  const EA = (E * p.A) / L;
  const GJ = (G * p.J) / L;
  const phiY = timoshenko ? (12 * E * p.Iz) / (G * p.Asy * L * L) : 0; // flexão no plano xy
  const phiZ = timoshenko ? (12 * E * p.Iy) / (G * p.Asz * L * L) : 0; // flexão no plano xz

  // Axial
  k[0][0] = EA; k[0][6] = -EA; k[6][0] = -EA; k[6][6] = EA;
  // Torção
  k[3][3] = GJ; k[3][9] = -GJ; k[9][3] = -GJ; k[9][9] = GJ;

  // Flexão no plano xy (em torno de z): GL [1, 5, 7, 11]
  {
    const c = (E * p.Iz) / (L ** 3 * (1 + phiY));
    const idx = [1, 5, 7, 11];
    const m = [
      [12, 6 * L, -12, 6 * L],
      [6 * L, (4 + phiY) * L * L, -6 * L, (2 - phiY) * L * L],
      [-12, -6 * L, 12, -6 * L],
      [6 * L, (2 - phiY) * L * L, -6 * L, (4 + phiY) * L * L],
    ];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) k[idx[a]][idx[b]] = c * m[a][b];
  }
  // Flexão no plano xz (em torno de y): GL [2, 4, 8, 10]
  {
    const c = (E * p.Iy) / (L ** 3 * (1 + phiZ));
    const idx = [2, 4, 8, 10];
    const m = [
      [12, -6 * L, -12, -6 * L],
      [-6 * L, (4 + phiZ) * L * L, 6 * L, (2 - phiZ) * L * L],
      [-12, 6 * L, 12, 6 * L],
      [-6 * L, (2 - phiZ) * L * L, 6 * L, (4 + phiZ) * L * L],
    ];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) k[idx[a]][idx[b]] = c * m[a][b];
  }
  return k;
}

/** Cargas da barra decompostas nos eixos locais. */
export interface LocalLoads {
  qx: number;
  qy: number;
  qz: number;
  points: { a: number; Px: number; Py: number; Pz: number }[];
}

export function memberLocalLoads(
  loads: MemberLoad[],
  axes: { L: number; ex: Vec3; ey: Vec3; ez: Vec3 },
  selfWeightPerLength: number,
): LocalLoads {
  const { L, ex, ey, ez } = axes;
  const toLocal = (g: Vec3): Vec3 => [dot(ex, g), dot(ey, g), dot(ez, g)];
  const dirVec = (load: MemberLoad): Vec3 => {
    switch (load.direction) {
      case 'X': return toLocal([load.value, 0, 0]);
      case 'Y': return toLocal([0, load.value, 0]);
      case 'Z': return toLocal([0, 0, load.value]);
      case 'x': return [load.value, 0, 0];
      case 'y': return [0, load.value, 0];
      case 'z': return [0, 0, load.value];
    }
  };
  const res: LocalLoads = { qx: 0, qy: 0, qz: 0, points: [] };
  if (selfWeightPerLength) {
    const q = toLocal([0, 0, -selfWeightPerLength]);
    res.qx += q[0]; res.qy += q[1]; res.qz += q[2];
  }
  for (const load of loads) {
    const v = dirVec(load);
    if (load.kind === 'distribuida') {
      res.qx += v[0]; res.qy += v[1]; res.qz += v[2];
    } else {
      res.points.push({ a: Math.min(Math.max(load.position, 0), 1) * L, Px: v[0], Py: v[1], Pz: v[2] });
    }
  }
  return res;
}

/**
 * Esforços de engastamento perfeito (reações das extremidades sobre a barra
 * bi-engastada) em coordenadas locais. Inclui correção de Timoshenko para
 * cargas concentradas.
 */
export function fixedEndForces(L: number, loads: LocalLoads, phiY: number, phiZ: number): number[] {
  const f = new Array<number>(12).fill(0);
  const { qx, qy, qz } = loads;

  // Distribuídas uniformes (independem de Φ)
  f[0] -= (qx * L) / 2; f[6] -= (qx * L) / 2;
  f[1] -= (qy * L) / 2; f[7] -= (qy * L) / 2;
  f[5] -= (qy * L * L) / 12; f[11] += (qy * L * L) / 12;
  f[2] -= (qz * L) / 2; f[8] -= (qz * L) / 2;
  f[4] += (qz * L * L) / 12; f[10] -= (qz * L * L) / 12;

  for (const { a, Px, Py, Pz } of loads.points) {
    const b = L - a;
    f[0] -= (Px * b) / L;
    f[6] -= (Px * a) / L;
    // Plano xy
    {
      const MA = (Py * a * b * (b + (phiY * L) / 2)) / (L * L * (1 + phiY));
      const MB = (Py * a * b * (a + (phiY * L) / 2)) / (L * L * (1 + phiY));
      const VA = (Py * b + MA - MB) / L;
      const VB = Py - VA;
      f[1] -= VA; f[7] -= VB;
      f[5] -= MA; f[11] += MB;
    }
    // Plano xz
    {
      const MA = (Pz * a * b * (b + (phiZ * L) / 2)) / (L * L * (1 + phiZ));
      const MB = (Pz * a * b * (a + (phiZ * L) / 2)) / (L * L * (1 + phiZ));
      const VA = (Pz * b + MA - MB) / L;
      const VB = Pz - VA;
      f[2] -= VA; f[8] -= VB;
      f[4] += MA; f[10] -= MB;
    }
  }
  return f;
}

/** Índices locais dos GL liberados a partir das rótulas da barra. */
export function releasedDofs(member: Member): number[] {
  const r: number[] = [];
  const { start, end } = member.releases;
  if (start.N) r.push(0);
  if (start.T) r.push(3);
  if (start.My) r.push(4);
  if (start.Mz) r.push(5);
  if (end.N) r.push(6);
  if (end.T) r.push(9);
  if (end.My) r.push(10);
  if (end.Mz) r.push(11);
  return r;
}

/**
 * Condensação estática dos GL liberados:
 *   K* = Kcc − Kcr·Krr⁻¹·Krc,   f* = fc − Kcr·Krr⁻¹·fr
 * Linhas e colunas liberadas ficam nulas (esforço nulo nas rótulas).
 */
export function condense(k: Matrix, f: number[], released: number[]): { k: Matrix; f: number[] } {
  if (!released.length) return { k, f };
  const kept = Array.from({ length: 12 }, (_, i) => i).filter((i) => !released.includes(i));
  let maxDiag = 0;
  for (let i = 0; i < 12; i++) maxDiag = Math.max(maxDiag, Math.abs(k[i][i]));
  const Krr = released.map((r) => released.map((c) => k[r][c]));
  // Regularização mínima para liberações que geram mecanismo local (ex.: torção liberada nas duas pontas)
  for (let i = 0; i < Krr.length; i++) Krr[i][i] += maxDiag * 1e-12;
  const KrrInv = invert(Krr);

  const kOut = zeros(12);
  const fOut = new Array<number>(12).fill(0);
  for (const a of kept) {
    // Kcr · Krr⁻¹
    const row = released.map((_, q) => released.reduce((s, r, p) => s + k[a][r] * KrrInv[p][q], 0));
    for (const b of kept) {
      kOut[a][b] = k[a][b] - row.reduce((s, v, q) => s + v * k[released[q]][b], 0);
    }
    fOut[a] = f[a] - row.reduce((s, v, q) => s + v * f[released[q]], 0);
  }
  return { k: kOut, f: fOut };
}

export function timoshenkoFactors(L: number, mat: Material, p: SectionProps, timoshenko: boolean) {
  if (!timoshenko) return { phiY: 0, phiZ: 0 };
  return {
    phiY: (12 * mat.E * p.Iz) / (mat.G * p.Asy * L * L),
    phiZ: (12 * mat.E * p.Iy) / (mat.G * p.Asz * L * L),
  };
}

export function nodePos(n: Node): Vec3 {
  return [n.x, n.y, n.z];
}
