import type {
  AnalysisResult,
  MemberResult,
  MemberStation,
  StructuralModel,
  Vec3,
} from '../types/model.ts';
import {
  GRAVITY,
  condense,
  fixedEndForces,
  localAxes,
  localStiffness,
  memberLocalLoads,
  nodePos,
  releasedDofs,
  timoshenkoFactors,
  transformation,
} from './element.ts';
import { SingularMatrixError, matMul, matVec, solveBandedSPD, transpose, zeros } from './linalg.ts';
import { computeSectionProps } from './sectionProps.ts';

const DOF_NAMES = ['ux', 'uy', 'uz', 'rx', 'ry', 'rz'];
const N_SEGMENTS = 40;
/** Limite de flecha usual para vigas (L/250). */
export const DEFLECTION_DIVISOR = 250;
/** Limite de deslocamento horizontal relativo à base (h/400, NBR 8800). */
export const DRIFT_DIVISOR = 400;

function emptyResult(error?: string): AnalysisResult {
  return {
    ok: false,
    error,
    displacements: new Map(),
    reactions: new Map(),
    members: new Map(),
    summary: {
      maxDisp: 0, maxDispNode: null, maxMoment: 0, maxShear: 0, maxAxial: 0,
      maxSigma: 0, maxVonMises: 0, maxUtilization: 0,
      maxRelDeflection: 0, deflectionRatio: 0, maxDrift: 0, driftRatio: 0, pass: false,
    },
  };
}

/**
 * Análise linear elástica de pórtico espacial pelo Método da Rigidez Direta.
 */
