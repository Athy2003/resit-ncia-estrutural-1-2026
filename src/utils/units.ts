/** Sistemas de unidades de exibição. Internamente tudo é SI (N, m, Pa). */
export type UnitSystemId = 'kN_m' | 'N_mm' | 'kN_cm';

export interface UnitSystem {
  id: UnitSystemId;
  label: string;
  length: { label: string; f: number };
  force: { label: string; f: number };
  stress: { label: string; f: number };
  disp: { label: string; f: number };
}

export const UNIT_SYSTEMS: Record<UnitSystemId, UnitSystem> = {
  kN_m: {
    id: 'kN_m', label: 'kN · m · MPa',
    length: { label: 'm', f: 1 }, force: { label: 'kN', f: 1e3 },
    stress: { label: 'MPa', f: 1e6 }, disp: { label: 'mm', f: 1e-3 },
  },
  N_mm: {
    id: 'N_mm', label: 'N · mm · MPa',
    length: { label: 'mm', f: 1e-3 }, force: { label: 'N', f: 1 },
    stress: { label: 'MPa', f: 1e6 }, disp: { label: 'mm', f: 1e-3 },
  },
  kN_cm: {
    id: 'kN_cm', label: 'kN · cm · kN/cm²',
    length: { label: 'cm', f: 1e-2 }, force: { label: 'kN', f: 1e3 },
    stress: { label: 'kN/cm²', f: 1e7 }, disp: { label: 'cm', f: 1e-2 },
  },
};

export function unitHelpers(u: UnitSystem) {
  const momentF = u.force.f * u.length.f;
  const distF = u.force.f / u.length.f;
  return {
    u,
    len: (v: number) => v / u.length.f,
    lenIn: (v: number) => v * u.length.f,
    force: (v: number) => v / u.force.f,
    forceIn: (v: number) => v * u.force.f,
    moment: (v: number) => v / momentF,
    momentIn: (v: number) => v * momentF,
    dist: (v: number) => v / distF,
    distIn: (v: number) => v * distF,
    stress: (v: number) => v / u.stress.f,
    disp: (v: number) => v / u.disp.f,
    labels: {
      len: u.length.label,
      force: u.force.label,
      moment: `${u.force.label}·${u.length.label}`,
      dist: `${u.force.label}/${u.length.label}`,
      stress: u.stress.label,
      disp: u.disp.label,
    },
  };
}

export type Units = ReturnType<typeof unitHelpers>;

/** Formatação numérica no padrão pt-BR. */
export function fmt(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e12) return v.toExponential(Math.max(digits, 2)).replace('.', ',');
  if (a < 0.5 * 10 ** -digits) v = 0; // evita "-0,00"
  return v.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}
