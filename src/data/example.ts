import type { EndReleases, Member, Node, StructuralModel } from '../types/model.ts';
import { MATERIAL_LIBRARY, SECTION_LIBRARY } from './library.ts';

const kN = 1e3;

export const noReleases = (): { start: EndReleases; end: EndReleases } => ({
  start: { N: false, T: false, My: false, Mz: false },
  end: { N: false, T: false, My: false, Mz: false },
});

/**
 * Modelo de exemplo: pórtico espacial de 2 pavimentos, 2 vãos de 6 m na
 * direção X e 1 vão de 5 m na direção Y, pé-direito de 3,5 m,
 * pilares engastados na base, vigas com carga distribuída e vento lateral.
 */
export function createExampleModel(): StructuralModel {
  const xs = [0, 6, 12];
  const ys = [0, 5];
  const zs = [0, 3.5, 7];
  const nodes: Node[] = [];
  const id = (k: number, j: number, i: number) => k * 6 + j * 3 + i + 1;
  zs.forEach((z, k) =>
    ys.forEach((y, j) =>
      xs.forEach((x, i) =>
        nodes.push({
          id: id(k, j, i),
          x, y, z,
          restraints: k === 0 ? [true, true, true, true, true, true] : [false, false, false, false, false, false],
        }),
      ),
    ),
  );

  const members: Member[] = [];
  let mid = 1;
  const add = (i: number, j: number, sectionId: string) =>
    members.push({
      id: mid++, i, j, sectionId, materialId: 'a572', theory: 'euler-bernoulli', beta: 0,
      releases: noReleases(),
    });

  // Pilares
  for (let k = 0; k < 2; k++)
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) add(id(k, j, i), id(k + 1, j, i), 'hp250');
  // Vigas na direção X e Y
  for (let k = 1; k < 3; k++) {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) add(id(k, j, i), id(k, j, i + 1), 'w310');
    for (let i = 0; i < 3; i++) add(id(k, 0, i), id(k, 1, i), 'w200');
  }

  const beamsX = members.filter((m) => {
    const a = nodes.find((n) => n.id === m.i)!, b = nodes.find((n) => n.id === m.j)!;
    return a.z === b.z && a.y === b.y;
  });
  const beamsY = members.filter((m) => {
    const a = nodes.find((n) => n.id === m.i)!, b = nodes.find((n) => n.id === m.j)!;
    return a.z === b.z && a.x === b.x;
  });

  let lid = 1;
  const memberLoads: StructuralModel['memberLoads'] = [
    ...beamsX.map((m) => ({
      id: lid++, member: m.id, kind: 'distribuida' as const, direction: 'Z' as const,
      value: (nodes.find((n) => n.id === m.i)!.z > 5 ? -10 : -15) * kN, position: 0.5,
    })),
    // Carga concentrada no meio das vigas transversais centrais
    ...beamsY
      .filter((m) => nodes.find((n) => n.id === m.i)!.x === 6)
      .map((m) => ({
        id: lid++, member: m.id, kind: 'pontual' as const, direction: 'Z' as const,
        value: -25 * kN, position: 0.5,
      })),
  ];

  // Ação do vento (direção +X) nos nós da fachada x = 0
  const nodalLoads: StructuralModel['nodalLoads'] = [
    { id: 1, node: id(1, 0, 0), F: [8 * kN, 0, 0, 0, 0, 0] },
    { id: 2, node: id(1, 1, 0), F: [8 * kN, 0, 0, 0, 0, 0] },
    { id: 3, node: id(2, 0, 0), F: [5 * kN, 0, 0, 0, 0, 0] },
    { id: 4, node: id(2, 1, 0), F: [5 * kN, 0, 0, 0, 0, 0] },
  ];

  return {
    nodes,
    members,
    sections: structuredClone(SECTION_LIBRARY),
    materials: structuredClone(MATERIAL_LIBRARY),
    nodalLoads,
    memberLoads,
    selfWeight: true,
  };
}
