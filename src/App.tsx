import { useEffect } from 'react';
import { TopBar } from './components/layout/TopBar.tsx';
import { LeftPanel } from './components/left/LeftPanel.tsx';
import { RightPanel } from './components/right/RightPanel.tsx';
import { BottomPanel } from './components/bottom/BottomPanel.tsx';
import { Viewport3D } from './components/viewport/Viewport3D.tsx';
import { useModelStore } from './store/useModelStore.ts';

export default function App() {
  // Atalhos de teclado: Delete exclui, Esc cancela a ferramenta
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const s = useModelStore.getState();
      if (e.key === 'Delete' || e.key === 'Backspace') s.deleteSelected();
      if (e.key === 'Escape') { s.setTool('selecionar'); s.select(null); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="flex h-screen flex-col">
      <TopBar />
      <div className="flex min-h-0 flex-1">
        <LeftPanel />
        <main className="flex min-w-0 flex-1 flex-col">
          <Viewport3D />
          <BottomPanel />
        </main>
        <RightPanel />
      </div>
    </div>
  );
}
