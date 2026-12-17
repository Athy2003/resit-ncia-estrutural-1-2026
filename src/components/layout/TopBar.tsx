import { useState } from 'react';
import {
  ArrowDownToLine, Box, Building2, CirclePlus, Layers, RotateCcw, Spline, Trash2,
} from 'lucide-react';
import { useModelStore, type AppMode, type CameraView } from '../../store/useModelStore.ts';
import { useUnits } from '../../store/useAnalysis.ts';
import { UNIT_SYSTEMS, type UnitSystemId } from '../../utils/units.ts';
import { IconButton, NumberField, Segmented } from '../ui/primitives.tsx';

export function TopBar() {
  const mode = useModelStore((s) => s.mode);
  const setMode = useModelStore((s) => s.setMode);
  const camera = useModelStore((s) => s.camera.view);
  const setCamera = useModelStore((s) => s.setCamera);
  const tool = useModelStore((s) => s.tool);
  const setTool = useModelStore((s) => s.setTool);
  const pendingNode = useModelStore((s) => s.pendingNode);
  const selection = useModelStore((s) => s.selection);
  const deleteSelected = useModelStore((s) => s.deleteSelected);
  const resetExample = useModelStore((s) => s.resetExample);
  const units = useModelStore((s) => s.units);
  const setUnits = useModelStore((s) => s.setUnits);

  return (
    <header className="flex h-14 shrink-0 items-center gap-4 border-b border-line bg-panel px-4">
      <div className="flex items-center gap-2 pr-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-white">
          <Building2 size={18} />
        </div>
        <div className="leading-tight">
          <div className="text-[14px] font-semibold text-ink">Pórtico 3D</div>
          <div className="text-[10px] text-muted">Análise de pórticos espaciais · MEF</div>
        </div>
      </div>

      <Segmented<AppMode>
        value={mode}
        onChange={setMode}
        options={[
          { value: 'estrutura', label: 'Estrutura', icon: <Spline size={14} /> },
          { value: 'secoes', label: 'Seções e Materiais', icon: <Layers size={14} /> },
          { value: 'cargas', label: 'Carregamentos', icon: <ArrowDownToLine size={14} /> },
        ]}
      />

      <div className="h-6 w-px bg-line" />

      <Segmented<CameraView>
        value={camera}
        onChange={setCamera}
        size="sm"
        options={[
          { value: '3d', label: '3D', icon: <Box size={12} />, title: 'Vista isométrica' },
          { value: 'frontal', label: 'Frontal', title: 'Plano XZ' },
          { value: 'lateral', label: 'Lateral', title: 'Plano YZ' },
          { value: 'topo', label: 'Topo', title: 'Plano XY' },
        ]}
      />

      <div className="h-6 w-px bg-line" />

      <div className="flex items-center gap-1.5">
        <AddNodeButton />
        <IconButton
          title="Clique em dois nós na vista 3D para criar uma barra"
          active={tool === 'adicionarBarra'}
          onClick={() => setTool(tool === 'adicionarBarra' ? 'selecionar' : 'adicionarBarra')}
        >
          <Spline size={14} />
          {tool === 'adicionarBarra'
            ? pendingNode === null ? 'Selecione o nó inicial' : `Nó ${pendingNode} → selecione o final`
            : 'Adicionar Barra'}
        </IconButton>
        <IconButton title="Excluir o elemento selecionado" tone="danger" disabled={!selection} onClick={deleteSelected}>
          <Trash2 size={14} /> Excluir
        </IconButton>
        <IconButton title="Recarregar o modelo de exemplo" onClick={resetExample}>
          <RotateCcw size={14} /> Resetar Exemplo
        </IconButton>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span className="text-[11px] text-muted">Unidades</span>
        <select
          value={units}
          onChange={(e) => setUnits(e.target.value as UnitSystemId)}
          className="rounded-md border border-line bg-white px-2 py-1 text-[12px] text-ink outline-none focus:border-primary"
        >
          {Object.values(UNIT_SYSTEMS).map((u) => (
            <option key={u.id} value={u.id}>{u.label}</option>
          ))}
        </select>
      </div>
    </header>
  );
}

function AddNodeButton() {
  const [open, setOpen] = useState(false);
  const [xyz, setXyz] = useState<[number, number, number]>([0, 0, 0]);
  const addNode = useModelStore((s) => s.addNode);
  const U = useUnits();

  return (
    <div className="relative">
      <IconButton title="Adicionar nó por coordenadas" active={open} onClick={() => setOpen(!open)}>
        <CirclePlus size={14} /> Adicionar Nó
      </IconButton>
      {open && (
        <div className="absolute top-9 left-0 z-50 w-60 rounded-xl border border-line bg-panel p-3 shadow-lg">
          <div className="mb-2 text-[12px] font-semibold">Novo nó</div>
          <div className="grid grid-cols-3 gap-2">
            {(['X', 'Y', 'Z'] as const).map((axis, k) => (
              <NumberField
                key={axis}
                label={axis}
                unit={U.labels.len}
                value={U.len(xyz[k])}
                onChange={(v) => setXyz((p) => p.map((c, q) => (q === k ? U.lenIn(v) : c)) as [number, number, number])}
              />
            ))}
          </div>
          <div className="mt-3 flex justify-end gap-2">
            <button className="text-[12px] text-muted hover:text-ink" onClick={() => setOpen(false)}>Cancelar</button>
            <button
              className="rounded-md bg-primary px-3 py-1 text-[12px] font-medium text-white hover:bg-primary-strong"
              onClick={() => { addNode(...xyz); setOpen(false); }}
            >
              Adicionar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
