import type { StructuralModel } from '../types/model.ts';
import { MATERIAL_LIBRARY, SECTION_LIBRARY } from './library.ts';
import { DEFAULT_GENERATOR, generateFrame } from './generator.ts';

export { noReleases } from './releases.ts';

/**
 * Modelo de exemplo: 3 pórticos espaçados de 6 m, cada um com 1 vão de 5 m e
 * 2 pavimentos de 3,5 m, pilares engastados, vigas com carga distribuída e
 * vento na direção X.
 */
export function createExampleModel(): StructuralModel & { firstBeam: number | null } {
  const g = generateFrame(DEFAULT_GENERATOR);
  return {
    nodes: g.nodes,
    members: g.members,
    nodalLoads: g.nodalLoads,
    memberLoads: g.memberLoads,
    firstBeam: g.firstBeam,
    sections: structuredClone(SECTION_LIBRARY),
    materials: structuredClone(MATERIAL_LIBRARY),
    selfWeight: true,
  };
}
