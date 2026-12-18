import { create } from 'zustand';
import type {
  EndReleases,
  Material,
  Member,
  MemberLoad,
  NodalLoad,
  Node,
  Restraints,
  Section,
  SectionType,
  StructuralModel,
} from '../types/model.ts';
import { createExampleModel, noReleases } from '../data/example.ts';
import { DEFAULT_GENERATOR, generateFrame, type FrameGeneratorParams } from '../data/generator.ts';
import { DEFAULT_DIMS, SECTION_TYPE_LABELS } from '../data/library.ts';
import type { UnitSystemId } from '../utils/units.ts';

export type AppMode = 'estrutura' | 'secoes' | 'cargas';
export type CameraView = '3d' | 'frontal' | 'lateral' | 'topo';
export type ResultType = 'vonMises' | 'deslocamento' | 'momento' | 'axial' | 'nenhum';
export type Tool = 'selecionar' | 'adicionarBarra';
export type BottomTab = 'diagramas' | 'reacoes' | 'deslocamentos';

export type Selection = { type: 'member'; id: number } | { type: 'node'; id: number } | null;

export interface ViewSettings {
  resultType: ResultType;
  showSolids: boolean;
  showLoads: boolean;
  showReactions: boolean;
  showGrid: boolean;
  showLabels: boolean;
  showDeformed: boolean;
  /** Fator do controle deslizante (1 = escala automática). */
  deformFactor: number;
}

interface State extends StructuralModel {
  mode: AppMode;
  tool: Tool;
  pendingNode: number | null;
  selection: Selection;
  activeSectionId: string;
  activeMaterialId: string;
  units: UnitSystemId;
  view: ViewSettings;
  camera: { view: CameraView; nonce: number };
  bottomTab: BottomTab;
  generator: FrameGeneratorParams;

  setMode: (m: AppMode) => void;
  setTool: (t: Tool) => void;
  setUnits: (u: UnitSystemId) => void;
  setView: (v: Partial<ViewSettings>) => void;
  setCamera: (v: CameraView) => void;
  setBottomTab: (t: BottomTab) => void;
  select: (s: Selection) => void;
  clickNode: (id: number) => void;

  addNode: (x: number, y: number, z: number) => number;
  updateNode: (id: number, patch: Partial<Omit<Node, 'id'>>) => void;
  setRestraints: (id: number, r: Restraints) => void;
  addMember: (i: number, j: number) => void;
  updateMember: (id: number, patch: Partial<Omit<Member, 'id'>>) => void;
  setRelease: (id: number, end: 'start' | 'end', key: keyof EndReleases, value: boolean) => void;
  deleteSelected: () => void;
  resetExample: () => void;
  setGenerator: (patch: Partial<FrameGeneratorParams>) => void;
  /** Substitui nós, barras e cargas pela estrutura gerada com os parâmetros atuais. */
  generateStructure: () => void;

  setActiveSection: (id: string) => void;
  updateSection: (id: string, patch: Partial<Omit<Section, 'id'>>) => void;
  changeSectionType: (id: string, type: SectionType) => void;
  addSection: () => void;
  deleteSection: (id: string) => void;

  setActiveMaterial: (id: string) => void;
  updateMaterial: (id: string, patch: Partial<Omit<Material, 'id'>>) => void;
  addMaterial: () => void;

  setSelfWeight: (v: boolean) => void;
  addNodalLoad: (node: number) => void;
  updateNodalLoad: (id: number, F: NodalLoad['F']) => void;
  removeNodalLoad: (id: number) => void;
  addMemberLoad: (member: number, kind: MemberLoad['kind']) => void;
  updateMemberLoad: (id: number, patch: Partial<Omit<MemberLoad, 'id'>>) => void;
  removeMemberLoad: (id: number) => void;
}

const nextId = (items: { id: number }[]) => items.reduce((m, x) => Math.max(m, x.id), 0) + 1;

const initialView: ViewSettings = {
  resultType: 'vonMises',
  showSolids: true,
  showLoads: true,
  showReactions: false,
  showGrid: true,
  showLabels: false,
  showDeformed: true,
  deformFactor: 1,
};

