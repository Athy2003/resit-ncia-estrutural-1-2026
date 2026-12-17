import * as THREE from 'three';
import type { MemberResult, MemberStation, Node, Vec3 } from '../../types/model.ts';
import type { ResultType } from '../../store/useModelStore.ts';

/** Converte coordenadas do modelo (Z para cima) para o Three.js (Y para cima). */
export const toThree = (p: Vec3): THREE.Vector3 => new THREE.Vector3(p[0], p[2], -p[1]);

export function modelBounds(nodes: Node[]) {
  if (!nodes.length) return { center: [0, 0, 0] as Vec3, size: 10 };
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const n of nodes) {
    [n.x, n.y, n.z].forEach((v, k) => { min[k] = Math.min(min[k], v); max[k] = Math.max(max[k], v); });
  }
  const center = min.map((v, k) => (v + max[k]) / 2) as Vec3;
  const size = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1);
  return { center, size };
}

/** Interpola linearmente o resultado da barra na posição x. */
export function sampleStation(res: MemberResult, x: number): MemberStation {
  const st = res.stations;
  if (x <= st[0].x) return st[0];
  if (x >= st[st.length - 1].x) return st[st.length - 1];
  let lo = 0, hi = st.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (st[mid].x <= x) lo = mid; else hi = mid;
  }
  const a = st[lo], b = st[hi];
  const t = (x - a.x) / (b.x - a.x || 1);
  const lerp = (u: number, v: number) => u + (v - u) * t;
  return {
    x,
    N: lerp(a.N, b.N), Vy: lerp(a.Vy, b.Vy), Vz: lerp(a.Vz, b.Vz), T: lerp(a.T, b.T),
    My: lerp(a.My, b.My), Mz: lerp(a.Mz, b.Mz),
    sigma: lerp(a.sigma, b.sigma), vonMises: lerp(a.vonMises, b.vonMises),
    disp: [lerp(a.disp[0], b.disp[0]), lerp(a.disp[1], b.disp[1]), lerp(a.disp[2], b.disp[2])],
  };
}

/** Valor escalar do resultado exibido em uma estação. */
export function stationValue(s: MemberStation, type: ResultType): number {
  switch (type) {
    case 'vonMises': return s.vonMises;
    case 'deslocamento': return Math.hypot(...s.disp);
    case 'momento': return Math.hypot(s.My, s.Mz);
    case 'axial': return s.N;
    default: return 0;
  }
}

/** Faixa [mín, máx] do resultado em toda a estrutura. */
export function resultRange(members: Iterable<MemberResult>, type: ResultType): [number, number] {
  let min = Infinity, max = -Infinity;
  for (const m of members) for (const s of m.stations) {
    const v = stationValue(s, type);
    min = Math.min(min, v); max = Math.max(max, v);
  }
  if (!Number.isFinite(min)) return [0, 1];
  if (type === 'axial') {
    const a = Math.max(Math.abs(min), Math.abs(max), 1e-9);
    return [-a, a];
  }
  return [type === 'nenhum' ? 0 : 0, Math.max(max, 1e-12)];
}
