import { Anchor, CircleDot, Spline } from 'lucide-react';
import { useModelStore } from '../../store/useModelStore.ts';
import { useUnits } from '../../store/useAnalysis.ts';
import type { Restraints } from '../../types/model.ts';
import { Card, NumberField } from '../ui/primitives.tsx';
import { GeneratorPanel } from './GeneratorPanel.tsx';

const PRESETS: { label: string; r: Restraints }[] = [
  { label: 'Livre', r: [false, false, false, false, false, false] },
  { label: 'Engaste', r: [true, true, true, true, true, true] },
  { label: 'Articulado', r: [true, true, true, false, false, false] },
  { label: 'Rolete (Z)', r: [false, false, true, false, false, false] },
];
const DOF = ['uₓ', 'uᵧ', 'u_z', 'rₓ', 'rᵧ', 'r_z'];
const DOF_LABELS = ['ux', 'uy', 'uz', 'rx', 'ry', 'rz'];

export function StructurePanel() {
  const nodes = useModelStore((s) => s.nodes);
  const members = useModelStore((s) => s.members);
  const selection = useModelStore((s) => s.selection);
  const select = useModelStore((s) => s.select);
  const updateNode = useModelStore((s) => s.updateNode);
  const setRestraints = useModelStore((s) => s.setRestraints);
  const sections = useModelStore((s) => s.sections);
  const U = useUnits();

  const node = selection?.type === 'node' ? nodes.find((n) => n.id === selection.id) : undefined;

  return (
    <div className="flex flex-col gap-3">
      <GeneratorPanel />
      <Card title={node ? `Nó ${node.id}` : 'Nó selecionado'} icon={<CircleDot size={14} />}>
        {node ? (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-2">
              {(['x', 'y', 'z'] as const).map((k) => (
                <NumberField
                  key={k} label={k.toUpperCase()} unit={U.labels.len}
                  value={U.len(node[k])}
                  onChange={(v) => updateNode(node.id, { [k]: U.lenIn(v) })}
                />
              ))}
            </div>
            <div className="text-[11px] font-medium text-muted">Condição de apoio</div>
            <div className="flex flex-wrap gap-1">
              {PRESETS.map((p) => {
                const active = p.r.every((v, k) => v === node.restraints[k]);
                return (
                  <button
                    key={p.label}
                    onClick={() => setRestraints(node.id, p.r)}
                    className={`rounded-md border px-2 py-0.5 text-[11px] ${
                      active ? 'border-support bg-support-soft text-[#2F6F57]' : 'border-line text-ink hover:border-support'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-6 gap-1">
              {DOF_LABELS.map((d, k) => (
                <label key={d} className="flex flex-col items-center gap-0.5 rounded-md border border-line py-1 text-[11px]">
                  <span className="text-muted">{d}</span>
                  <input
                    type="checkbox"
                    checked={node.restraints[k]}
                    onChange={(e) => {
                      const r = [...node.restraints] as Restraints;
                      r[k] = e.target.checked;
                      setRestraints(node.id, r);
                    }}
                  />
                </label>
              ))}
            </div>
            <p className="text-[10px] text-muted">Marcado = grau de liberdade restrito ({DOF.join(', ')}).</p>
          </div>
        ) : (
          <p className="text-[12px] text-muted">Clique em um nó na vista 3D ou na lista abaixo para editar coordenadas e apoios.</p>
        )}
      </Card>

      <Card title={`Nós (${nodes.length})`} icon={<Anchor size={14} />}>
        <div className="scroll-thin max-h-56 overflow-auto">
          <table className="w-full text-[11px] tabular">
            <thead className="sticky top-0 bg-panel text-muted">
              <tr>
                <th className="py-1 text-left font-medium">Nó</th>
                <th className="text-right font-medium">X</th>
                <th className="text-right font-medium">Y</th>
                <th className="text-right font-medium">Z</th>
                <th className="text-right font-medium">Apoio</th>
              </tr>
            </thead>
            <tbody>
              {nodes.map((n) => {
                const sel = selection?.type === 'node' && selection.id === n.id;
                const preset = PRESETS.find((p) => p.r.every((v, k) => v === n.restraints[k]));
                return (
                  <tr
                    key={n.id}
                    onClick={() => select({ type: 'node', id: n.id })}
                    className={`cursor-pointer border-t border-line ${sel ? 'bg-primary-soft' : 'hover:bg-app'}`}
                  >
                    <td className="py-1 font-medium">{n.id}</td>
                    <td className="text-right">{U.len(n.x).toLocaleString('pt-BR')}</td>
                    <td className="text-right">{U.len(n.y).toLocaleString('pt-BR')}</td>
                    <td className="text-right">{U.len(n.z).toLocaleString('pt-BR')}</td>
                    <td className="text-right text-muted">{preset?.label ?? 'Personalizado'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title={`Barras (${members.length})`} icon={<Spline size={14} />}>
        <div className="scroll-thin max-h-56 overflow-auto">
          <table className="w-full text-[11px] tabular">
            <thead className="sticky top-0 bg-panel text-muted">
              <tr>
                <th className="py-1 text-left font-medium">Barra</th>
                <th className="text-left font-medium">Nós</th>
                <th className="text-left font-medium">Seção</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const sel = selection?.type === 'member' && selection.id === m.id;
                return (
                  <tr
                    key={m.id}
                    onClick={() => select({ type: 'member', id: m.id })}
                    className={`cursor-pointer border-t border-line ${sel ? 'bg-primary-soft' : 'hover:bg-app'}`}
                  >
                    <td className="py-1 font-medium">{m.id}</td>
                    <td>{m.i} → {m.j}</td>
                    <td className="truncate text-muted">{sections.find((s) => s.id === m.sectionId)?.name}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
