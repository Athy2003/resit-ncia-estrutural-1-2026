import type { Material, Section, SectionType } from '../types/model.ts';

const GPa = 1e9;
const MPa = 1e6;

/** Biblioteca de materiais pré-carregados. */
export const MATERIAL_LIBRARY: Material[] = [
  { id: 'a36', name: 'Aço Estrutural ASTM A36', E: 200 * GPa, G: 77 * GPa, rho: 7850, fy: 250 * MPa, color: '#A5B4FC' },
  { id: 's355', name: 'Aço Estrutural S355', E: 210 * GPa, G: 81 * GPa, rho: 7850, fy: 355 * MPa, color: '#93C5FD' },
  { id: 'a572', name: 'Aço ASTM A572 Gr. 50', E: 200 * GPa, G: 77 * GPa, rho: 7850, fy: 345 * MPa, color: '#C4B5FD' },
  { id: 'al6061', name: 'Alumínio 6061-T6', E: 68.9 * GPa, G: 26 * GPa, rho: 2700, fy: 276 * MPa, color: '#CBD5E1' },
  // Concreto C30 (NBR 6118): Eci = 5600·√fck; aqui "fy" representa fck
  { id: 'c30', name: 'Concreto C30', E: 30.7 * GPa, G: 12.8 * GPa, rho: 2500, fy: 30 * MPa, color: '#E7E5E4' },
];

/** Biblioteca inicial de seções transversais (dimensões em mm). */
export const SECTION_LIBRARY: Section[] = [
  { id: 'hp250', name: 'HP 250 × 62,0', type: 'I', dims: { d: 246, bf: 256, tw: 10.5, tf: 10.7 } },
  { id: 'w310', name: 'W 310 × 38,7', type: 'I', dims: { d: 310, bf: 165, tw: 5.8, tf: 9.7 } },
  { id: 'w200', name: 'W 200 × 26,6', type: 'I', dims: { d: 207, bf: 133, tw: 5.8, tf: 8.4 } },
  { id: 'rhs200', name: 'Tubo Retangular 200 × 100 × 6,3', type: 'RHS', dims: { h: 200, b: 100, t: 6.3 } },
  { id: 'chs168', name: 'Tubo Circular 168,3 × 6,4', type: 'CHS', dims: { D: 168.3, t: 6.4 } },
  { id: 'ret20x40', name: 'Retangular Maciço 200 × 400', type: 'RECT', dims: { h: 400, b: 200 } },
  { id: 'circ300', name: 'Circular Maciço Ø300', type: 'CIRC', dims: { D: 300 } },
];

export const SECTION_TYPE_LABELS: Record<SectionType, string> = {
  I: 'Perfil I / W',
  RHS: 'Tubo Retangular (RHS)',
  CHS: 'Tubo Circular (CHS)',
  RECT: 'Retangular Maciço',
  CIRC: 'Circular Maciço',
  CUSTOM: 'Personalizado',
};

/** Dimensões padrão ao trocar o tipo de seção. */
export const DEFAULT_DIMS: Record<SectionType, Section['dims']> = {
  I: { d: 310, bf: 165, tw: 5.8, tf: 9.7 },
  RHS: { h: 200, b: 100, t: 6.3 },
  CHS: { D: 168.3, t: 6.4 },
  RECT: { h: 400, b: 200 },
  CIRC: { D: 300 },
  CUSTOM: { h: 300, b: 150, A: 5000, Iy: 5e6, Iz: 8e7, J: 2e5 },
};

/** Campos editáveis por tipo de seção: [chave, rótulo, símbolo]. */
export const SECTION_FIELDS: Record<SectionType, { key: keyof Section['dims']; label: string; symbol: string; unit: string }[]> = {
  I: [
    { key: 'd', label: 'Altura', symbol: 'd', unit: 'mm' },
    { key: 'bf', label: 'Largura da mesa', symbol: 'b_f', unit: 'mm' },
    { key: 'tw', label: 'Espessura da alma', symbol: 't_w', unit: 'mm' },
    { key: 'tf', label: 'Espessura da mesa', symbol: 't_f', unit: 'mm' },
  ],
  RHS: [
    { key: 'h', label: 'Altura', symbol: 'h', unit: 'mm' },
    { key: 'b', label: 'Largura', symbol: 'b', unit: 'mm' },
    { key: 't', label: 'Espessura da parede', symbol: 't', unit: 'mm' },
  ],
  CHS: [
    { key: 'D', label: 'Diâmetro externo', symbol: 'D', unit: 'mm' },
    { key: 't', label: 'Espessura da parede', symbol: 't', unit: 'mm' },
  ],
  RECT: [
    { key: 'h', label: 'Altura', symbol: 'h', unit: 'mm' },
    { key: 'b', label: 'Largura', symbol: 'b', unit: 'mm' },
  ],
  CIRC: [{ key: 'D', label: 'Diâmetro', symbol: 'D', unit: 'mm' }],
  CUSTOM: [
    { key: 'h', label: 'Altura (desenho)', symbol: 'h', unit: 'mm' },
    { key: 'b', label: 'Largura (desenho)', symbol: 'b', unit: 'mm' },
    { key: 'A', label: 'Área', symbol: 'A', unit: 'mm²' },
    { key: 'Iz', label: 'Inércia em z', symbol: 'I_z', unit: 'mm⁴' },
    { key: 'Iy', label: 'Inércia em y', symbol: 'I_y', unit: 'mm⁴' },
    { key: 'J', label: 'Constante de torção', symbol: 'J', unit: 'mm⁴' },
  ],
};
