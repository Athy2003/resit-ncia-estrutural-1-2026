import { useModelStore } from '../../store/useModelStore.ts';
import { LoadsPanel } from './LoadsPanel.tsx';
import { SectionsMaterialsPanel } from './SectionsMaterialsPanel.tsx';
import { StructurePanel } from './StructurePanel.tsx';

export function LeftPanel() {
  const mode = useModelStore((s) => s.mode);
  return (
    <aside className="scroll-thin w-[300px] shrink-0 overflow-y-auto border-r border-line bg-app p-3">
      {mode === 'secoes' && <SectionsMaterialsPanel />}
      {mode === 'estrutura' && <StructurePanel />}
      {mode === 'cargas' && <LoadsPanel />}
    </aside>
  );
}
