import { useShallow } from 'zustand/react/shallow';
import { analyze } from '../solver/solver.ts';
import type { AnalysisResult } from '../types/model.ts';
import { UNIT_SYSTEMS, unitHelpers } from '../utils/units.ts';
import { useModelStore } from './useModelStore.ts';

let cacheKey: unknown[] = [];
let cacheValue: AnalysisResult | null = null;

/** Resultado da análise, recalculado apenas quando o modelo muda. */
export function useAnalysis(): AnalysisResult {
  const parts = useModelStore(
    useShallow((s) => [s.nodes, s.members, s.sections, s.materials, s.nodalLoads, s.memberLoads, s.selfWeight]),
  );
  if (!cacheValue || parts.some((p, k) => p !== cacheKey[k])) {
    const [nodes, members, sections, materials, nodalLoads, memberLoads, selfWeight] = parts as never[];
    cacheValue = analyze({ nodes, members, sections, materials, nodalLoads, memberLoads, selfWeight });
    cacheKey = parts;
  }
  return cacheValue;
}

export function useUnits() {
  const id = useModelStore((s) => s.units);
  return unitHelpers(UNIT_SYSTEMS[id]);
}