const example = () => {
  const { firstBeam, ...model } = createExampleModel();
  return { model, firstBeam };
};
const initial = example();

export const useModelStore = create<State>((set, get) => ({
  ...initial.model,
  mode: 'estrutura',
  tool: 'selecionar',
  pendingNode: null,
  selection: initial.firstBeam ? { type: 'member', id: initial.firstBeam } : null,
  activeSectionId: 'w310',
  activeMaterialId: 'a572',
  units: 'kN_m',
  view: initialView,
  camera: { view: '3d', nonce: 0 },
  bottomTab: 'diagramas',
  generator: { ...DEFAULT_GENERATOR },

  setMode: (mode) => set({ mode }),
  setTool: (tool) => set({ tool, pendingNode: null }),
  setUnits: (units) => set({ units }),
  setView: (v) => set((s) => ({ view: { ...s.view, ...v } })),
  setCamera: (view) => set((s) => ({ camera: { view, nonce: s.camera.nonce + 1 } })),
  setBottomTab: (bottomTab) => set({ bottomTab }),
  select: (selection) => {
    const s = get();
    if (selection?.type === 'member') {
      const m = s.members.find((x) => x.id === selection.id);
      if (m) set({ selection, activeSectionId: m.sectionId, activeMaterialId: m.materialId });
      return;
    }
    set({ selection });
  },
  clickNode: (id) => {
    const s = get();
    if (s.tool === 'adicionarBarra') {
      if (s.pendingNode === null) set({ pendingNode: id });
      else if (s.pendingNode !== id) {
        s.addMember(s.pendingNode, id);
        set({ pendingNode: null });
      }
      return;
    }
    set({ selection: { type: 'node', id } });
  },

  addNode: (x, y, z) => {
    const id = nextId(get().nodes);
    set((s) => ({
      nodes: [...s.nodes, { id, x, y, z, restraints: [false, false, false, false, false, false] }],
      selection: { type: 'node', id },
    }));
    return id;
  },
  updateNode: (id, patch) =>
    set((s) => ({ nodes: s.nodes.map((n) => (n.id === id ? { ...n, ...patch } : n)) })),
  setRestraints: (id, r) =>
    set((s) => ({ nodes: s.nodes.map((n) => (n.id === id ? { ...n, restraints: r } : n)) })),
  addMember: (i, j) => {
    const s = get();
    if (s.members.some((m) => (m.i === i && m.j === j) || (m.i === j && m.j === i))) return;
    const id = nextId(s.members);
    set({
      members: [
        ...s.members,
        {
          id, i, j, sectionId: s.activeSectionId, materialId: s.activeMaterialId,
          theory: 'euler-bernoulli', beta: 0, releases: noReleases(),
        },
      ],
      selection: { type: 'member', id },
    });
  },
  updateMember: (id, patch) =>
    set((s) => ({ members: s.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
  setRelease: (id, end, key, value) =>
    set((s) => ({
      members: s.members.map((m) =>
        m.id === id
          ? { ...m, releases: { ...m.releases, [end]: { ...m.releases[end], [key]: value } } }
          : m,
      ),
    })),
  deleteSelected: () => {
    const { selection } = get();
    if (!selection) return;
    if (selection.type === 'member') {
      set((s) => ({
        members: s.members.filter((m) => m.id !== selection.id),
        memberLoads: s.memberLoads.filter((l) => l.member !== selection.id),
        selection: null,
      }));
    } else {
      set((s) => {
        const removed = s.members.filter((m) => m.i === selection.id || m.j === selection.id).map((m) => m.id);
        return {
          nodes: s.nodes.filter((n) => n.id !== selection.id),
          members: s.members.filter((m) => !removed.includes(m.id)),
          memberLoads: s.memberLoads.filter((l) => !removed.includes(l.member)),
          nodalLoads: s.nodalLoads.filter((l) => l.node !== selection.id),
          selection: null,
        };
      });
    }
  },
  setGenerator: (patch) => set((s) => ({ generator: { ...s.generator, ...patch } })),
  generateStructure: () => {
    const s = get();
    // Garante que as seções/material escolhidos ainda existem na biblioteca
    const sec = (id: string) => (s.sections.some((x) => x.id === id) ? id : s.sections[0].id);
    const params = {
      ...s.generator,
      secaoPilar: sec(s.generator.secaoPilar),
      secaoVigaPortico: sec(s.generator.secaoVigaPortico),
      secaoVigaLongitudinal: sec(s.generator.secaoVigaLongitudinal),
      materialId: s.materials.some((m) => m.id === s.generator.materialId) ? s.generator.materialId : s.materials[0].id,
    };
    const g = generateFrame(params);
    set({
      generator: params,
      nodes: g.nodes,
      members: g.members,
      nodalLoads: g.nodalLoads,
      memberLoads: g.memberLoads,
      selection: g.firstBeam ? { type: 'member', id: g.firstBeam } : null,
      tool: 'selecionar',
      pendingNode: null,
      camera: { view: '3d', nonce: s.camera.nonce + 1 },
    });
  },
  resetExample: () => {
    const ex = example();
    set({
      ...ex.model,
      generator: { ...DEFAULT_GENERATOR },
      selection: ex.firstBeam ? { type: 'member', id: ex.firstBeam } : null,
      activeSectionId: 'w310',
      activeMaterialId: 'a572',
      tool: 'selecionar',
      pendingNode: null,
      camera: { view: '3d', nonce: get().camera.nonce + 1 },
    });
  },

  setActiveSection: (activeSectionId) => set({ activeSectionId }),
  updateSection: (id, patch) =>
    set((s) => ({ sections: s.sections.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
  changeSectionType: (id, type) =>
    set((s) => ({
      sections: s.sections.map((x) => (x.id === id ? { ...x, type, dims: { ...DEFAULT_DIMS[type] } } : x)),
    })),
  addSection: () => {
    const id = `sec-${Date.now().toString(36)}`;
    set((s) => ({
      sections: [...s.sections, { id, name: `${SECTION_TYPE_LABELS.I} — nova`, type: 'I', dims: { ...DEFAULT_DIMS.I } }],
      activeSectionId: id,
    }));
  },
  deleteSection: (id) => {
    const s = get();
    if (s.members.some((m) => m.sectionId === id) || s.sections.length <= 1) return;
    const sections = s.sections.filter((x) => x.id !== id);
    set({ sections, activeSectionId: sections[0].id });
  },

  setActiveMaterial: (activeMaterialId) => set({ activeMaterialId }),
  updateMaterial: (id, patch) =>
    set((s) => ({ materials: s.materials.map((x) => (x.id === id ? { ...x, ...patch } : x)) })),
  addMaterial: () => {
    const id = `mat-${Date.now().toString(36)}`;
    const base = get().materials.find((m) => m.id === get().activeMaterialId) ?? get().materials[0];
    set((s) => ({
      materials: [...s.materials, { ...base, id, name: `${base.name} (cópia)` }],
      activeMaterialId: id,
    }));
  },

  setSelfWeight: (selfWeight) => set({ selfWeight }),
  addNodalLoad: (node) =>
    set((s) => ({
      nodalLoads: [...s.nodalLoads, { id: nextId(s.nodalLoads), node, F: [0, 0, -10e3, 0, 0, 0] }],
    })),
  updateNodalLoad: (id, F) =>
    set((s) => ({ nodalLoads: s.nodalLoads.map((l) => (l.id === id ? { ...l, F } : l)) })),
  removeNodalLoad: (id) => set((s) => ({ nodalLoads: s.nodalLoads.filter((l) => l.id !== id) })),
  addMemberLoad: (member, kind) =>
    set((s) => ({
      memberLoads: [
        ...s.memberLoads,
        {
          id: nextId(s.memberLoads), member, kind, direction: 'Z',
          value: kind === 'distribuida' ? -5e3 : -10e3, position: 0.5,
        },
      ],
    })),
  updateMemberLoad: (id, patch) =>
    set((s) => ({ memberLoads: s.memberLoads.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
  removeMemberLoad: (id) => set((s) => ({ memberLoads: s.memberLoads.filter((l) => l.id !== id) })),
}));
