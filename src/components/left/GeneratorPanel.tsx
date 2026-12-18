import { Building2, Minus, Plus, TriangleAlert, Wand2 } from 'lucide-react';
import { useModelStore } from '../../store/useModelStore.ts';
import { useUnits } from '../../store/useAnalysis.ts';
import { LIMITS, MAX_GENERATED_NODES, countGenerated, type FrameGeneratorParams } from '../../data/generator.ts';
import { fmt } from '../../utils/units.ts';
import { Card, NumberField, Segmented, SelectField } from '../ui/primitives.tsx';

/** Contador inteiro com botões − / +. */
function Stepper({ label, value, min, max, onChange }: {
  label: string; value: number; min: number; max: number; onChange: (v: number) => void;
}) {
  const btn = 'flex h-7 w-7 items-center justify-center rounded-md border border-line bg-white text-ink hover:border-primary hover:text-primary-strong disabled:opacity-30';
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] text-muted">{label}</span>
      <div className="flex items-center gap-1">
        <button className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} title="Diminuir"><Minus size={13} /></button>
        <span className="w-8 text-center text-[14px] font-semibold text-ink tabular">{value}</span>
        <button className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} title="Aumentar"><Plus size={13} /></button>
      </div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-app/50 p-2">
      <div className="mb-1.5 text-[11px] font-semibold text-ink">{title}</div>
      {children}
    </div>
  );
}

