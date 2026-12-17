import { useEffect, useState, type ReactNode } from 'react';

/** Renderiza símbolos com subscrito: "b_f" → b<sub>f</sub>. */
export function Sym({ s }: { s: string }) {
  const [base, sub] = s.split('_');
  return (
    <span className="font-serif italic">
      {base}
      {sub && <sub className="text-[0.7em] not-italic">{sub}</sub>}
    </span>
  );
}

export function Card({ title, icon, actions, children, className = '' }: {
  title?: ReactNode;
  icon?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-xl border border-line bg-panel shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}>
      {title && (
        <header className="flex items-center gap-2 border-b border-line px-3 py-2">
          {icon && <span className="text-primary-strong">{icon}</span>}
          <h3 className="text-[12px] font-semibold uppercase tracking-wide text-ink">{title}</h3>
          <div className="ml-auto flex items-center gap-1">{actions}</div>
        </header>
      )}
      <div className="p-3">{children}</div>
    </section>
  );
}

/** Campo numérico que confirma o valor ao sair do campo ou pressionar Enter. */
export function NumberField({
  value,
  onChange,
  label,
  unit,
  step = 'any',
  min,
  digits = 4,
  className = '',
  compact = false,
}: {
  value: number;
  onChange: (v: number) => void;
  label?: ReactNode;
  unit?: string;
  step?: number | 'any';
  min?: number;
  digits?: number;
  className?: string;
  compact?: boolean;
}) {
  const show = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(digits + 2))) : '');
  const [text, setText] = useState(show(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, focused]);

  const commit = () => {
    const v = parseFloat(text.replace(',', '.'));
    if (Number.isFinite(v) && (min === undefined || v >= min)) onChange(v);
    else setText(show(value));
  };

  return (
    <label className={`flex flex-col gap-0.5 ${className}`}>
      {label && <span className="text-[11px] text-muted">{label}</span>}
      <div className="flex items-center rounded-md border border-line bg-white focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-soft">
        <input
          type="text"
          inputMode="decimal"
          step={step}
          value={text}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); commit(); }}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
          className={`w-full min-w-0 bg-transparent px-2 text-[12px] text-ink outline-none tabular ${compact ? 'py-0.5' : 'py-1'}`}
        />
        {unit && <span className="pr-2 text-[11px] whitespace-nowrap text-muted">{unit}</span>}
      </div>
    </label>
  );
}

export function SelectField<T extends string>({
  value,
  onChange,
  options,
  label,
  className = '',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  label?: ReactNode;
  className?: string;
}) {
  return (
    <label className={`flex flex-col gap-0.5 ${className}`}>
      {label && <span className="text-[11px] text-muted">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="rounded-md border border-line bg-white px-2 py-1 text-[12px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary-soft"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-[12px] text-ink select-none">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5" />
      {label}
    </label>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; icon?: ReactNode; title?: string }[];
  size?: 'sm' | 'md';
}) {
  return (
    <div className="inline-flex rounded-lg border border-line bg-app p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`flex items-center gap-1.5 rounded-md font-medium transition-colors ${
              size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-[12px]'
            } ${active ? 'bg-white text-primary-strong shadow-sm ring-1 ring-line' : 'text-muted hover:text-ink'}`}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function IconButton({
  onClick,
  title,
  children,
  active = false,
  tone = 'default',
  disabled = false,
}: {
  onClick: () => void;
  title: string;
  children: ReactNode;
  active?: boolean;
  tone?: 'default' | 'danger';
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      disabled={disabled}
      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? 'border-primary bg-primary-soft text-primary-strong'
          : tone === 'danger'
            ? 'border-line bg-white text-ink hover:border-[#FCA5A5] hover:bg-warn-bg hover:text-warn-ink'
            : 'border-line bg-white text-ink hover:border-primary hover:text-primary-strong'
      }`}
    >
      {children}
    </button>
  );
}

export function PropRow({ label, value, unit }: { label: ReactNode; value: string; unit?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 py-0.5 text-[12px]">
      <span className="text-muted">{label}</span>
      <span className="font-medium text-ink tabular">
        {value} {unit && <span className="text-[11px] font-normal text-muted">{unit}</span>}
      </span>
    </div>
  );
}
