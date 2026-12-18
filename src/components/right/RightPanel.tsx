import { Activity, CircleCheck, Eye, MousePointerClick, Plus, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useModelStore, type ResultType } from '../../store/useModelStore.ts';
import { useAnalysis, useUnits } from '../../store/useAnalysis.ts';
import { computeSectionProps } from '../../solver/sectionProps.ts';
import { DEFLECTION_DIVISOR, DRIFT_DIVISOR } from '../../solver/solver.ts';
import type { BeamTheory, EndReleases } from '../../types/model.ts';
import { fmt } from '../../utils/units.ts';
import { Card, Checkbox, NumberField, PropRow, SelectField, Sym } from '../ui/primitives.tsx';
import { MemberLoadEditor } from '../left/LoadsPanel.tsx';

export function RightPanel() {
  return (
    <aside className="scroll-thin flex w-[300px] shrink-0 flex-col gap-3 overflow-y-auto border-l border-line bg-app p-3">
      <AnalysisSummary />
      <ViewControls />
      <MemberInspector />
    </aside>
  );
}

function AnalysisSummary() {
  const r = useAnalysis();
  const U = useUnits();
  const s = r.summary;

  return (
    <Card title="Resumo da Análise" icon={<Activity size={14} />}>
      {!r.ok ? (
        <div className="flex gap-2 rounded-lg bg-warn-bg p-2 text-[12px] text-warn-ink">
          <TriangleAlert size={16} className="shrink-0" /> {r.error}
        </div>
      ) : (
        <>
          <div
            className={`mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-[12px] font-semibold ${
              s.pass ? 'bg-ok-bg text-ok-ink' : 'bg-warn-bg text-warn-ink'
            }`}
          >
            {s.pass ? <CircleCheck size={16} /> : <TriangleAlert size={16} />}
            {s.pass ? 'Aprovado / OK' : 'Alerta — verificar elementos'}
          </div>
          <PropRow label="Deslocamento máximo" value={fmt(U.disp(s.maxDisp), 2)} unit={U.labels.disp} />
          <PropRow label="Desloc. horizontal máx." value={fmt(U.disp(s.maxDrift), 2)} unit={U.labels.disp} />
          <PropRow label={`Flecha máx. (relativa)`} value={fmt(U.disp(s.maxRelDeflection), 2)} unit={U.labels.disp} />
          <PropRow label="Momento fletor máx." value={fmt(U.moment(s.maxMoment), 2)} unit={U.labels.moment} />
          <PropRow label="Esforço cortante máx." value={fmt(U.force(s.maxShear), 2)} unit={U.labels.force} />
          <PropRow label="Força axial máx." value={fmt(U.force(s.maxAxial), 2)} unit={U.labels.force} />
          <PropRow label="Tensão normal máx." value={fmt(U.stress(s.maxSigma), 1)} unit={U.labels.stress} />
          <PropRow label="Tensão de von Mises máx." value={fmt(U.stress(s.maxVonMises), 1)} unit={U.labels.stress} />
          <div className="mt-2 space-y-1.5">
            <Meter label="Taxa de utilização (σ_vm / f_y)" value={s.maxUtilization} />
            <Meter label={`Flecha / (L/${DEFLECTION_DIVISOR})`} value={s.deflectionRatio} />
            <Meter label={`Desloc. horizontal / (h/${DRIFT_DIVISOR})`} value={s.driftRatio} />
          </div>
        </>
      )}
    </Card>
  );
}

function Meter({ label, value }: { label: string; value: number }) {
  const pct = Math.min(value, 1.2) / 1.2;
  const bad = value > 1;
  return (
    <div>
      <div className="flex justify-between text-[11px]">
        <span className="text-muted">{label}</span>
        <span className={`font-semibold tabular ${bad ? 'text-warn-ink' : 'text-ok-ink'}`}>{fmt(value * 100, 0)}%</span>
      </div>
      <div className="relative mt-0.5 h-1.5 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full"
          style={{ width: `${pct * 100}%`, background: bad ? '#F4978E' : value > 0.8 ? '#F5C77E' : '#8FDCC0' }}
        />
        <div className="absolute top-0 h-full w-px bg-muted/50" style={{ left: `${(1 / 1.2) * 100}%` }} />
      </div>
    </div>
  );
}

function ViewControls() {
  const view = useModelStore((s) => s.view);
  const setView = useModelStore((s) => s.setView);
  return (
    <Card title="Visualização 3D" icon={<Eye size={14} />}>
      <div className="flex flex-col gap-2">
        <SelectField<ResultType>
          label="Resultado exibido"
          value={view.resultType}
          onChange={(resultType) => setView({ resultType })}
          options={[
            { value: 'vonMises', label: 'Tensão de von Mises' },
            { value: 'deslocamento', label: 'Deslocamento' },
            { value: 'momento', label: 'Esforços — momento fletor' },
            { value: 'axial', label: 'Esforços — força axial' },
            { value: 'nenhum', label: 'Nenhum (cor do material)' },
          ]}
        />
        <div className="grid grid-cols-2 gap-1.5">
          <Checkbox checked={view.showSolids} onChange={(v) => setView({ showSolids: v })} label="Perfis sólidos" />
          <Checkbox checked={view.showDeformed} onChange={(v) => setView({ showDeformed: v })} label="Deformada" />
          <Checkbox checked={view.showLoads} onChange={(v) => setView({ showLoads: v })} label="Cargas" />
          <Checkbox checked={view.showReactions} onChange={(v) => setView({ showReactions: v })} label="Reações de apoio" />
          <Checkbox checked={view.showGrid} onChange={(v) => setView({ showGrid: v })} label="Grade" />
          <Checkbox checked={view.showLabels} onChange={(v) => setView({ showLabels: v })} label="Rótulos" />
        </div>
      </div>
    </Card>
  );
}

