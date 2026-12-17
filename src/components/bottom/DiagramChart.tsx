import { useLayoutEffect, useRef, useState } from 'react';
import { fmt } from '../../utils/units.ts';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(300);
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Diagrama de esforço interno ao longo da barra (SVG interativo). */
export function DiagramChart({
  title,
  sym,
  xs,
  ys,
  unit,
  xUnit,
  color,
  fill,
  height = 120,
}: {
  title: string;
  sym: string;
  xs: number[];
  ys: number[];
  unit: string;
  xUnit: string;
  color: string;
  fill: string;
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const padL = 8, padR = 8, padT = 22, padB = 16;
  const L = xs[xs.length - 1] || 1;
  let ymax = Math.max(...ys.map(Math.abs));
  if (ymax < 1e-9) ymax = 1;
  const iw = Math.max(width - padL - padR, 10), ih = height - padT - padB;
  const X = (x: number) => padL + (x / L) * iw;
  const Y = (y: number) => padT + ih / 2 - (y / ymax) * (ih / 2) * 0.9;
  const line = xs.map((x, k) => `${k ? 'L' : 'M'}${X(x).toFixed(1)},${Y(ys[k]).toFixed(1)}`).join('');
  const area = `${line}L${X(L)},${Y(0)}L${X(0)},${Y(0)}Z`;

  const iMax = ys.reduce((b, v, k) => (v > ys[b] ? k : b), 0);
  const iMin = ys.reduce((b, v, k) => (v < ys[b] ? k : b), 0);
  const allZero = Math.max(...ys.map(Math.abs)) < 1e-9;

  const onMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left - padL) / iw) * L;
    let best = 0;
    xs.forEach((v, k) => { if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = k; });
    setHover(best);
  };

  return (
    <div ref={ref} className="relative rounded-lg border border-line bg-white">
      <svg width={width} height={height} onMouseMove={onMove} onMouseLeave={() => setHover(null)} className="block">
        <text x={padL + 2} y={14} fontSize={11} fontWeight={600} fill="#334155">
          {title}{' '}
          <tspan fontFamily="serif" fontStyle="italic" fontSize={12}>{sym.split('_')[0]}</tspan>
          {sym.includes('_') && <tspan fontSize={8.5} dy={3}>{sym.split('_')[1]}</tspan>}
        </text>
        <text x={width - padR} y={14} fontSize={10} fill="#64748B" textAnchor="end">{unit}</text>
        <line x1={X(0)} x2={X(L)} y1={Y(0)} y2={Y(0)} stroke="#CBD5E1" />
        <path d={area} fill={fill} />
        <path d={line} fill="none" stroke={color} strokeWidth={1.6} />
        {!allZero && (
          <>
            <ValueTag x={X(xs[iMax])} y={Y(ys[iMax])} v={ys[iMax]} above width={width} />
            {iMin !== iMax && ys[iMin] < 0 && <ValueTag x={X(xs[iMin])} y={Y(ys[iMin])} v={ys[iMin]} width={width} />}
          </>
        )}
        <text x={X(0)} y={height - 3} fontSize={9} fill="#94A3B8">0</text>
        <text x={X(L)} y={height - 3} fontSize={9} fill="#94A3B8" textAnchor="end">{fmt(L, 2)} {xUnit}</text>
        {hover !== null && (
          <g>
            <line x1={X(xs[hover])} x2={X(xs[hover])} y1={padT - 4} y2={padT + ih} stroke="#818CF8" strokeDasharray="3 3" />
            <circle cx={X(xs[hover])} cy={Y(ys[hover])} r={3} fill="#6366F1" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-5 right-2 rounded-md border border-line bg-white/95 px-2 py-0.5 text-[10px] shadow-sm tabular">
          x = {fmt(xs[hover], 3)} {xUnit} · <b>{fmt(ys[hover], 2)}</b> {unit}
        </div>
      )}
    </div>
  );
}

function ValueTag({ x, y, v, above = false, width }: { x: number; y: number; v: number; above?: boolean; width: number }) {
  const anchor = x < 40 ? 'start' : x > width - 40 ? 'end' : 'middle';
  return (
    <text x={x} y={above ? y - 4 : y + 11} fontSize={9.5} fill="#334155" textAnchor={anchor} className="tabular">
      {fmt(v, 2)}
    </text>
  );
}
