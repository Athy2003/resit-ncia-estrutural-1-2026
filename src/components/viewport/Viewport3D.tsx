import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import { MousePointerClick, Spline } from 'lucide-react';
import { useModelStore, type CameraView } from '../../store/useModelStore.ts';
import { useAnalysis, useUnits } from '../../store/useAnalysis.ts';
import type { Vec3 } from '../../types/model.ts';
import { COLORS, HEAT_GRADIENT_CSS } from '../../utils/colormap.ts';
import { fmt } from '../../utils/units.ts';
import { MemberMesh } from './MemberMesh.tsx';
import { AxisTriad, Label, Loads, Reactions, Supports } from './Annotations.tsx';
import { modelBounds, resultRange, toThree } from './sceneUtils.ts';

export function Viewport3D() {
  const nodes = useModelStore((s) => s.nodes);
  const view = useModelStore((s) => s.view);
  const setView = useModelStore((s) => s.setView);
  const tool = useModelStore((s) => s.tool);
  const pendingNode = useModelStore((s) => s.pendingNode);
  const r = useAnalysis();
  const U = useUnits();
  const { size } = modelBounds(nodes);

  const autoScale = r.ok && r.summary.maxDisp > 1e-12 ? (0.05 * size) / r.summary.maxDisp : 0;
  const scale = view.showDeformed ? autoScale * view.deformFactor : 0;
  const range = useMemo(() => resultRange(r.members.values(), view.resultType), [r, view.resultType]);

  const legend = (() => {
    switch (view.resultType) {
      case 'vonMises': return { title: 'Tensão de von Mises', lo: U.stress(range[0]), hi: U.stress(range[1]), unit: U.labels.stress };
      case 'deslocamento': return { title: 'Deslocamento total', lo: U.disp(range[0]), hi: U.disp(range[1]), unit: U.labels.disp };
      case 'momento': return { title: 'Momento fletor resultante', lo: U.moment(range[0]), hi: U.moment(range[1]), unit: U.labels.moment };
      case 'axial': return { title: 'Força axial (− compressão / + tração)', lo: U.force(range[0]), hi: U.force(range[1]), unit: U.labels.force };
      default: return null;
    }
  })();

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <Canvas
        camera={{ position: [18, 14, 18], fov: 35, near: 0.05, far: 2000 }}
        gl={{ antialias: true }}
        dpr={[1, 2]}
        onPointerMissed={() => useModelStore.getState().tool === 'selecionar' && useModelStore.getState().select(null)}
      >
        <color attach="background" args={['#F4F6F9']} />
        <ambientLight intensity={0.75} />
        <hemisphereLight args={['#ffffff', '#E2E8F0', 0.6]} />
        <directionalLight position={[20, 40, 25]} intensity={1.1} />
        <directionalLight position={[-20, 10, -15]} intensity={0.35} />
        <OrbitControls makeDefault enableDamping dampingFactor={0.12} />
        <CameraController />
        {view.showGrid && <Grid size={size} />}
        {/* Grupo em coordenadas do modelo (Z para cima) */}
        <group rotation={[-Math.PI / 2, 0, 0]}>
          <Structure scale={scale} range={range} />
          <AxisTriad size={size} />
        </group>
      </Canvas>

      {/* Dica de ferramenta */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-lg border border-line bg-white/90 px-2.5 py-1.5 text-[11px] text-muted shadow-sm">
        {tool === 'adicionarBarra' ? (
          <><Spline size={13} className="text-primary-strong" /> {pendingNode === null ? 'Clique no nó inicial da nova barra' : `Nó ${pendingNode} selecionado — clique no nó final`}</>
        ) : (
          <><MousePointerClick size={13} className="text-primary-strong" /> Clique em uma barra ou nó · arraste para orbitar · roda do mouse para zoom</>
        )}
      </div>

      {/* Legenda do mapa de cores */}
      {legend && r.ok && (
        <div className="absolute bottom-3 left-3 w-60 rounded-xl border border-line bg-white/95 p-2.5 shadow-sm">
          <div className="mb-1 text-[11px] font-semibold text-ink">{legend.title}</div>
          <div className="h-2.5 rounded-full" style={{ background: HEAT_GRADIENT_CSS }} />
          <div className="mt-1 flex justify-between text-[10px] text-muted tabular">
            <span>{fmt(legend.lo, 1)}</span>
            <span>{legend.unit}</span>
            <span>{fmt(legend.hi, 1)}</span>
          </div>
        </div>
      )}

      {/* Escala de deformação */}
      <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-line bg-white/95 px-3 py-2 shadow-sm">
        <span className="text-[11px] font-medium text-ink">Escala de Deformação</span>
        <input
          type="range"
          min={0}
          max={5}
          step={0.05}
          value={view.deformFactor}
          onChange={(e) => setView({ deformFactor: parseFloat(e.target.value), showDeformed: true })}
          className="w-44"
        />
        <span className="w-16 text-right text-[11px] text-muted tabular">× {fmt(scale, scale >= 10 ? 0 : 1)}</span>
      </div>
    </div>
  );
}

function Grid({ size }: { size: number }) {
  const extent = Math.ceil((size * 2.2) / 2) * 2;
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(extent, extent, COLORS.grid1, COLORS.grid2);
    (g.material as THREE.Material).transparent = true;
    (g.material as THREE.Material).opacity = 0.9;
    return g;
  }, [extent]);
  const { center } = modelBounds(useModelStore.getState().nodes);
  return <primitive object={grid} position={[center[0], -0.002, -center[1]]} />;
}