export function analyze(model: StructuralModel): AnalysisResult {
  const { nodes, members } = model;
  if (!nodes.length || !members.length) return emptyResult('Modelo sem nós ou barras.');

  const nodeIndex = new Map(nodes.map((n, i) => [n.id, i]));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const sections = new Map(model.sections.map((s) => [s.id, s]));
  const materials = new Map(model.materials.map((m) => [m.id, m]));
  const ndof = nodes.length * 6;

  const K = zeros(ndof);
  const F = new Array<number>(ndof).fill(0);

  // ---------------- Montagem das barras ----------------
  type Prepared = {
    id: number;
    dofs: number[];
    T: number[][];
    k: number[][];
    f: number[];
    L: number;
    axes: ReturnType<typeof localAxes>;
    loads: ReturnType<typeof memberLocalLoads>;
    props: ReturnType<typeof computeSectionProps>;
    E: number;
    G: number;
    fy: number;
    timoshenko: boolean;
  };
  const prepared: Prepared[] = [];

  for (const m of members) {
    const ni = nodeById.get(m.i), nj = nodeById.get(m.j);
    const sec = sections.get(m.sectionId), mat = materials.get(m.materialId);
    if (!ni || !nj) return emptyResult(`Barra ${m.id}: nó inexistente.`);
    if (!sec || !mat) return emptyResult(`Barra ${m.id}: seção ou material não definido.`);
    const axes = localAxes(nodePos(ni), nodePos(nj), m.beta);
    if (axes.L < 1e-9) return emptyResult(`Barra ${m.id}: comprimento nulo.`);

    const props = computeSectionProps(sec);
    const timo = m.theory === 'timoshenko';
    const kLoc = localStiffness(axes.L, mat.E, mat.G, props, timo);
    const { phiY, phiZ } = timoshenkoFactors(axes.L, mat, props, timo);
    const loads = memberLocalLoads(
      model.memberLoads.filter((l) => l.member === m.id),
      axes,
      model.selfWeight ? mat.rho * GRAVITY * props.A : 0,
    );
    const fLoc = fixedEndForces(axes.L, loads, phiY, phiZ);
    const cond = condense(kLoc, fLoc, releasedDofs(m));
    const T = transformation(axes.ex, axes.ey, axes.ez);
    const Tt = transpose(T);
    const kG = matMul(matMul(Tt, cond.k), T);
    const fG = matVec(Tt, cond.f);

    const a = nodeIndex.get(m.i)! * 6, b = nodeIndex.get(m.j)! * 6;
    const dofs = [...Array(6).keys()].map((q) => a + q).concat([...Array(6).keys()].map((q) => b + q));
    for (let r = 0; r < 12; r++) {
      F[dofs[r]] -= fG[r]; // cargas nodais equivalentes
      for (let c = 0; c < 12; c++) K[dofs[r]][dofs[c]] += kG[r][c];
    }
    prepared.push({
      id: m.id, dofs, T, k: cond.k, f: cond.f, L: axes.L, axes, loads, props,
      E: mat.E, G: mat.G, fy: mat.fy, timoshenko: timo,
    });
  }

  // ---------------- Cargas nodais ----------------
  for (const nl of model.nodalLoads) {
    const idx = nodeIndex.get(nl.node);
    if (idx === undefined) continue;
    for (let q = 0; q < 6; q++) F[idx * 6 + q] += nl.F[q];
  }

  // ---------------- Condições de contorno ----------------
  const restrained = new Array<boolean>(ndof).fill(false);
  nodes.forEach((n, i) => n.restraints.forEach((r, q) => { if (r) restrained[i * 6 + q] = true; }));

  let maxDiag = 0;
  for (let i = 0; i < ndof; i++) maxDiag = Math.max(maxDiag, Math.abs(K[i][i]));
  // GL livres sem rigidez alguma (ex.: rotação de nó onde todas as barras são rotuladas)
  // são suprimidos, pois não afetam o equilíbrio.
  const suppressed = new Array<boolean>(ndof).fill(false);
  for (let i = 0; i < ndof; i++) {
    if (!restrained[i] && Math.abs(K[i][i]) < maxDiag * 1e-10) suppressed[i] = true;
  }
  const free = [...Array(ndof).keys()].filter((i) => !restrained[i] && !suppressed[i]);
  const Kff = free.map((r) => free.map((c) => K[r][c]));
  const Ff = free.map((r) => F[r]);

  let df: number[] = [];
  try {
    if (free.length) df = solveBandedSPD(Kff, Ff);
  } catch (e) {
    if (e instanceof SingularMatrixError) {
      const g = free[e.pivotIndex];
      const node = nodes[Math.floor(g / 6)];
      return emptyResult(
        `Estrutura hipostática (mecanismo) — verifique apoios e rótulas próximo ao nó ${node.id} (${DOF_NAMES[g % 6]}).`,
      );
    }
    throw e;
  }
  const D = new Array<number>(ndof).fill(0);
  free.forEach((g, k) => (D[g] = df[k]));

  // ---------------- Deslocamentos e reações ----------------
  const displacements = new Map<number, number[]>();
  nodes.forEach((n, i) => displacements.set(n.id, D.slice(i * 6, i * 6 + 6)));

  const KD = matVec(K, D);
  const reactions = new Map<number, number[]>();
  nodes.forEach((n, i) => {
    if (!n.restraints.some(Boolean)) return;
    reactions.set(
      n.id,
      n.restraints.map((r, q) => (r ? KD[i * 6 + q] - F[i * 6 + q] : 0)),
    );
  });

  // ---------------- Esforços internos ----------------
  const memberResults = new Map<number, MemberResult>();
  const summary = emptyResult().summary;

  for (const p of prepared) {
    const dG = p.dofs.map((g) => D[g]);
    const dL = matVec(p.T, dG);
    const endF = matVec(p.k, dL).map((v, i) => v + p.f[i]);
    const stations = computeStations(p, endF, dL);
    let maxVM = 0;
    let maxDisp = 0;
    let maxRel = 0;
    const d1 = stations[0].disp, d2 = stations[stations.length - 1].disp;
    for (const s of stations) {
      maxVM = Math.max(maxVM, s.vonMises);
      const mag = Math.hypot(...s.disp);
      maxDisp = Math.max(maxDisp, mag);
      const t = s.x / p.L;
      const rel = Math.hypot(
        s.disp[0] - (d1[0] + (d2[0] - d1[0]) * t),
        s.disp[1] - (d1[1] + (d2[1] - d1[1]) * t),
        s.disp[2] - (d1[2] + (d2[2] - d1[2]) * t),
      );
      maxRel = Math.max(maxRel, rel);
      summary.maxMoment = Math.max(summary.maxMoment, Math.abs(s.My), Math.abs(s.Mz));
      summary.maxShear = Math.max(summary.maxShear, Math.abs(s.Vy), Math.abs(s.Vz));
      summary.maxAxial = Math.max(summary.maxAxial, Math.abs(s.N));
      summary.maxSigma = Math.max(summary.maxSigma, s.sigma);
    }
    const utilization = maxVM / p.fy;
    summary.maxVonMises = Math.max(summary.maxVonMises, maxVM);
    summary.maxUtilization = Math.max(summary.maxUtilization, utilization);
    const ratio = maxRel / (p.L / DEFLECTION_DIVISOR);
    if (ratio > summary.deflectionRatio) {
      summary.deflectionRatio = ratio;
      summary.maxRelDeflection = maxRel;
    }
    memberResults.set(p.id, {
      id: p.id, length: p.L, endForcesLocal: endF, stations,
      maxVonMises: maxVM, utilization, maxDisp,
    });
  }

  for (const [id, d] of displacements) {
    const mag = Math.hypot(d[0], d[1], d[2]);
    if (mag > summary.maxDisp) { summary.maxDisp = mag; summary.maxDispNode = id; }
  }
  for (const mr of memberResults.values()) summary.maxDisp = Math.max(summary.maxDisp, mr.maxDisp);
  // Deslocamento horizontal dos nós em relação à cota da base (menor Z do modelo)
  const zBase = Math.min(...nodes.map((n) => n.z));
  for (const n of nodes) {
    const h = n.z - zBase;
    if (h < 1e-6) continue;
    const d = displacements.get(n.id)!;
    const drift = Math.hypot(d[0], d[1]);
    summary.maxDrift = Math.max(summary.maxDrift, drift);
    summary.driftRatio = Math.max(summary.driftRatio, drift / (h / DRIFT_DIVISOR));
  }
  summary.pass = summary.maxUtilization <= 1 && summary.deflectionRatio <= 1 && summary.driftRatio <= 1;

  return { ok: true, displacements, reactions, members: memberResults, summary };
}

