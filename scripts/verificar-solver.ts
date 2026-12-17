/**
 * Verificação do motor de cálculo contra soluções analíticas clássicas.
 * Executar: npm run test:solver
 */
import { analyze } from '../src/solver/solver.ts';
import { computeSectionProps } from '../src/solver/sectionProps.ts';
import { createExampleModel, noReleases } from '../src/data/example.ts';
import { GRAVITY } from '../src/solver/element.ts';
import type { Member, Node, StructuralModel } from '../src/types/model.ts';

let failures = 0;
function check(name: string, got: number, expected: number, tol = 1e-3) {
  const err = Math.abs(got - expected) / Math.max(Math.abs(expected), 1e-12);
  const ok = err < tol;
  if (!ok) failures++;
  console.log(`${ok ? '✔' : '✘'} ${name}: obtido ${got.toExponential(5)} | esperado ${expected.toExponential(5)}`);
}

const FIX = [true, true, true, true, true, true] as Node['restraints'];
const FREE = [false, false, false, false, false, false] as Node['restraints'];
const base = createExampleModel();
const sec = base.sections.find((s) => s.id === 'w310')!;
const mat = base.materials.find((m) => m.id === 'a36')!;
const p = computeSectionProps(sec);
const E = mat.E, G = mat.G;

function beamModel(nodes: Node[], members: Partial<Member>[], extra: Partial<StructuralModel>): StructuralModel {
  return {
    nodes,
    members: members.map((m, k) => ({
      id: k + 1, i: 1, j: 2, sectionId: 'w310', materialId: 'a36', theory: 'euler-bernoulli', beta: 0,
      releases: noReleases(), ...m,
    })) as Member[],
    sections: base.sections, materials: base.materials,
    nodalLoads: [], memberLoads: [], selfWeight: false, ...extra,
  };
}

const L = 4, P = -10e3, q = -12e3;

// 1) Balanço com carga na ponta (Euler-Bernoulli)
{
  const m = beamModel(
    [{ id: 1, x: 0, y: 0, z: 0, restraints: FIX }, { id: 2, x: L, y: 0, z: 0, restraints: FREE }],
    [{}],
    { nodalLoads: [{ id: 1, node: 2, F: [0, 0, P, 0, 0, 0] }] },
  );
  const r = analyze(m);
  check('Balanço EB — flecha na ponta', r.displacements.get(2)![2], (P * L ** 3) / (3 * E * p.Iz));
  check('Balanço EB — momento no engaste', r.reactions.get(1)![4], P * L);
  // 2) Mesmo balanço, Timoshenko
  m.members[0].theory = 'timoshenko';
  const rt = analyze(m);
  check('Balanço Timoshenko — flecha', rt.displacements.get(2)![2], (P * L ** 3) / (3 * E * p.Iz) + (P * L) / (G * p.Asy));
}

// 3) Biapoiada com carga distribuída
{
  const m = beamModel(
    [
      { id: 1, x: 0, y: 0, z: 0, restraints: [true, true, true, true, false, false] },
      { id: 2, x: L, y: 0, z: 0, restraints: [false, true, true, false, false, false] },
    ],
    [{}],
    { memberLoads: [{ id: 1, member: 1, kind: 'distribuida', direction: 'Z', value: q, position: 0 }] },
  );
  const r = analyze(m);
  const st = r.members.get(1)!.stations;
  const mid = st.reduce((a, b) => (Math.abs(b.x - L / 2) < Math.abs(a.x - L / 2) ? b : a));
  check('Biapoiada — momento no meio do vão', Math.abs(mid.Mz), Math.abs(q) * L ** 2 / 8);
  check('Biapoiada — flecha no meio do vão', mid.disp[2], (5 * q * L ** 4) / (384 * E * p.Iz), 2e-3);
  check('Biapoiada — reação vertical', r.reactions.get(1)![2], -q * L / 2);
}

