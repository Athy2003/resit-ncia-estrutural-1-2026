import { useMemo } from 'react';
import * as THREE from 'three';
import { Html, Line } from '@react-three/drei';
import type { MemberLoad, Node, NodalLoad, Vec3 } from '../../types/model.ts';
import { localAxes } from '../../solver/element.ts';
import { COLORS } from '../../utils/colormap.ts';
import { fmt, type Units } from '../../utils/units.ts';

const UP = new THREE.Vector3(0, 1, 0);

/** Seta 3D (em coordenadas do modelo) da origem `from` até `to`. */
export function Arrow({
  from, to, color, radius, double = false, opacity = 1,
}: { from: Vec3; to: Vec3; color: string; radius: number; double?: boolean; opacity?: number }) {
  const { pos, quat, len, head } = useMemo(() => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const dir = b.clone().sub(a);
    const len = dir.length();
    dir.normalize();
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    const head = Math.min(radius * 4, len * 0.4);
    return { pos: a, quat, len, head };
  }, [from[0], from[1], from[2], to[0], to[1], to[2], radius]);
  if (len < 1e-9) return null;
  const shaft = len - head * (double ? 1.6 : 1);
  return (
    <group position={pos} quaternion={quat}>
      <mesh position={[0, shaft / 2, 0]}>
        <cylinderGeometry args={[radius * 0.4, radius * 0.4, shaft, 10]} />
        <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} />
      </mesh>
      <mesh position={[0, len - head / 2, 0]}>
        <coneGeometry args={[radius * 1.3, head, 16]} />
        <meshStandardMaterial color={color} transparent={opacity < 1} opacity={opacity} />
      </mesh>
      {double && (
        <mesh position={[0, len - head * 1.1, 0]}>
          <coneGeometry args={[radius * 1.3, head, 16]} />
          <meshStandardMaterial color={color} />
        </mesh>
      )}
    </group>
  );
}

function Label({ position, children, tone = 'default' }: { position: Vec3; children: React.ReactNode; tone?: 'default' | 'load' | 'reaction' }) {
  const cls = {
    default: 'bg-white/90 text-slate-600 border-slate-200',
    load: 'bg-[#FDEBDC]/95 text-[#B7652B] border-[#F6C9A5]',
    reaction: 'bg-[#F3ECFE]/95 text-[#6B46C1] border-[#D9C6FB]',
  }[tone];
  return (
    <Html position={position} center style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
      <div className={`rounded border px-1 py-px text-[10px] font-medium whitespace-nowrap shadow-sm ${cls}`}>{children}</div>
    </Html>
  );
}

/* --------------------------------- Apoios --------------------------------- */

