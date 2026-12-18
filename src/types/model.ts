/**
 * Tipos do modelo estrutural.
 * Convenções internas (SI): comprimento em m, força em N, tensão em Pa.
 * Eixo global Z é vertical (para cima). Dimensões de seção são armazenadas em mm.
 */

export type Vec3 = [number, number, number];

/** Restrições nodais na ordem [ux, uy, uz, rx, ry, rz] (true = restrito). */
export type Restraints = [boolean, boolean, boolean, boolean, boolean, boolean];

export interface Node {
  id: number;
  x: number;
  y: number;
  z: number;
  restraints: Restraints;
}

export type BeamTheory = 'euler-bernoulli' | 'timoshenko';

/** Liberações (rótulas) em uma extremidade da barra. */
export interface EndReleases {
  N: boolean; // força axial
  T: boolean; // momento torçor
  My: boolean; // momento fletor em torno de y local
  Mz: boolean; // momento fletor em torno de z local
}

export interface Member {
  id: number;
  i: number; // nó inicial
  j: number; // nó final
  sectionId: string;
  materialId: string;
  theory: BeamTheory;
  /** Ângulo de rotação da seção em torno do eixo local x (graus). */
  beta: number;
  releases: { start: EndReleases; end: EndReleases };
}

export type SectionType = 'I' | 'RHS' | 'CHS' | 'RECT' | 'CIRC' | 'CUSTOM';

/** Dimensões em mm. Nem todas se aplicam a todos os tipos. */
export interface SectionDims {
  d?: number; // altura total (I)
  bf?: number; // largura da mesa (I)
  tw?: number; // espessura da alma (I)
  tf?: number; // espessura da mesa (I)
  h?: number; // altura (RHS, RECT, CUSTOM)
  b?: number; // largura (RHS, RECT, CUSTOM)
  t?: number; // espessura da parede (RHS, CHS)
  D?: number; // diâmetro externo (CHS, CIRC)
  // Propriedades informadas manualmente (CUSTOM) — mm², mm⁴
  A?: number;
  Iy?: number;
  Iz?: number;
  J?: number;
}

export interface Section {
  id: string;
  name: string;
  type: SectionType;
  dims: SectionDims;
}

/** Propriedades geométricas calculadas (SI: m, m², m⁴, m³). */
export interface SectionProps {
  A: number;
  Iy: number; // eixo de menor inércia (em torno de y local)
  Iz: number; // eixo de maior inércia (em torno de z local)
  J: number; // constante de torção
  Asy: number; // área efetiva ao cisalhamento na direção y local
  Asz: number; // área efetiva ao cisalhamento na direção z local
  Wy: number; // módulo resistente elástico em torno de y
  Wz: number; // módulo resistente elástico em torno de z
  Wt: number; // módulo resistente à torção (τ = T / Wt)
  ymax: number;
  zmax: number;
}

export interface Material {
  id: string;
  name: string;
  E: number; // Pa
  G: number; // Pa
  rho: number; // kg/m³
  fy: number; // Pa
  color: string;
}

export interface NodalLoad {
  id: number;
  node: number;
  /** Forças (N) e momentos (N·m) nas direções globais. */
  F: [number, number, number, number, number, number];
}

/** Direção da carga: maiúscula = eixo global, minúscula = eixo local. */
export type LoadDirection = 'X' | 'Y' | 'Z' | 'x' | 'y' | 'z';

export interface MemberLoad {
  id: number;
  member: number;
  kind: 'distribuida' | 'pontual';
  direction: LoadDirection;
  /** N/m para distribuída, N para pontual. */
  value: number;
  /** Posição relativa (0–1) para carga pontual. */
  position: number;
}

export interface StructuralModel {
  nodes: Node[];
  members: Member[];
  sections: Section[];
  materials: Material[];
  nodalLoads: NodalLoad[];
  memberLoads: MemberLoad[];
  selfWeight: boolean;
}

/* ----------------------------- Resultados ----------------------------- */

export interface MemberStation {
  x: number; // posição ao longo da barra (m)
  N: number;
  Vy: number;
  Vz: number;
  T: number;
  My: number;
  Mz: number;
  sigma: number; // tensão normal máxima (Pa, valor absoluto)
  vonMises: number; // tensão equivalente de von Mises (Pa)
  /** Deslocamento global do eixo da barra neste ponto (m). */
  disp: Vec3;
}

export interface MemberResult {
  id: number;
  length: number;
  /** Esforços de extremidade em coordenadas locais (12 componentes). */
  endForcesLocal: number[];
  stations: MemberStation[];
  maxVonMises: number;
  utilization: number;
  maxDisp: number;
}

export interface AnalysisResult {
  ok: boolean;
  error?: string;
  /** Deslocamentos nodais por id de nó: [ux, uy, uz, rx, ry, rz]. */
  displacements: Map<number, number[]>;
  /** Reações por id de nó restrito: [Fx, Fy, Fz, Mx, My, Mz]. */
  reactions: Map<number, number[]>;
  members: Map<number, MemberResult>;
  summary: {
    maxDisp: number;
    maxDispNode: number | null;
    maxMoment: number;
    maxShear: number;
    maxAxial: number;
    maxSigma: number;
    maxVonMises: number;
    maxUtilization: number;
    /** Maior flecha relativa à corda da barra (m). */
    maxRelDeflection: number;
    /** Razão flecha / (L/250) mais desfavorável. */
    deflectionRatio: number;
    /** Maior deslocamento horizontal de nó (m). */
    maxDrift: number;
    /** Razão deslocamento horizontal / (h/400) mais desfavorável, h = altura do nó acima da base. */
    driftRatio: number;
    pass: boolean;
  };
}
