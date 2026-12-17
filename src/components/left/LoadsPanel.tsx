import { ArrowDownToLine, Plus, Weight, X } from 'lucide-react';
import { useModelStore } from '../../store/useModelStore.ts';
import { useUnits } from '../../store/useAnalysis.ts';
import type { LoadDirection, MemberLoad, NodalLoad } from '../../types/model.ts';
import { Card, Checkbox, NumberField, SelectField } from '../ui/primitives.tsx';

const DIRECTIONS: { value: LoadDirection; label: string }[] = [
  { value: 'X', label: 'X global' },
  { value: 'Y', label: 'Y global' },
  { value: 'Z', label: 'Z global' },
  { value: 'x', label: 'x local' },
  { value: 'y', label: 'y local' },
  { value: 'z', label: 'z local' },
];

export function MemberLoadEditor({ load, showMember = false }: { load: MemberLoad; showMember?: boolean }) {
  const update = useModelStore((s) => s.updateMemberLoad);
  const remove = useModelStore((s) => s.removeMemberLoad);
  const U = useUnits();
  const dist = load.kind === 'distribuida';
  return (
    <div className="rounded-lg border border-line bg-load-soft/40 p-2">
      <div className="mb-1.5 flex items-center gap-2 text-[11px]">
        <span className="rounded bg-load-soft px-1.5 py-0.5 font-medium text-[#B7652B]">
          {dist ? 'Distribuída' : 'Concentrada'}
        </span>
        {showMember && <span className="text-muted">Barra {load.member}</span>}
        <button className="ml-auto text-muted hover:text-warn-ink" title="Remover carga" onClick={() => remove(load.id)}>
          <X size={13} />
        </button>
      </div>
      <div className={`grid gap-1.5 ${dist ? 'grid-cols-2' : 'grid-cols-3'}`}>
        <SelectField<LoadDirection>
          label="Direção"
          value={load.direction}
          onChange={(direction) => update(load.id, { direction })}
          options={DIRECTIONS}
        />
        <NumberField
          label={dist ? 'q' : 'P'}
          unit={dist ? U.labels.dist : U.labels.force}
          value={dist ? U.dist(load.value) : U.force(load.value)}
          onChange={(v) => update(load.id, { value: dist ? U.distIn(v) : U.forceIn(v) })}
        />
        {!dist && (
          <NumberField
            label="Posição (a/L)"
            min={0}
            value={load.position}
            onChange={(v) => update(load.id, { position: Math.min(Math.max(v, 0), 1) })}
          />
        )}
      </div>
    </div>
  );
}

function NodalLoadEditor({ load }: { load: NodalLoad }) {
  const update = useModelStore((s) => s.updateNodalLoad);
  const remove = useModelStore((s) => s.removeNodalLoad);
  const U = useUnits();
  const labels = ['Fx', 'Fy', 'Fz', 'Mx', 'My', 'Mz'];
  return (
    <div className="rounded-lg border border-line bg-load-soft/40 p-2">
      <div className="mb-1.5 flex items-center text-[11px]">
        <span className="font-medium text-ink">Nó {load.node}</span>
        <button className="ml-auto text-muted hover:text-warn-ink" title="Remover carga" onClick={() => remove(load.id)}>
          <X size={13} />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {labels.map((l, k) => (
          <NumberField
            key={l}
            compact
            label={l}
            unit={k < 3 ? U.labels.force : U.labels.moment}
            value={k < 3 ? U.force(load.F[k]) : U.moment(load.F[k])}
            onChange={(v) => {
              const F = [...load.F] as NodalLoad['F'];
              F[k] = k < 3 ? U.forceIn(v) : U.momentIn(v);
              update(load.id, F);
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function LoadsPanel() {
  const selfWeight = useModelStore((s) => s.selfWeight);
  const setSelfWeight = useModelStore((s) => s.setSelfWeight);
  const nodalLoads = useModelStore((s) => s.nodalLoads);
  const memberLoads = useModelStore((s) => s.memberLoads);
  const selection = useModelStore((s) => s.selection);
  const addNodalLoad = useModelStore((s) => s.addNodalLoad);
  const addMemberLoad = useModelStore((s) => s.addMemberLoad);

  const btn = 'flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[11px] hover:border-load hover:text-[#B7652B] disabled:opacity-40';

  return (
    <div className="flex flex-col gap-3">
      <Card title="Ações permanentes" icon={<Weight size={14} />}>
        <Checkbox checked={selfWeight} onChange={setSelfWeight} label="Considerar peso próprio (ρ · g · A)" />
      </Card>

      <Card
        title={`Cargas nodais (${nodalLoads.length})`}
        icon={<ArrowDownToLine size={14} />}
        actions={
          <button
            className={btn}
            disabled={selection?.type !== 'node'}
            title="Selecione um nó na vista 3D"
            onClick={() => selection?.type === 'node' && addNodalLoad(selection.id)}
          >
            <Plus size={12} /> No nó selecionado
          </button>
        }
      >
        <div className="flex flex-col gap-2">
          {nodalLoads.length === 0 && <p className="text-[12px] text-muted">Nenhuma carga nodal.</p>}
          {nodalLoads.map((l) => <NodalLoadEditor key={l.id} load={l} />)}
        </div>
      </Card>

      <Card title={`Cargas nas barras (${memberLoads.length})`} icon={<ArrowDownToLine size={14} />}>
        <div className="mb-2 flex gap-1.5">
          <button
            className={btn}
            disabled={selection?.type !== 'member'}
            onClick={() => selection?.type === 'member' && addMemberLoad(selection.id, 'distribuida')}
          >
            <Plus size={12} /> Distribuída
          </button>
          <button
            className={btn}
            disabled={selection?.type !== 'member'}
            onClick={() => selection?.type === 'member' && addMemberLoad(selection.id, 'pontual')}
          >
            <Plus size={12} /> Concentrada
          </button>
          <span className="self-center text-[10px] text-muted">na barra selecionada</span>
        </div>
        <div className="flex flex-col gap-2">
          {memberLoads.map((l) => <MemberLoadEditor key={l.id} load={l} showMember />)}
        </div>
      </Card>
    </div>
  );
}
