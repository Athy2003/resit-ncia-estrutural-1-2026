import type { EndReleases } from '../types/model.ts';

/** Barra sem rótulas (todas as ligações rígidas). */
export const noReleases = (): { start: EndReleases; end: EndReleases } => ({
  start: { N: false, T: false, My: false, Mz: false },
  end: { N: false, T: false, My: false, Mz: false },
});
