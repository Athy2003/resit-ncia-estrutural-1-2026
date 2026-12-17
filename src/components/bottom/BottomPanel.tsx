import { ChartSpline, MoveDiagonal, Table2 } from 'lucide-react';
import { useModelStore, type BottomTab } from '../../store/useModelStore.ts';
import { useAnalysis, useUnits } from '../../store/useAnalysis.ts';
import { fmt } from '../../utils/units.ts';
import { Segmented, Sym } from '../ui/primitives.tsx';
import { DiagramChart } from './DiagramChart.tsx';

export function BottomPanel() {
  const tab = useModelStore((s) => s.bottomTab);
  const setTab = useModelStore((s) => s.setBottomTab);
  return (
    <section className="flex h-[284px] shrink-0 flex-col border-t border-line bg-panel">
      <div className="flex items-center gap-3 border-b border-line px-3 py-1.5">
        <Segmented<BottomTab>
          size="sm"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'diagramas', label: 'Diagramas da Barra Selecionada', icon: <ChartSpline size={12} /> },
            { value: 'reacoes', label: 'Reações nos Apoios', icon: <Table2 size={12} /> },
            { value: 'deslocamentos', label: 'Deslocamentos Nodais', icon: <MoveDiagonal size={12} /> },
          ]}
        />
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-auto p-3">
        {tab === 'diagramas' && <Diagrams />}
        {tab === 'reacoes' && <ReactionsTable />}
        {tab === 'deslocamentos' && <DisplacementsTable />}
      </div>
    </section>
  );
}

function Diagrams() {
  const selection = useModelStore((s) => s.selection);
  const r = useAnalysis();
  const U = useUnits();
  if (selection?.type !== 'member') {
    return <Empty text="Selecione uma barra na vista 3D para ver os diagramas de esforços internos." />;
  }
  const res = r.members.get(selection.id);
  if (!res) return <Empty text={r.error ?? 'Sem resultados para esta barra.'} />;
  const xs = res.stations.map((s) => U.len(s.x));
  const charts = [
    { title: 'Momento fletor', sym: 'M_z', ys: res.stations.map((s) => U.moment(s.Mz)), unit: U.labels.moment, color: '#6366F1', fill: 'rgba(129,140,248,0.22)' },
    { title: 'Momento fletor', sym: 'M_y', ys: res.stations.map((s) => U.moment(s.My)), unit: U.labels.moment, color: '#7C6FD8', fill: 'rgba(183,148,244,0.22)' },
    { title: 'Força axial (+ tração)', sym: 'N', ys: res.stations.map((s) => U.force(s.N)), unit: U.labels.force, color: '#3F8F72', fill: 'rgba(132,199,174,0.28)' },
    { title: 'Esforço cortante', sym: 'V_y', ys: res.stations.map((s) => U.force(s.Vy)), unit: U.labels.force, color: '#D9822B', fill: 'rgba(244,162,97,0.22)' },
    { title: 'Esforço cortante', sym: 'V_z', ys: res.stations.map((s) => U.force(s.Vz)), unit: U.labels.force, color: '#D46A5E', fill: 'rgba(238,139,126,0.22)' },
    { title: 'Momento torçor', sym: 'T', ys: res.stations.map((s) => U.moment(s.T)), unit: U.labels.moment, color: '#4F8DB8', fill: 'rgba(142,197,232,0.28)' },
  ];
  return (
    <div className="grid grid-cols-3 gap-2">
      {charts.map((c, k) => (
        <DiagramChart key={k} xs={xs} xUnit={U.labels.len} height={102} {...c} />
      ))}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <div className="flex h-full items-center justify-center text-[12px] text-muted">{text}</div>;
}

const TH = 'px-2 py-1.5 text-right font-medium text-muted';
const TD = 'px-2 py-1 text-right tabular';

function ReactionsTable() {
  const r = useAnalysis();
  const nodes = useModelStore((s) => s.nodes);
  const select = useModelStore((s) => s.select);
  const U = useUnits();
  if (!r.ok) return <Empty text={r.error ?? ''} />;
  const rows = [...r.reactions.entries()];
  const sum = [0, 0, 0];
  rows.forEach(([, v]) => v.slice(0, 3).forEach((x, k) => (sum[k] += x)));
  const restr = (id: number) => nodes.find((n) => n.id === id)?.restraints ?? [];
  const cell = (v: number, k: number, id: number) =>
    restr(id)[k] ? fmt(k < 3 ? U.force(v) : U.moment(v), 2) : <span className="text-[#CBD5E1]">—</span>;
  return (
    <table className="w-full text-[12px]">
      <thead className="sticky -top-3 bg-panel">
        <tr className="border-b border-line">
          <th className="px-2 py-1.5 text-left font-medium text-muted">Nó</th>
          <th className={TH}><Sym s="R_x" /> ({U.labels.force})</th>
          <th className={TH}><Sym s="R_y" /> ({U.labels.force})</th>
          <th className={TH}><Sym s="R_z" /> ({U.labels.force})</th>
          <th className={TH}><Sym s="M_x" /> ({U.labels.moment})</th>
          <th className={TH}><Sym s="M_y" /> ({U.labels.moment})</th>
          <th className={TH}><Sym s="M_z" /> ({U.labels.moment})</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([id, v]) => (
          <tr key={id} className="cursor-pointer border-b border-line/70 hover:bg-app" onClick={() => select({ type: 'node', id })}>
            <td className="px-2 py-1 font-medium">{id}</td>
            {v.map((x, k) => <td key={k} className={TD}>{cell(x, k, id)}</td>)}
          </tr>
        ))}
        <tr className="bg-support-soft/60 font-semibold">
          <td className="px-2 py-1">Σ</td>
          {sum.map((x, k) => <td key={k} className={TD}>{fmt(U.force(x), 2)}</td>)}
          <td colSpan={3} className="px-2 text-right text-[11px] font-normal text-muted">Somatório das forças de reação</td>
        </tr>
      </tbody>
    </table>
  );
}

