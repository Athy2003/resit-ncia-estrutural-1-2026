import type { Section, SectionProps } from '../types/model.ts';

const MM = 1e-3; // mm → m

/**
 * Calcula as propriedades geométricas de uma seção transversal.
 * Convenção: a altura (d, h) está alinhada ao eixo y local e a largura (bf, b)
 * ao eixo z local. Iz é, portanto, o momento de inércia de maior rigidez
 * para perfis I e retangulares "em pé".
 */
export function computeSectionProps(section: Section): SectionProps {
  const s = section.dims;
  switch (section.type) {
    case 'I': {
      const d = (s.d ?? 300) * MM;
      const bf = (s.bf ?? 150) * MM;
      const tw = (s.tw ?? 8) * MM;
      const tf = (s.tf ?? 12) * MM;
      const hw = d - 2 * tf;
      const A = 2 * bf * tf + hw * tw;
      const Iz = (bf * d ** 3) / 12 - ((bf - tw) * hw ** 3) / 12;
      const Iy = (2 * tf * bf ** 3) / 12 + (hw * tw ** 3) / 12;
      const J = (2 * bf * tf ** 3 + (d - tf) * tw ** 3) / 3;
      const tmax = Math.max(tf, tw);
      return finalize({
        A, Iy, Iz, J,
        Asy: d * tw,
        Asz: (5 / 6) * 2 * bf * tf,
        ymax: d / 2,
        zmax: bf / 2,
        Wt: J / tmax,
      });
    }
    case 'RHS': {
      const h = (s.h ?? 200) * MM;
      const b = (s.b ?? 100) * MM;
      const t = (s.t ?? 6) * MM;
      const hi = h - 2 * t;
      const bi = b - 2 * t;
      const A = b * h - bi * hi;
      const Iz = (b * h ** 3 - bi * hi ** 3) / 12;
      const Iy = (h * b ** 3 - hi * bi ** 3) / 12;
      // Fórmula de Bredt para seções fechadas de parede fina
      const Am = (b - t) * (h - t);
      const perim = 2 * ((b - t) + (h - t));
      const J = (4 * Am ** 2 * t) / perim;
      return finalize({
        A, Iy, Iz, J,
        Asy: 2 * h * t,
        Asz: 2 * b * t,
        ymax: h / 2,
        zmax: b / 2,
        Wt: 2 * Am * t,
      });
    }
    case 'CHS': {
      const D = (s.D ?? 168.3) * MM;
      const t = (s.t ?? 6) * MM;
      const Di = D - 2 * t;
      const A = (Math.PI / 4) * (D ** 2 - Di ** 2);
      const I = (Math.PI / 64) * (D ** 4 - Di ** 4);
      const J = 2 * I;
      return finalize({
        A, Iy: I, Iz: I, J,
        Asy: A / 2,
        Asz: A / 2,
        ymax: D / 2,
        zmax: D / 2,
        Wt: J / (D / 2),
      });
    }
    case 'RECT': {
      const h = (s.h ?? 400) * MM;
      const b = (s.b ?? 200) * MM;
      const A = b * h;
      const Iz = (b * h ** 3) / 12;
      const Iy = (h * b ** 3) / 12;
      const a = Math.max(b, h);
      const c = Math.min(b, h);
      // Torção de Saint-Venant para retângulo maciço (aproximação de Roark)
      const J = a * c ** 3 * (1 / 3 - 0.21 * (c / a) * (1 - c ** 4 / (12 * a ** 4)));
      // τmax ≈ T / (α a c²), com α obtido aproximadamente
      const alpha = 1 / (3 + 1.8 * (c / a));
      return finalize({
        A, Iy, Iz, J,
        Asy: (5 / 6) * A,
        Asz: (5 / 6) * A,
        ymax: h / 2,
        zmax: b / 2,
        Wt: alpha * a * c ** 2,
      });
    }
    case 'CIRC': {
      const D = (s.D ?? 300) * MM;
      const A = (Math.PI * D ** 2) / 4;
      const I = (Math.PI * D ** 4) / 64;
      return finalize({
        A, Iy: I, Iz: I, J: 2 * I,
        Asy: 0.9 * A,
        Asz: 0.9 * A,
        ymax: D / 2,
        zmax: D / 2,
        Wt: (Math.PI * D ** 3) / 16,
      });
    }
    case 'CUSTOM':
    default: {
      const h = (s.h ?? 300) * MM;
      const b = (s.b ?? 150) * MM;
      const A = (s.A ?? 5000) * MM ** 2;
      const Iy = (s.Iy ?? 5e6) * MM ** 4;
      const Iz = (s.Iz ?? 8e7) * MM ** 4;
      const J = (s.J ?? 2e5) * MM ** 4;
      return finalize({
        A, Iy, Iz, J,
        Asy: (5 / 6) * A,
        Asz: (5 / 6) * A,
        ymax: h / 2,
        zmax: b / 2,
        Wt: J / Math.max(Math.min(h, b) / 2, 1e-6),
      });
    }
  }
}

function finalize(p: Omit<SectionProps, 'Wy' | 'Wz'>): SectionProps {
  return { ...p, Wy: p.Iy / p.zmax, Wz: p.Iz / p.ymax };
}

/** Contorno 2D da seção (mm) no plano (z, y) local — usado no SVG e na extrusão 3D. */
export interface SectionOutline {
  outer: [number, number][];
  holes: [number, number][][];
  /** Dimensões externas (mm) [largura em z, altura em y]. */
  extents: [number, number];
}

export function sectionOutline(section: Section): SectionOutline {
  const s = section.dims;
  const circle = (r: number, n = 40): [number, number][] =>
    Array.from({ length: n }, (_, k) => {
      const a = (2 * Math.PI * k) / n;
      return [r * Math.cos(a), r * Math.sin(a)] as [number, number];
    });
  const rect = (b: number, h: number): [number, number][] => [
    [-b / 2, -h / 2],
    [b / 2, -h / 2],
    [b / 2, h / 2],
    [-b / 2, h / 2],
  ];

  switch (section.type) {
    case 'I': {
      const d = s.d ?? 300, bf = s.bf ?? 150, tw = s.tw ?? 8, tf = s.tf ?? 12;
      const y1 = d / 2, y2 = d / 2 - tf;
      return {
        outer: [
          [-bf / 2, -y1], [bf / 2, -y1], [bf / 2, -y2], [tw / 2, -y2],
          [tw / 2, y2], [bf / 2, y2], [bf / 2, y1], [-bf / 2, y1],
          [-bf / 2, y2], [-tw / 2, y2], [-tw / 2, -y2], [-bf / 2, -y2],
        ],
        holes: [],
        extents: [bf, d],
      };
    }
    case 'RHS': {
      const h = s.h ?? 200, b = s.b ?? 100, t = s.t ?? 6;
      return { outer: rect(b, h), holes: [rect(b - 2 * t, h - 2 * t).reverse()], extents: [b, h] };
    }
    case 'CHS': {
      const D = s.D ?? 168.3, t = s.t ?? 6;
      return { outer: circle(D / 2), holes: [circle(D / 2 - t).reverse()], extents: [D, D] };
    }
    case 'CIRC': {
      const D = s.D ?? 300;
      return { outer: circle(D / 2), holes: [], extents: [D, D] };
    }
    case 'RECT':
    case 'CUSTOM':
    default: {
      const h = s.h ?? 300, b = s.b ?? 150;
      return { outer: rect(b, h), holes: [], extents: [b, h] };
    }
  }
}