const RELEASE_KEYS: { key: keyof EndReleases; label: string }[] = [
  { key: 'My', label: 'M_y' },
  { key: 'Mz', label: 'M_z' },
  { key: 'T', label: 'T' },
  { key: 'N', label: 'N' },
];

function MemberInspector() {
  const selection = useModelStore((s) => s.selection);
  const members = useModelStore((s) => s.members);
  const sections = useModelStore((s) => s.sections);
  const materials = useModelStore((s) => s.materials);
  const memberLoads = useModelStore((s) => s.memberLoads);
  const nodes = useModelStore((s) => s.nodes);
  const updateMember = useModelStore((s) => s.updateMember);
  const setRelease = useModelStore((s) => s.setRelease);
  const addMemberLoad = useModelStore((s) => s.addMemberLoad);
  const r = useAnalysis();
  const U = useUnits();

  const member = selection?.type === 'member' ? members.find((m) => m.id === selection.id) : undefined;
  if (!member) {
    return (
      <Card title="Inspetor da Barra" icon={<SlidersHorizontal size={14} />}>
        <div className="flex items-center gap-2 text-[12px] text-muted">
          <MousePointerClick size={16} /> Clique em uma barra na vista 3D para inspecioná-la.
        </div>
      </Card>
    );
  }
  const res = r.members.get(member.id);
  const sec = sections.find((s) => s.id === member.sectionId)!;
  const a = nodes.find((n) => n.id === member.i)!, b = nodes.find((n) => n.id === member.j)!;
  const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  const loads = memberLoads.filter((l) => l.member === member.id);
  const props = sec ? computeSectionProps(sec) : null;

  return (
    <Card title={`Inspetor — Barra ${member.id}`} icon={<SlidersHorizontal size={14} />}>
      <div className="flex flex-col gap-2">
        <div className="flex justify-between text-[11px] text-muted">
          <span>Nós {member.i} → {member.j}</span>
          <span>L = <b className="text-ink">{fmt(U.len(L), 3)}</b> {U.labels.len}</span>
        </div>
        {res && (
          <div className={`rounded-md px-2 py-1 text-[11px] ${res.utilization > 1 ? 'bg-warn-bg text-warn-ink' : 'bg-ok-bg text-ok-ink'}`}>
            σ<sub>vm,máx</sub> = {fmt(U.stress(res.maxVonMises), 1)} {U.labels.stress} · utilização {fmt(res.utilization * 100, 0)}%
          </div>
        )}
        <SelectField
          label="Seção transversal"
          value={member.sectionId}
          onChange={(sectionId) => updateMember(member.id, { sectionId })}
          options={sections.map((s) => ({ value: s.id, label: s.name }))}
        />
        <SelectField
          label="Material"
          value={member.materialId}
          onChange={(materialId) => updateMember(member.id, { materialId })}
          options={materials.map((m) => ({ value: m.id, label: m.name }))}
        />
        <div className="grid grid-cols-2 gap-2">
          <SelectField<BeamTheory>
            label="Teoria de viga"
            value={member.theory}
            onChange={(theory) => updateMember(member.id, { theory })}
            options={[
              { value: 'euler-bernoulli', label: 'Euler-Bernoulli' },
              { value: 'timoshenko', label: 'Timoshenko' },
            ]}
          />
          <NumberField
            label={<>Rotação da seção (<Sym s="β" />)</>}
            unit="°"
            value={member.beta}
            onChange={(beta) => updateMember(member.id, { beta })}
          />
        </div>
        {member.theory === 'timoshenko' && props && (
          <p className="text-[10px] text-muted">
            Inclui deformação por cisalhamento (Φ<sub>y</sub> = 12EI<sub>z</sub>/(GA<sub>sy</sub>L²)).
          </p>
        )}

        <div>
          <div className="mb-1 text-[11px] font-medium text-muted">Liberações de extremidade (rótulas)</div>
          <table className="w-full text-[11px]">
            <thead>
              <tr className="text-muted">
                <th className="text-left font-normal" />
                {RELEASE_KEYS.map((k) => (
                  <th key={k.key} className="font-normal"><Sym s={k.label} /></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(['start', 'end'] as const).map((end) => (
                <tr key={end} className="border-t border-line">
                  <td className="py-1 text-ink">{end === 'start' ? `Início (nó ${member.i})` : `Fim (nó ${member.j})`}</td>
                  {RELEASE_KEYS.map((k) => (
                    <td key={k.key} className="text-center">
                      <input
                        type="checkbox"
                        checked={member.releases[end][k.key]}
                        onChange={(e) => setRelease(member.id, end, k.key, e.target.checked)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <div className="mb-1 flex items-center text-[11px] font-medium text-muted">
            Cargas na barra
            <div className="ml-auto flex gap-1">
              <button className="flex items-center gap-0.5 rounded border border-line px-1.5 py-0.5 hover:border-load" onClick={() => addMemberLoad(member.id, 'distribuida')}>
                <Plus size={11} /> Distrib.
              </button>
              <button className="flex items-center gap-0.5 rounded border border-line px-1.5 py-0.5 hover:border-load" onClick={() => addMemberLoad(member.id, 'pontual')}>
                <Plus size={11} /> Conc.
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            {loads.length === 0 && <p className="text-[11px] text-muted">Nenhuma carga aplicada.</p>}
            {loads.map((l) => <MemberLoadEditor key={l.id} load={l} />)}
          </div>
        </div>
      </div>
    </Card>
  );
}
