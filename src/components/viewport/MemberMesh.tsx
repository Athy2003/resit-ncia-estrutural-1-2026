import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { Line } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import type { Member, MemberResult, Node, Section, Vec3 } from '../../types/model.ts';
import { localAxes } from '../../solver/element.ts';
import { sectionOutline } from '../../solver/sectionProps.ts';
import { heatColor, COLORS } from '../../utils/colormap.ts';
import type { ResultType } from '../../store/useModelStore.ts';
import { sampleStation, stationValue } from './sceneUtils.ts';

const STEPS = 20;

interface Props {
  member: Member;
  ni: Node;
  nj: Node;
  section: Section;
  materialColor: string;
  result?: MemberResult;
  scale: number;
  resultType: ResultType;
  range: [number, number];
  solid: boolean;
  selected: boolean;
  interactive: boolean;
  onSelect: (id: number) => void;
}

/** Barra renderizada como perfil sólido extrudado (ou linha), com deformada e mapa de cores. */
export function MemberMesh(p: Props) {
  const [hovered, setHovered] = useState(false);
  const pi: Vec3 = [p.ni.x, p.ni.y, p.ni.z];
  const pj: Vec3 = [p.nj.x, p.nj.y, p.nj.z];
  const axes = useMemo(() => localAxes(pi, pj, p.member.beta), [pi[0], pi[1], pi[2], pj[0], pj[1], pj[2], p.member.beta]);
  const { L, ex, ey, ez } = axes;

  const colorAt = (x: number): THREE.Color => {
    if (!p.result || p.resultType === 'nenhum') return new THREE.Color(p.materialColor);
    const v = stationValue(sampleStation(p.result, x), p.resultType);
    const [lo, hi] = p.range;
    const [r, g, b] = heatColor((v - lo) / (hi - lo || 1));
    return new THREE.Color(r, g, b);
  };
  const dispAt = (x: number): Vec3 => {
    if (!p.result || !p.scale) return [0, 0, 0];
    const d = sampleStation(p.result, x).disp;
    return [d[0] * p.scale, d[1] * p.scale, d[2] * p.scale];
  };

  // Geometria sólida: contorno da seção extrudado ao longo do eixo local x
  const geometry = useMemo(() => {
    if (!p.solid) return null;
    const o = sectionOutline(p.section);
    const mm = 1e-3;
    const toShape = (pts: [number, number][]) => pts.map(([z, y]) => new THREE.Vector2(-z * mm, y * mm));
    const shape = new THREE.Shape(toShape(o.outer));
    o.holes.forEach((h) => shape.holes.push(new THREE.Path(toShape(h))));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: L, steps: STEPS, bevelEnabled: false, curveSegments: 24 });
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cache = new Map<number, { d: Vec3; c: THREE.Color }>();
    for (let k = 0; k < pos.count; k++) {
      const sx = pos.getX(k), sy = pos.getY(k), sz = pos.getZ(k);
      const key = Math.round((sz / L) * STEPS);
      let entry = cache.get(key);
      if (!entry) { entry = { d: dispAt(sz), c: colorAt(sz) }; cache.set(key, entry); }
      const z = -sx, y = sy, x = sz;
      // Posição global (coordenadas do modelo) = nó i + eixos locais + deslocamento
      const gx = pi[0] + ex[0] * x + ey[0] * y + ez[0] * z + entry.d[0];
      const gy = pi[1] + ex[1] * x + ey[1] * y + ez[1] * z + entry.d[1];
      const gz = pi[2] + ex[2] * x + ey[2] * y + ez[2] * z + entry.d[2];
      pos.setXYZ(k, gx, gy, gz);
      colors.set([entry.c.r, entry.c.g, entry.c.b], k * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.solid, p.section, axes, p.result, p.scale, p.resultType, p.range[0], p.range[1], p.materialColor]);

  // Eixo deformado (para modo linha e destaque de seleção)
  const axisLine = useMemo(() => {
    const pts: Vec3[] = [];
    const cols: [number, number, number][] = [];
    const n = 24;
    for (let k = 0; k <= n; k++) {
      const x = (L * k) / n;
      const d = dispAt(x);
      pts.push([pi[0] + ex[0] * x + d[0], pi[1] + ex[1] * x + d[1], pi[2] + ex[2] * x + d[2]]);
      const c = colorAt(x);
      cols.push([c.r, c.g, c.b]);
    }
    return { pts, cols };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [axes, p.result, p.scale, p.resultType, p.range[0], p.range[1], p.materialColor]);

  const events = p.interactive
    ? {
        onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); p.onSelect(p.member.id); },
        onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHovered(true); document.body.style.cursor = 'pointer'; },
        onPointerOut: () => { setHovered(false); document.body.style.cursor = ''; },
      }
    : {};

  const highlight = p.selected || hovered;

  return (
    <group>
      {/* Eixo indeformado */}
      {p.scale > 0 && p.result && (
        <Line points={[pi, pj]} color={COLORS.undeformed} lineWidth={1} dashed dashSize={0.15} gapSize={0.1} />
      )}
      {geometry ? (
        <mesh geometry={geometry} {...events}>
          <meshStandardMaterial
            vertexColors
            roughness={0.55}
            metalness={0.05}
            emissive={p.selected ? COLORS.selected : hovered ? '#A5B4FC' : '#000000'}
            emissiveIntensity={p.selected ? 0.35 : hovered ? 0.2 : 0}
          />
        </mesh>
      ) : (
        <>
          <Line points={axisLine.pts} vertexColors={axisLine.cols} lineWidth={highlight ? 5 : 3.5} />
          {/* Área de captura de clique mais espessa */}
          <Line points={axisLine.pts} lineWidth={14} transparent opacity={0} {...events} />
        </>
      )}
      {p.selected && geometry && (
        <Line points={axisLine.pts} color={COLORS.selected} lineWidth={2.5} depthTest={false} />
      )}
    </group>
  );
}
