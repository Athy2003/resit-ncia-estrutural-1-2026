import type { ReactElement } from 'react';
import type { Section } from '../../types/model.ts';
import { sectionOutline } from '../../solver/sectionProps.ts';

const W = 260, H = 200, PAD = 42;

/** Desenho esquemático 2D da seção com cotas dinâmicas. */
export function SectionSketch({ section }: { section: Section }) {
  const o = sectionOutline(section);
  const [ew, eh] = o.extents;
  const s = Math.min((W - 2 * PAD) / ew, (H - 2 * PAD) / eh);
  const cx = W / 2, cy = H / 2;
  const P = ([z, y]: [number, number]) => `${cx + z * s},${cy - y * s}`;
  const path = (pts: [number, number][]) => `M${pts.map(P).join('L')}Z`;
  const d = [path(o.outer), ...o.holes.map(path)].join(' ');
  const dm = section.dims;
  const f = (v?: number) => (v ?? 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });

  const left = cx - (ew / 2) * s, right = cx + (ew / 2) * s;
  const top = cy - (eh / 2) * s, bottom = cy + (eh / 2) * s;

  const dims: ReactElement[] = [];
  // Cota horizontal (largura)
  const widthLabel = section.type === 'I' ? `bf = ${f(dm.bf)}` : section.type === 'CHS' || section.type === 'CIRC' ? `D = ${f(dm.D)}` : `b = ${f(dm.b)}`;
  dims.push(<DimLine key="w" x1={left} y1={bottom + 18} x2={right} y2={bottom + 18} label={widthLabel} />);
  if (section.type !== 'CHS' && section.type !== 'CIRC') {
    const hLabel = section.type === 'I' ? `d = ${f(dm.d)}` : `h = ${f(dm.h)}`;
    dims.push(<DimLine key="h" x1={right + 18} y1={bottom} x2={right + 18} y2={top} label={hLabel} vertical />);
  }
  if (section.type === 'I') {
    dims.push(
      <Leader key="tf" x={cx + ((dm.bf ?? 0) / 2) * s * 0.7} y={top + ((dm.tf ?? 0) / 2) * s} tx={left - 4} ty={top - 10} label={`tf = ${f(dm.tf)}`} />,
      <Leader key="tw" x={cx + ((dm.tw ?? 0) / 2) * s} y={cy} tx={cx + 34} ty={cy + 30} label={`tw = ${f(dm.tw)}`} />,
    );
  }
  if (section.type === 'RHS' || section.type === 'CHS') {
    const t = dm.t ?? 0;
    const x = section.type === 'RHS' ? left + (t / 2) * s : cx - ((dm.D ?? 0) / 2 - t / 2) * s;
    dims.push(<Leader key="t" x={x} y={cy} tx={cx - 10} ty={cy + 4} label={`t = ${f(t)}`} />);
  }

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full">
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#EEF0FE" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#C7D2FE" strokeWidth="1.5" />
        </pattern>
        <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,1 L9,5 L0,9 z" fill="#64748B" />
        </marker>
      </defs>
      {/* Eixos locais */}
      <line x1={cx} y1={12} x2={cx} y2={H - 12} stroke="#84C7AE" strokeDasharray="4 3" strokeWidth={1} />
      <line x1={12} y1={cy} x2={W - 12} y2={cy} stroke="#84C7AE" strokeDasharray="4 3" strokeWidth={1} />
      <text x={cx + 4} y={20} fontSize={10} fill="#3F8F72" fontStyle="italic">y</text>
      <text x={16} y={cy - 4} fontSize={10} fill="#3F8F72" fontStyle="italic">z</text>
      <path d={d} fill="url(#hatch)" stroke="#6366F1" strokeWidth={1.4} fillRule="evenodd" />
      <circle cx={cx} cy={cy} r={2.2} fill="#6366F1" />
      {dims}
    </svg>
  );
}

function DimLine({ x1, y1, x2, y2, label, vertical = false }: {
  x1: number; y1: number; x2: number; y2: number; label: string; vertical?: boolean;
}) {
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#64748B" strokeWidth={0.9} markerStart="url(#arr)" markerEnd="url(#arr)" />
      <text
        x={vertical ? mx + 4 : mx}
        y={vertical ? my : my + 12}
        fontSize={10}
        fill="#334155"
        textAnchor={vertical ? 'start' : 'middle'}
        transform={vertical ? `rotate(-90 ${mx + 4} ${my})` : undefined}
        dominantBaseline={vertical ? 'hanging' : undefined}
        style={vertical ? { textAnchor: 'middle' } : undefined}
      >
        {label}
      </text>
    </g>
  );
}

function Leader({ x, y, tx, ty, label }: { x: number; y: number; tx: number; ty: number; label: string }) {
  return (
    <g>
      <line x1={x} y1={y} x2={tx} y2={ty} stroke="#F4A261" strokeWidth={0.9} />
      <circle cx={x} cy={y} r={1.8} fill="#F4A261" />
      <text x={tx} y={ty - 3} fontSize={10} fill="#B7652B">{label}</text>
    </g>
  );
}
