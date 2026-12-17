/** Escala de cores pastel para mapas de calor (azul → menta → amarelo → pêssego → coral). */
export const HEAT_STOPS = ['#8EC5E8', '#8FDCC0', '#F5E08A', '#F9B987', '#EE8B7E'];

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const STOPS_RGB = HEAT_STOPS.map(hexToRgb);

/** Retorna cor RGB normalizada (0–1) para t ∈ [0, 1]. */
export function heatColor(t: number): [number, number, number] {
  const x = Math.min(Math.max(Number.isFinite(t) ? t : 0, 0), 1) * (STOPS_RGB.length - 1);
  const i = Math.min(Math.floor(x), STOPS_RGB.length - 2);
  const f = x - i;
  const a = STOPS_RGB[i], b = STOPS_RGB[i + 1];
  return [0, 1, 2].map((k) => (a[k] + (b[k] - a[k]) * f) / 255) as [number, number, number];
}

export const HEAT_GRADIENT_CSS = `linear-gradient(to right, ${HEAT_STOPS.join(', ')})`;

export const COLORS = {
  primary: '#818CF8',
  primarySoft: '#E0E7FF',
  load: '#F4A261',
  support: '#84C7AE',
  reaction: '#B794F4',
  member: '#A5B4FC',
  memberLine: '#94A3B8',
  undeformed: '#CBD5E1',
  selected: '#6366F1',
  node: '#64748B',
  grid1: '#DCE3EC',
  grid2: '#EEF2F7',
  text: '#334155',
  textMuted: '#64748B',
};