function Structure({ scale, range }: { scale: number; range: [number, number] }) {
  const nodes = useModelStore((s) => s.nodes);
  const members = useModelStore((s) => s.members);
  const sections = useModelStore((s) => s.sections);
  const materials = useModelStore((s) => s.materials);
  const nodalLoads = useModelStore((s) => s.nodalLoads);
  const memberLoads = useModelStore((s) => s.memberLoads);
  const selection = useModelStore((s) => s.selection);
  const view = useModelStore((s) => s.view);
  const tool = useModelStore((s) => s.tool);
  const pendingNode = useModelStore((s) => s.pendingNode);
  const select = useModelStore((s) => s.select);
  const clickNode = useModelStore((s) => s.clickNode);
  const r = useAnalysis();
  const U = useUnits();
  const { size } = modelBounds(nodes);
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const nodeR = size * 0.009;

  return (
    <group>
      {members.map((m) => {
        const ni = nodeMap.get(m.i), nj = nodeMap.get(m.j);
        const sec = sections.find((s) => s.id === m.sectionId);
        if (!ni || !nj || !sec) return null;
        return (
          <MemberMesh
            key={m.id}
            member={m}
            ni={ni}
            nj={nj}
            section={sec}
            materialColor={materials.find((x) => x.id === m.materialId)?.color ?? COLORS.member}
            result={r.ok ? r.members.get(m.id) : undefined}
            scale={scale}
            resultType={view.resultType}
            range={range}
            solid={view.showSolids}
            selected={selection?.type === 'member' && selection.id === m.id}
            interactive={tool === 'selecionar'}
            onSelect={(id) => select({ type: 'member', id })}
          />
        );
      })}

      {nodes.map((n) => {
        const d = (r.ok && r.displacements.get(n.id)) || [0, 0, 0];
        const p: Vec3 = [n.x + d[0] * scale, n.y + d[1] * scale, n.z + d[2] * scale];
        const sel = selection?.type === 'node' && selection.id === n.id;
        return (
          <NodeMarker
            key={n.id}
            position={p}
            radius={nodeR}
            selected={sel}
            pending={pendingNode === n.id}
            addMode={tool === 'adicionarBarra'}
            onClick={() => clickNode(n.id)}
          />
        );
      })}

      <Supports nodes={nodes} size={size} />
      {view.showLoads && (
        <Loads
          nodes={nodes} members={members} nodalLoads={nodalLoads} memberLoads={memberLoads}
          size={size} showLabels={view.showLabels} U={U}
        />
      )}
      {view.showReactions && r.ok && (
        <Reactions nodes={nodes} reactions={r.reactions} size={size} showLabels={view.showLabels} U={U} />
      )}
      {view.showLabels && (
        <>
          {nodes.map((n) => (
            <Label key={`nid${n.id}`} position={[n.x + nodeR * 2.5, n.y, n.z + nodeR * 2.5]}>N{n.id}</Label>
          ))}
          {members.map((m) => {
            const a = nodeMap.get(m.i), b = nodeMap.get(m.j);
            if (!a || !b) return null;
            return (
              <Html key={`mid${m.id}`} position={[(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]} center style={{ pointerEvents: 'none' }}>
                <div className="rounded-full bg-primary px-1.5 text-[10px] font-semibold text-white shadow-sm">{m.id}</div>
              </Html>
            );
          })}
        </>
      )}
    </group>
  );
}

/** Nó clicável. Uma esfera invisível maior facilita o clique, sobretudo no modo Adicionar Barra. */
function NodeMarker({ position, radius, selected, pending, addMode, onClick }: {
  position: Vec3;
  radius: number;
  selected: boolean;
  pending: boolean;
  addMode: boolean;
  onClick: () => void;
}) {
  const [hover, setHover] = useState(false);
  const r = radius * (pending || (addMode && hover) ? 2 : addMode ? 1.6 : selected || hover ? 1.5 : 1);
  const color = pending ? COLORS.load : selected ? COLORS.selected : addMode && hover ? COLORS.primary : addMode ? '#A5B4FC' : COLORS.node;
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[r, 20, 14]} />
        <meshStandardMaterial color={color} />
      </mesh>
      <mesh
        onClick={(e) => { e.stopPropagation(); onClick(); }}
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
      >
        <sphereGeometry args={[radius * (addMode ? 4.5 : 2.5), 12, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

/** Reposiciona a câmera nas vistas padrão (3D, Frontal, Lateral, Topo). */
function CameraController() {
  const cam = useModelStore((s) => s.camera);
  const nodes = useModelStore((s) => s.nodes);
  const { camera, controls } = useThree();

  useEffect(() => {
    const { center, size } = modelBounds(nodes);
    const c = toThree(center);
    const D = size * 2.2;
    const dirs: Record<CameraView, Vec3> = {
      '3d': [0.85, -1.1, 0.75], // direção em coordenadas do modelo
      frontal: [0, -1, 0],
      lateral: [1, 0, 0],
      topo: [0, -0.0001, 1],
    };
    const d = toThree(dirs[cam.view]).normalize().multiplyScalar(D);
    camera.position.copy(c.clone().add(d));
    camera.up.set(0, 1, 0);
    camera.lookAt(c);
    const oc = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (oc) {
      oc.target.copy(c);
      oc.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cam.nonce, controls]);
  return null;
}
