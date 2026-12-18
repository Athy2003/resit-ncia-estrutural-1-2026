import type { Member, MemberLoad, NodalLoad, Node, Restraints } from '../types/model.ts';
import { noReleases } from './releases.ts';

/**
 * Parâmetros do gerador de pórticos espaciais regulares.
 * Cada pórtico é um plano YZ (paralelo ao eixo Y), repetido ao longo de X.
 * Unidades SI: m, N/m, N.
 */
export interface FrameGeneratorParams {
  /** Quantidade de pórticos (planos) ao longo de X. */
  nPorticos: number;
  /** Distância entre pórticos consecutivos (m). */
  espacamento: number;
  /** Número de vãos de cada pórtico (direção Y). */
  nVaos: number;
  /** Largura de cada vão (m). */
  vao: number;
  /** Número de pavimentos. */
  nPavimentos: number;
  /** Pé-direito de cada pavimento (m). */
  peDireito: number;
  apoio: 'engaste' | 'articulado';
  secaoPilar: string;
  secaoVigaPortico: string;
  secaoVigaLongitudinal: string;
  materialId: string;
  /** Carga distribuída vertical (para baixo) nas vigas dos pórticos (N/m). */
  qPortico: number;
  /** Carga distribuída vertical (para baixo) nas vigas longitudinais (N/m). */
  qLongitudinal: number;
  /** Força horizontal total por pavimento (N), dividida entre os nós da fachada. */
  cargaHorizontal: number;
  direcaoHorizontal: 'X' | 'Y';
}

export const DEFAULT_GENERATOR: FrameGeneratorParams = {
  nPorticos: 3,
  espacamento: 6,
  nVaos: 1,
  vao: 5,
  nPavimentos: 2,
  peDireito: 3.5,
  apoio: 'engaste',
  secaoPilar: 'hp250',
  secaoVigaPortico: 'w200',
  secaoVigaLongitudinal: 'w310',
  materialId: 'a572',
  qPortico: 8e3,
  qLongitudinal: 12e3,
  cargaHorizontal: 16e3,
  direcaoHorizontal: 'X',
};

/** Limite de nós para manter a análise instantânea no navegador. */
export const MAX_GENERATED_NODES = 300;

export const LIMITS = {
  nPorticos: [1, 12],
  nVaos: [1, 6],
  nPavimentos: [1, 12],
} as const;

export function countGenerated(p: FrameGeneratorParams) {
  const perLevel = p.nPorticos * (p.nVaos + 1);
  const nodes = perLevel * (p.nPavimentos + 1);
  const pilares = perLevel * p.nPavimentos;
  const vigasPortico = p.nPorticos * p.nVaos * p.nPavimentos;
  const vigasLong = (p.nPorticos - 1) * (p.nVaos + 1) * p.nPavimentos;
  return { nodes, pilares, vigasPortico, vigasLong, members: pilares + vigasPortico + vigasLong };
}

export interface GeneratedModel {
  nodes: Node[];
  members: Member[];
  nodalLoads: NodalLoad[];
  memberLoads: MemberLoad[];
  /** Barra sugerida para seleção inicial (primeira viga do 1º pavimento). */
  firstBeam: number | null;
}

export function generateFrame(p: FrameGeneratorParams): GeneratedModel {
  const nP = Math.max(1, Math.round(p.nPorticos));
  const nV = Math.max(1, Math.round(p.nVaos));
  const nL = Math.max(1, Math.round(p.nPavimentos));
  const perLevel = nP * (nV + 1);
  const id = (k: number, i: number, j: number) => k * perLevel + i * (nV + 1) + j + 1;

  const base: Restraints = p.apoio === 'engaste'
    ? [true, true, true, true, true, true]
    : [true, true, true, false, false, false];
  const free: Restraints = [false, false, false, false, false, false];

  const nodes: Node[] = [];
  for (let k = 0; k <= nL; k++)
    for (let i = 0; i < nP; i++)
      for (let j = 0; j <= nV; j++)
        nodes.push({
          id: id(k, i, j),
          x: round(i * p.espacamento),
          y: round(j * p.vao),
          z: round(k * p.peDireito),
          restraints: k === 0 ? [...base] as Restraints : [...free] as Restraints,
        });

  const members: Member[] = [];
  let mid = 1;
  const add = (i: number, j: number, sectionId: string, beta = 0) => {
    members.push({
      id: mid, i, j, sectionId, materialId: p.materialId, theory: 'euler-bernoulli', beta,
      releases: noReleases(),
    });
    return mid++;
  };

  // Pilares — girados 90° (β) para que a alma fique no plano do pórtico (YZ):
  // a maior inércia resiste ao deslocamento lateral no plano de cada pórtico.
  for (let k = 0; k < nL; k++)
    for (let i = 0; i < nP; i++)
      for (let j = 0; j <= nV; j++) add(id(k, i, j), id(k + 1, i, j), p.secaoPilar, 90);

  const memberLoads: MemberLoad[] = [];
  let lid = 1;
  let firstBeam: number | null = null;
  for (let k = 1; k <= nL; k++) {
    // Vigas dos pórticos (direção Y)
    for (let i = 0; i < nP; i++)
      for (let j = 0; j < nV; j++) {
        const m = add(id(k, i, j), id(k, i, j + 1), p.secaoVigaPortico);
        firstBeam ??= m;
        if (p.qPortico) memberLoads.push({ id: lid++, member: m, kind: 'distribuida', direction: 'Z', value: -p.qPortico, position: 0.5 });
      }
    // Vigas longitudinais (direção X), ligando os pórticos
    for (let i = 0; i < nP - 1; i++)
      for (let j = 0; j <= nV; j++) {
        const m = add(id(k, i, j), id(k, i + 1, j), p.secaoVigaLongitudinal);
        if (p.qLongitudinal) memberLoads.push({ id: lid++, member: m, kind: 'distribuida', direction: 'Z', value: -p.qLongitudinal, position: 0.5 });
      }
  }

  // Ação horizontal (vento) distribuída entre os nós da fachada de barlavento
  const nodalLoads: NodalLoad[] = [];
  if (p.cargaHorizontal) {
    let nid = 1;
    for (let k = 1; k <= nL; k++) {
      const facade = p.direcaoHorizontal === 'X'
        ? Array.from({ length: nV + 1 }, (_, j) => id(k, 0, j))
        : Array.from({ length: nP }, (_, i) => id(k, i, 0));
      const f = p.cargaHorizontal / facade.length;
      for (const n of facade) {
        const F: NodalLoad['F'] = [0, 0, 0, 0, 0, 0];
        F[p.direcaoHorizontal === 'X' ? 0 : 1] = f;
        nodalLoads.push({ id: nid++, node: n, F });
      }
    }
  }

  return { nodes, members, nodalLoads, memberLoads, firstBeam };
}

const round = (v: number) => Math.round(v * 1e6) / 1e6;