function DisplacementsTable() {
  const r = useAnalysis();
  const selection = useModelStore((s) => s.selection);
  const select = useModelStore((s) => s.select);
  const U = useUnits();
  if (!r.ok) return <Empty text={r.error ?? ''} />;
  return (
    <table className="w-full text-[12px]">
      <thead className="sticky -top-3 bg-panel">
        <tr className="border-b border-line">
          <th className="px-2 py-1.5 text-left font-medium text-muted">Nó</th>
          <th className={TH}><Sym s="u_x" /> ({U.labels.disp})</th>
          <th className={TH}><Sym s="u_y" /> ({U.labels.disp})</th>
          <th className={TH}><Sym s="u_z" /> ({U.labels.disp})</th>
          <th className={TH}><Sym s="r_x" /> (mrad)</th>
          <th className={TH}><Sym s="r_y" /> (mrad)</th>
          <th className={TH}><Sym s="r_z" /> (mrad)</th>
          <th className={TH}>|u| ({U.labels.disp})</th>
        </tr>
      </thead>
      <tbody>
        {[...r.displacements.entries()].map(([id, d]) => {
          const sel = selection?.type === 'node' && selection.id === id;
          return (
            <tr
              key={id}
              onClick={() => select({ type: 'node', id })}
              className={`cursor-pointer border-b border-line/70 ${sel ? 'bg-primary-soft' : 'hover:bg-app'}`}
            >
              <td className="px-2 py-1 font-medium">{id}</td>
              {d.slice(0, 3).map((v, k) => <td key={k} className={TD}>{fmt(U.disp(v), 3)}</td>)}
              {d.slice(3).map((v, k) => <td key={k} className={TD}>{fmt(v * 1e3, 3)}</td>)}
              <td className={`${TD} font-medium`}>{fmt(U.disp(Math.hypot(d[0], d[1], d[2])), 3)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
