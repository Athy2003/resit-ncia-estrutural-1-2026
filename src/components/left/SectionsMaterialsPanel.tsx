import { FlaskConical, Plus, Shapes, Trash2 } from 'lucide-react';
import { useModelStore } from '../../store/useModelStore.ts';
import { computeSectionProps } from '../../solver/sectionProps.ts';
import { SECTION_FIELDS, SECTION_TYPE_LABELS } from '../../data/library.ts';
import type { SectionType } from '../../types/model.ts';
import { fmt } from '../../utils/units.ts';
import { Card, NumberField, PropRow, SelectField, Sym } from '../ui/primitives.tsx';
import { SectionSketch } from './SectionSketch.tsx';

const SMALL_BTN = 'rounded-md p-1 text-muted hover:bg-primary-soft hover:text-primary-strong disabled:opacity-30';

export function SectionsMaterialsPanel() {
  return (
    <div className="flex flex-col gap-3">
      <SectionCard />
      <MaterialCard />
    </div>
  );
}

function SectionCard() {
  const sections = useModelStore((s) => s.sections);
  const activeId = useModelStore((s) => s.activeSectionId);
  const setActive = useModelStore((s) => s.setActiveSection);
  const update = useModelStore((s) => s.updateSection);
  const changeType = useModelStore((s) => s.changeSectionType);
  const addSection = useModelStore((s) => s.addSection);
  const deleteSection = useModelStore((s) => s.deleteSection);
  const inUse = useModelStore((s) => s.members.filter((m) => m.sectionId === activeId).length);
  const section = sections.find((s) => s.id === activeId) ?? sections[0];
  const p = computeSectionProps(section);

  // Exibição em mm / cm
  const mm2 = (v: number) => v * 1e6;
  const cm4 = (v: number) => v * 1e8;
  const cm3 = (v: number) => v * 1e6;

  return (
    <Card
      title="Seções Transversais"
      icon={<Shapes size={14} />}
      actions={
        <>
          <button className={SMALL_BTN} title="Nova seção" onClick={addSection}><Plus size={14} /></button>
          <button
            className={SMALL_BTN}
            title={inUse ? 'Seção em uso por barras' : 'Excluir seção'}
            disabled={inUse > 0 || sections.length <= 1}
            onClick={() => deleteSection(section.id)}
          >
            <Trash2 size={14} />
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <SelectField
          label="Seção ativa"
          value={section.id}
          onChange={setActive}
          options={sections.map((s) => ({ value: s.id, label: s.name }))}
        />
        <div className="grid grid-cols-2 gap-2">
          <label className="col-span-2 flex flex-col gap-0.5">
            <span className="text-[11px] text-muted">Nome</span>
            <input
              value={section.name}
              onChange={(e) => update(section.id, { name: e.target.value })}
              className="rounded-md border border-line px-2 py-1 text-[12px] outline-none focus:border-primary"
            />
          </label>
          <SelectField<SectionType>
            className="col-span-2"
            label="Tipo de perfil"
            value={section.type}
            onChange={(t) => changeType(section.id, t)}
            options={(Object.keys(SECTION_TYPE_LABELS) as SectionType[]).map((t) => ({ value: t, label: SECTION_TYPE_LABELS[t] }))}
          />
        </div>

        <div className="rounded-lg border border-line bg-app/60 p-1">
          <SectionSketch section={section} />
          <div className="pb-1 text-center text-[10px] text-muted">Cotas em mm · eixos locais y (vertical) e z</div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {SECTION_FIELDS[section.type].map((fd) => (
            <NumberField
              key={fd.key}
              label={<>{fd.label} (<Sym s={fd.symbol} />)</>}
              unit={fd.unit}
              min={0}
              value={section.dims[fd.key] ?? 0}
              onChange={(v) => update(section.id, { dims: { ...section.dims, [fd.key]: v } })}
            />
          ))}
        </div>

        <div className="mt-1 rounded-lg bg-primary-soft/60 px-3 py-2">
          <div className="mb-1 text-[11px] font-semibold text-primary-strong">Propriedades geométricas</div>
          <PropRow label={<>Área (<Sym s="A" />)</>} value={fmt(mm2(p.A), 0)} unit="mm²" />
          <PropRow label={<>Inércia (<Sym s="I_z" />)</>} value={fmt(cm4(p.Iz), 1)} unit="cm⁴" />
          <PropRow label={<>Inércia (<Sym s="I_y" />)</>} value={fmt(cm4(p.Iy), 1)} unit="cm⁴" />
          <PropRow label={<>Const. de torção (<Sym s="J" />)</>} value={fmt(cm4(p.J), 2)} unit="cm⁴" />
          <PropRow label={<>Módulo resistente (<Sym s="W_z" />)</>} value={fmt(cm3(p.Wz), 1)} unit="cm³" />
          <PropRow label={<>Módulo resistente (<Sym s="W_y" />)</>} value={fmt(cm3(p.Wy), 1)} unit="cm³" />
          <PropRow label={<>Área de cisalhamento (<Sym s="A_sy" />)</>} value={fmt(mm2(p.Asy), 0)} unit="mm²" />
          <PropRow label="Massa linear" value={fmt(p.A * 7850, 1)} unit="kg/m (aço)" />
        </div>
        <div className="text-[11px] text-muted">
          Utilizada por <b className="text-ink">{inUse}</b> barra(s).
        </div>
      </div>
    </Card>
  );
}

function MaterialCard() {
  const materials = useModelStore((s) => s.materials);
  const activeId = useModelStore((s) => s.activeMaterialId);
  const setActive = useModelStore((s) => s.setActiveMaterial);
  const update = useModelStore((s) => s.updateMaterial);
  const addMaterial = useModelStore((s) => s.addMaterial);
  const mat = materials.find((m) => m.id === activeId) ?? materials[0];
  const nu = mat.E / (2 * mat.G) - 1;

  return (
    <Card
      title="Materiais"
      icon={<FlaskConical size={14} />}
      actions={<button className={SMALL_BTN} title="Duplicar material" onClick={addMaterial}><Plus size={14} /></button>}
    >
      <div className="flex flex-col gap-2">
        <SelectField
          label="Biblioteca de materiais"
          value={mat.id}
          onChange={setActive}
          options={materials.map((m) => ({ value: m.id, label: m.name }))}
        />
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label={<>Módulo de elasticidade (<Sym s="E" />)</>}
            unit="GPa" min={0} value={mat.E / 1e9}
            onChange={(v) => update(mat.id, { E: v * 1e9 })}
          />
          <NumberField
            label={<>Módulo de cisalhamento (<Sym s="G" />)</>}
            unit="GPa" min={0} value={mat.G / 1e9}
            onChange={(v) => update(mat.id, { G: v * 1e9 })}
          />
          <NumberField
            label={<>Massa específica (<Sym s="ρ" />)</>}
            unit="kg/m³" min={0} value={mat.rho}
            onChange={(v) => update(mat.id, { rho: v })}
          />
          <NumberField
            label={<>Tensão de escoamento (<Sym s="f_y" />)</>}
            unit="MPa" min={0} value={mat.fy / 1e6}
            onChange={(v) => update(mat.id, { fy: v * 1e6 })}
          />
        </div>
        <PropRow label={<>Coeficiente de Poisson (<Sym s="ν" />)</>} value={fmt(nu, 3)} />
        {mat.id === 'c30' && (
          <p className="text-[11px] text-muted">Para o concreto, <Sym s="f_y" /> representa a resistência característica <Sym s="f_ck" />.</p>
        )}
      </div>
    </Card>
  );
}