export function GeneratorPanel() {
  const g = useModelStore((s) => s.generator);
  const setG = useModelStore((s) => s.setGenerator);
  const generate = useModelStore((s) => s.generateStructure);
  const sections = useModelStore((s) => s.sections);
  const materials = useModelStore((s) => s.materials);
  const U = useUnits();
  const c = countGenerated(g);
  const tooBig = c.nodes > MAX_GENERATED_NODES;
  const unstable = g.nPorticos === 1 && g.apoio === 'articulado';

  const set = <K extends keyof FrameGeneratorParams>(k: K) => (v: FrameGeneratorParams[K]) => setG({ [k]: v } as Partial<FrameGeneratorParams>);
  const len = (k: 'espacamento' | 'vao' | 'peDireito', label: string) => (
    <NumberField label={label} unit={U.labels.len} min={0.01} value={U.len(g[k])} onChange={(v) => setG({ [k]: U.lenIn(v) })} />
  );
  const sectionOptions = sections.map((s) => ({ value: s.id, label: s.name }));

  return (
    <Card title="Gerador de Pórticos" icon={<Wand2 size={14} />}>
      <div className="flex flex-col gap-2">
        <Group title="Pórticos (planos ao longo de X)">
          <div className="grid grid-cols-2 items-end gap-2">
            <Stepper label="Quantidade" value={g.nPorticos} min={LIMITS.nPorticos[0]} max={LIMITS.nPorticos[1]} onChange={set('nPorticos')} />
            {len('espacamento', 'Espaçamento')}
          </div>
          <div className="mt-1 text-[10px] text-muted">
            Comprimento total: <b className="text-ink">{fmt(U.len((g.nPorticos - 1) * g.espacamento), 2)} {U.labels.len}</b>
          </div>
        </Group>

        <Group title="Vãos de cada pórtico (direção Y)">
          <div className="grid grid-cols-2 items-end gap-2">
            <Stepper label="Quantidade" value={g.nVaos} min={LIMITS.nVaos[0]} max={LIMITS.nVaos[1]} onChange={set('nVaos')} />
            {len('vao', 'Largura do vão')}
          </div>
          <div className="mt-1 text-[10px] text-muted">
            Largura total: <b className="text-ink">{fmt(U.len(g.nVaos * g.vao), 2)} {U.labels.len}</b>
          </div>
        </Group>

        <Group title="Pavimentos (direção Z)">
          <div className="grid grid-cols-2 items-end gap-2">
            <Stepper label="Quantidade" value={g.nPavimentos} min={LIMITS.nPavimentos[0]} max={LIMITS.nPavimentos[1]} onChange={set('nPavimentos')} />
            {len('peDireito', 'Pé-direito')}
          </div>
          <div className="mt-1 text-[10px] text-muted">
            Altura total: <b className="text-ink">{fmt(U.len(g.nPavimentos * g.peDireito), 2)} {U.labels.len}</b>
          </div>
        </Group>

        <Group title="Apoios na base">
          <Segmented<FrameGeneratorParams['apoio']>
            size="sm"
            value={g.apoio}
            onChange={set('apoio')}
            options={[
              { value: 'engaste', label: 'Engastados' },
              { value: 'articulado', label: 'Articulados (rótula)' },
            ]}
          />
        </Group>

        <Group title="Seções e material">
          <div className="flex flex-col gap-1.5">
            <SelectField label="Pilares" value={g.secaoPilar} onChange={set('secaoPilar')} options={sectionOptions} />
            <SelectField label="Vigas dos pórticos (Y)" value={g.secaoVigaPortico} onChange={set('secaoVigaPortico')} options={sectionOptions} />
            <SelectField label="Vigas longitudinais (X)" value={g.secaoVigaLongitudinal} onChange={set('secaoVigaLongitudinal')} options={sectionOptions} />
            <SelectField label="Material" value={g.materialId} onChange={set('materialId')} options={materials.map((m) => ({ value: m.id, label: m.name }))} />
          </div>
        </Group>

        <Group title="Carregamentos">
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="q vigas dos pórticos (↓)" unit={U.labels.dist} min={0}
              value={U.dist(g.qPortico)} onChange={(v) => setG({ qPortico: U.distIn(v) })}
            />
            <NumberField
              label="q vigas longitudinais (↓)" unit={U.labels.dist} min={0}
              value={U.dist(g.qLongitudinal)} onChange={(v) => setG({ qLongitudinal: U.distIn(v) })}
            />
            <NumberField
              label="Horizontal por pavimento" unit={U.labels.force} min={0}
              value={U.force(g.cargaHorizontal)} onChange={(v) => setG({ cargaHorizontal: U.forceIn(v) })}
            />
            <SelectField<FrameGeneratorParams['direcaoHorizontal']>
              label="Direção da horizontal"
              value={g.direcaoHorizontal}
              onChange={set('direcaoHorizontal')}
              options={[{ value: 'X', label: '+X (longitudinal)' }, { value: 'Y', label: '+Y (plano do pórtico)' }]}
            />
          </div>
          <p className="mt-1 text-[10px] text-muted">A carga horizontal é dividida igualmente entre os nós da fachada de barlavento. O peso próprio é configurado na aba Carregamentos.</p>
        </Group>

        <div className="flex items-center justify-between text-[11px] text-muted">
          <span><Building2 size={12} className="mr-1 inline" />{c.nodes} nós · {c.members} barras</span>
          <span>{c.pilares} pilares · {c.vigasPortico + c.vigasLong} vigas</span>
        </div>

        {unstable && (
          <div className="flex gap-1.5 rounded-md bg-warn-bg px-2 py-1.5 text-[11px] text-warn-ink">
            <TriangleAlert size={14} className="shrink-0" />
            Um único pórtico com bases articuladas é instável fora do plano (gira em torno da linha dos apoios). Use bases engastadas ou mais de um pórtico.
          </div>
        )}
        {tooBig && (
          <div className="flex gap-1.5 rounded-md bg-warn-bg px-2 py-1.5 text-[11px] text-warn-ink">
            <TriangleAlert size={14} className="shrink-0" />
            Modelo grande demais ({c.nodes} nós). O limite é {MAX_GENERATED_NODES} nós para manter a análise instantânea.
          </div>
        )}

        <button
          disabled={tooBig}
          onClick={generate}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-[12px] font-semibold text-white shadow-sm hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Wand2 size={14} /> Gerar estrutura
        </button>
        <p className="-mt-1 text-center text-[10px] text-muted">Substitui os nós, barras e cargas atuais.</p>
      </div>
    </Card>
  );
}