export function Supports({ nodes, size }: { nodes: Node[]; size: number }) {
  const s = size * 0.022;
  return (
    <group>
      {nodes.filter((n) => n.restraints.some(Boolean)).map((n) => {
        const r = n.restraints;
        const fixed = r.every(Boolean);
        const pinned = r[0] && r[1] && r[2] && !r[3] && !r[4] && !r[5];
        const p: Vec3 = [n.x, n.y, n.z];
        if (fixed) {
          return (
            <group key={n.id} position={p}>
              <mesh position={[0, 0, -s * 0.35]}>
                <boxGeometry args={[s * 3.2, s * 3.2, s * 0.7]} />
                <meshStandardMaterial color={COLORS.support} roughness={0.7} />
              </mesh>
              <mesh position={[0, 0, -s * 0.9]}>
                <boxGeometry args={[s * 4, s * 4, s * 0.35]} />
                <meshStandardMaterial color="#B9DFCF" roughness={0.8} />
              </mesh>
            </group>
          );
        }
        if (pinned) {
          return (
            <group key={n.id} position={p}>
              <mesh position={[0, 0, -s * 1.1]} rotation={[Math.PI / 2, 0, 0]}>
                <coneGeometry args={[s * 1.4, s * 2.2, 4]} />
                <meshStandardMaterial color={COLORS.support} roughness={0.7} />
              </mesh>
              <mesh position={[0, 0, -s * 2.35]}>
                <boxGeometry args={[s * 3.4, s * 3.4, s * 0.3]} />
                <meshStandardMaterial color="#B9DFCF" />
              </mesh>
            </group>
          );
        }
        return (
          <group key={n.id} position={p}>
            <mesh position={[0, 0, -s * 1.0]} rotation={[Math.PI / 2, 0, 0]}>
              <coneGeometry args={[s * 1.2, s * 1.8, 16]} />
              <meshStandardMaterial color={COLORS.support} />
            </mesh>
            <mesh position={[0, 0, -s * 2.3]}>
              <sphereGeometry args={[s * 0.45, 16, 12]} />
              <meshStandardMaterial color="#5FAF8F" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/* --------------------------------- Cargas --------------------------------- */

export function Loads({
  nodes, members, nodalLoads, memberLoads, size, showLabels, U,
}: {
  nodes: Node[];
  members: { id: number; i: number; j: number; beta: number }[];
  nodalLoads: NodalLoad[];
  memberLoads: MemberLoad[];
  size: number;
  showLabels: boolean;
  U: Units;
}) {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const memMap = new Map(members.map((m) => [m.id, m]));
  const base = size * 0.12;
  const radius = size * 0.004;
  const maxF = Math.max(1e-9, ...nodalLoads.flatMap((l) => l.F.slice(0, 3).map(Math.abs)), ...memberLoads.filter((l) => l.kind === 'pontual').map((l) => Math.abs(l.value)));
  const maxQ = Math.max(1e-9, ...memberLoads.filter((l) => l.kind === 'distribuida').map((l) => Math.abs(l.value)));
  const out: React.ReactNode[] = [];

  for (const l of nodalLoads) {
    const n = nodeMap.get(l.node);
    if (!n) continue;
    const p: Vec3 = [n.x, n.y, n.z];
    for (let k = 0; k < 6; k++) {
      const v = l.F[k];
      if (!v) continue;
      const dir: Vec3 = [0, 0, 0];
      dir[k % 3] = Math.sign(v);
      const len = k < 3 ? base * (0.45 + 0.55 * Math.abs(v) / maxF) : base * 0.8;
      const from: Vec3 = k < 3 ? [p[0] - dir[0] * len, p[1] - dir[1] * len, p[2] - dir[2] * len] : p;
      const to: Vec3 = k < 3 ? p : [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
      out.push(<Arrow key={`n${l.id}-${k}`} from={from} to={to} color={COLORS.load} radius={radius * 1.2} double={k >= 3} />);
      if (showLabels) {
        out.push(
          <Label key={`nl${l.id}-${k}`} position={k < 3 ? from : to} tone="load">
            {k < 3 ? `${fmt(U.force(Math.abs(v)), 1)} ${U.labels.force}` : `${fmt(U.moment(Math.abs(v)), 1)} ${U.labels.moment}`}
          </Label>,
        );
      }
    }
  }

  for (const l of memberLoads) {
    const m = memMap.get(l.member);
    if (!m) continue;
    const a = nodeMap.get(m.i), b = nodeMap.get(m.j);
    if (!a || !b) continue;
    const pa: Vec3 = [a.x, a.y, a.z], pb: Vec3 = [b.x, b.y, b.z];
    const ax = localAxes(pa, pb, m.beta);
    const s = Math.sign(l.value) || 1;
    let dir: Vec3;
    switch (l.direction) {
      case 'X': dir = [s, 0, 0]; break;
      case 'Y': dir = [0, s, 0]; break;
      case 'Z': dir = [0, 0, s]; break;
      case 'x': dir = ax.ex.map((c) => c * s) as Vec3; break;
      case 'y': dir = ax.ey.map((c) => c * s) as Vec3; break;
      case 'z': dir = ax.ez.map((c) => c * s) as Vec3; break;
    }
    const at = (t: number): Vec3 => [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t, pa[2] + (pb[2] - pa[2]) * t];
    if (l.kind === 'distribuida') {
      const len = base * 0.65 * (0.4 + 0.6 * Math.abs(l.value) / maxQ);
      const count = Math.max(4, Math.round(ax.L / (size * 0.06)));
      const tails: Vec3[] = [];
      for (let k = 0; k <= count; k++) {
        const tip = at(k / count);
        const tail: Vec3 = [tip[0] - dir[0] * len, tip[1] - dir[1] * len, tip[2] - dir[2] * len];
        tails.push(tail);
        out.push(<Arrow key={`d${l.id}-${k}`} from={tail} to={tip} color={COLORS.load} radius={radius * 0.75} opacity={0.9} />);
      }
      out.push(<Line key={`dl${l.id}`} points={tails} color={COLORS.load} lineWidth={1.5} />);
      if (showLabels) {
        out.push(
          <Label key={`dlb${l.id}`} position={tails[Math.floor(count / 2)]} tone="load">
            {fmt(U.dist(Math.abs(l.value)), 1)} {U.labels.dist}
          </Label>,
        );
      }
    } else {
      const tip = at(l.position);
      const len = base * (0.45 + 0.55 * Math.abs(l.value) / maxF);
      const tail: Vec3 = [tip[0] - dir[0] * len, tip[1] - dir[1] * len, tip[2] - dir[2] * len];
      out.push(<Arrow key={`p${l.id}`} from={tail} to={tip} color="#E07B39" radius={radius * 1.2} />);
      if (showLabels) {
        out.push(
          <Label key={`plb${l.id}`} position={tail} tone="load">
            {fmt(U.force(Math.abs(l.value)), 1)} {U.labels.force}
          </Label>,
        );
      }
    }
  }
  return <group>{out}</group>;
}

/* -------------------------------- Reações --------------------------------- */

export function Reactions({
  nodes, reactions, size, showLabels, U,
}: { nodes: Node[]; reactions: Map<number, number[]>; size: number; showLabels: boolean; U: Units }) {
  const base = size * 0.1;
  const radius = size * 0.0045;
  let maxF = 1e-9;
  for (const r of reactions.values()) for (let k = 0; k < 3; k++) maxF = Math.max(maxF, Math.abs(r[k]));
  const out: React.ReactNode[] = [];
  for (const n of nodes) {
    const r = reactions.get(n.id);
    if (!r) continue;
    const p: Vec3 = [n.x, n.y, n.z];
    for (let k = 0; k < 3; k++) {
      const v = r[k];
      if (Math.abs(v) < maxF * 1e-4) continue;
      const dir: Vec3 = [0, 0, 0];
      dir[k] = Math.sign(v);
      const len = base * (0.35 + 0.65 * Math.abs(v) / maxF);
      // Ponta da seta no apoio, deslocada para não sobrepor o símbolo do apoio
      const off = size * 0.03;
      const tip: Vec3 = [p[0] - dir[0] * off, p[1] - dir[1] * off, p[2] - dir[2] * off];
      const tail: Vec3 = [tip[0] - dir[0] * len, tip[1] - dir[1] * len, tip[2] - dir[2] * len];
      out.push(<Arrow key={`r${n.id}-${k}`} from={tail} to={tip} color={COLORS.reaction} radius={radius} />);
      if (showLabels) {
        out.push(
          <Label key={`rl${n.id}-${k}`} position={tail} tone="reaction">
            R{'xyz'[k]} = {fmt(U.force(v), 1)} {U.labels.force}
          </Label>,
        );
      }
    }
  }
  return <group>{out}</group>;
}

/* ------------------------------- Eixos/labels ------------------------------ */

export function AxisTriad({ size }: { size: number }) {
  const l = size * 0.12, r = size * 0.004;
  const axes: { to: Vec3; c: string; t: string }[] = [
    { to: [l, 0, 0], c: '#EE8B7E', t: 'X' },
    { to: [0, l, 0], c: '#84C7AE', t: 'Y' },
    { to: [0, 0, l], c: '#8EC5E8', t: 'Z' },
  ];
  return (
    <group>
      {axes.map((a) => (
        <group key={a.t}>
          <Arrow from={[0, 0, 0]} to={a.to} color={a.c} radius={r} />
          <Html position={a.to.map((v) => v * 1.15) as Vec3} center style={{ pointerEvents: 'none' }}>
            <span className="text-[11px] font-bold" style={{ color: a.c }}>{a.t}</span>
          </Html>
        </group>
      ))}
    </group>
  );
}

export { Label };