// 4) Bi-engastada com carga concentrada fora do meio
{
  const a = 1.5, b = L - a;
  const m = beamModel(
    [{ id: 1, x: 0, y: 0, z: 0, restraints: FIX }, { id: 2, x: L, y: 0, z: 0, restraints: FIX }],
    [{}],
    { memberLoads: [{ id: 1, member: 1, kind: 'pontual', direction: 'Z', value: P, position: a / L }] },
  );
  const r = analyze(m);
  check('Bi-engastada — momento em A', Math.abs(r.reactions.get(1)![4]), Math.abs(P) * a * b ** 2 / L ** 2);
  check('Bi-engastada — momento em B', Math.abs(r.reactions.get(2)![4]), Math.abs(P) * a ** 2 * b / L ** 2);
}

// 5) Engastada-rotulada (liberação de momento na extremidade final)
{
  const m = beamModel(
    [{ id: 1, x: 0, y: 0, z: 0, restraints: FIX }, { id: 2, x: L, y: 0, z: 0, restraints: FIX }],
    [{ releases: { start: noReleases().start, end: { N: false, T: false, My: true, Mz: true } } }],
    { memberLoads: [{ id: 1, member: 1, kind: 'distribuida', direction: 'Z', value: q, position: 0 }] },
  );
  const r = analyze(m);
  check('Engastada-rotulada — momento no engaste', Math.abs(r.reactions.get(1)![4]), Math.abs(q) * L ** 2 / 8);
  check('Engastada-rotulada — momento na rótula', Math.abs(r.reactions.get(2)![4]) + 1, 1);
}

// 6) Pilar vertical sob carga lateral (eixos locais de barra vertical)
{
  const m = beamModel(
    [{ id: 1, x: 0, y: 0, z: 0, restraints: FIX }, { id: 2, x: 0, y: 0, z: L, restraints: FREE }],
    [{}],
    { nodalLoads: [{ id: 1, node: 2, F: [0, 5e3, 0, 0, 0, 0] }] },
  );
  const r = analyze(m);
  check('Pilar — deslocamento lateral em Y', r.displacements.get(2)![1], (5e3 * L ** 3) / (3 * E * p.Iy));
}

// 7) Modelo de exemplo — equilíbrio global
{
  const m = createExampleModel();
  const r = analyze(m);
  if (!r.ok) { console.log('✘ Exemplo falhou:', r.error); failures++; }
  const sumR = [0, 0, 0];
  for (const v of r.reactions.values()) for (let k = 0; k < 3; k++) sumR[k] += v[k];
  let load = [0, 0, 0];
  for (const nl of m.nodalLoads) for (let k = 0; k < 3; k++) load[k] += nl.F[k];
  for (const ml of m.memberLoads) {
    const mem = m.members.find((x) => x.id === ml.member)!;
    const a = m.nodes.find((n) => n.id === mem.i)!, b = m.nodes.find((n) => n.id === mem.j)!;
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const v = ml.kind === 'distribuida' ? ml.value * len : ml.value;
    load['XYZ'.indexOf(ml.direction)] += v;
  }
  for (const mem of m.members) {
    const a = m.nodes.find((n) => n.id === mem.i)!, b = m.nodes.find((n) => n.id === mem.j)!;
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const A = computeSectionProps(m.sections.find((s) => s.id === mem.sectionId)!).A;
    load[2] -= m.materials.find((x) => x.id === mem.materialId)!.rho * GRAVITY * A * len;
  }
  check('Exemplo — ΣRx = −ΣFx', sumR[0], -load[0]);
  check('Exemplo — ΣRz = −ΣFz', sumR[2], -load[2]);
  const s = r.summary;
  console.log(
    `  Resumo: δmax=${(s.maxDisp * 1e3).toFixed(2)} mm, Mmax=${(s.maxMoment / 1e3).toFixed(1)} kN·m, ` +
      `σvm=${(s.maxVonMises / 1e6).toFixed(1)} MPa, util=${(s.maxUtilization * 100).toFixed(0)}%, ` +
      `flecha/(L/250)=${s.deflectionRatio.toFixed(2)}`,
  );
}

console.log(failures ? `\n${failures} verificação(ões) falharam.` : '\nTodas as verificações passaram.');
process.exit(failures ? 1 : 0);