/** Avalia esforços, tensões e deslocamentos ao longo da barra. */
function computeStations(
  p: {
    L: number;
    axes: { ex: Vec3; ey: Vec3; ez: Vec3 };
    loads: ReturnType<typeof memberLocalLoads>;
    props: ReturnType<typeof computeSectionProps>;
    E: number;
    G: number;
    timoshenko: boolean;
  },
  endF: number[],
  dL: number[],
): MemberStation[] {
  const { L, loads, props: sp, E, G } = p;
  const xs = new Set<number>();
  for (let k = 0; k <= N_SEGMENTS; k++) xs.add((L * k) / N_SEGMENTS);
  const eps = L * 1e-6;
  for (const pt of loads.points) {
    if (pt.a > eps) xs.add(pt.a - eps);
    if (pt.a < L - eps) xs.add(pt.a + eps);
  }
  const X = [...xs].sort((a, b) => a - b);
  const [Fx1, Fy1, Fz1, Mx1, My1, Mz1] = endF;

  const st = X.map((x) => {
    let sPx = 0, sPy = 0, sPz = 0, mPy = 0, mPz = 0;
    for (const pt of loads.points) {
      if (pt.a < x) {
        sPx += pt.Px; sPy += pt.Py; sPz += pt.Pz;
        mPy += pt.Py * (x - pt.a);
        mPz += pt.Pz * (x - pt.a);
      }
    }
    const N = -(Fx1 + loads.qx * x + sPx);
    const Vy = -(Fy1 + loads.qy * x + sPy);
    const Vz = -(Fz1 + loads.qz * x + sPz);
    const T = -Mx1;
    const Mz = -Mz1 + x * Fy1 + (loads.qy * x * x) / 2 + mPy;
    const My = -My1 - x * Fz1 - (loads.qz * x * x) / 2 - mPz;
    const sigma = Math.abs(N) / sp.A + Math.abs(Mz) / sp.Wz + Math.abs(My) / sp.Wy;
    const tau = Math.abs(Vy) / sp.Asy + Math.abs(Vz) / sp.Asz + Math.abs(T) / sp.Wt;
    return { x, N, Vy, Vz, T, My, Mz, sigma, vonMises: Math.sqrt(sigma ** 2 + 3 * tau ** 2) };
  });

  // Deslocamentos locais por integração da curvatura (e distorção, se Timoshenko),
  // ajustados linearmente às translações nodais.
  const integrate = (f: number[]) => {
    const out = [0];
    for (let k = 1; k < X.length; k++) out.push(out[k - 1] + ((f[k] + f[k - 1]) / 2) * (X[k] - X[k - 1]));
    return out;
  };
  const kappaV = st.map((s) => s.Mz / (E * sp.Iz));
  const kappaW = st.map((s) => -s.My / (E * sp.Iy));
  let vRaw = integrate(integrate(kappaV));
  let wRaw = integrate(integrate(kappaW));
  const shearV = integrate(st.map((s) => -s.Vy / (G * sp.Asy)));
  const shearW = integrate(st.map((s) => -s.Vz / (G * sp.Asz)));
  if (p.timoshenko) {
    vRaw = vRaw.map((v, k) => v + shearV[k]);
    wRaw = wRaw.map((w, k) => w + shearW[k]);
  }
  const uRaw = integrate(st.map((s) => s.N / (E * sp.A)));

  const fit = (raw: number[], a: number, b: number) => {
    const end = raw[raw.length - 1];
    return raw.map((r, k) => r + a + ((b - a - end) * X[k]) / L);
  };
  const u = fit(uRaw, dL[0], dL[6]);
  const v = fit(vRaw, dL[1], dL[7]);
  const w = fit(wRaw, dL[2], dL[8]);
  const { ex, ey, ez } = p.axes;

  return st.map((s, k) => ({
    ...s,
    disp: [
      ex[0] * u[k] + ey[0] * v[k] + ez[0] * w[k],
      ex[1] * u[k] + ey[1] * v[k] + ez[1] * w[k],
      ex[2] * u[k] + ey[2] * v[k] + ez[2] * w[k],
    ] as Vec3,
  }));
}
