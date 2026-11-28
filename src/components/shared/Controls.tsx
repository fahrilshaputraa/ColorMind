import { useId } from 'react';
import type { ReactNode } from 'react';

export function Section({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 border-b border-line px-5 py-5 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-serif text-lg leading-tight">{title}</h3>
          {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

interface SegProps<T extends string | number> {
  label: string;
  value: T;
  options: { id: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  className?: string;
}

export function Segmented<T extends string | number>({ label, value, options, onChange, className = '' }: SegProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={`inline-flex gap-0.5 rounded-pill bg-mist p-0.5 ${className}`}>
      {options.map((o) => (
        <button
          key={String(o.id)}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          title={o.title}
          onClick={() => onChange(o.id)}
          className={`press inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-pill px-3 text-xs font-medium ${
            value === o.id ? 'bg-paper text-ink shadow-[0_1px_2px_rgb(23_25_28/0.12)]' : 'text-muted hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: string;
  onChange: (n: number) => void;
}

export function Slider({ label, value, min, max, step = 1, display, onChange }: SliderProps) {
  const id = useId();
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <label htmlFor={id} className="font-medium text-muted">{label}</label>
        <output htmlFor={id} className="font-mono text-ink tabular-nums">{display ?? value}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-6 w-full cursor-pointer accent-ink"
      />
    </div>
  );
}

export function SelectField({ label, value, options, onChange }: { label: string; value: string; options: { id: string; label: string }[]; onChange: (v: string) => void }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-muted">{label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full cursor-pointer rounded-field border border-line bg-paper px-3 text-sm focus-visible:border-ink"
      >
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function PillButton({ variant = 'ghost', className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'solid' | 'ghost' | 'peach' }) {
  const tone = variant === 'solid' ? 'bg-ink text-paper hover:bg-ink/90 border-ink' : variant === 'peach' ? 'bg-peach text-sienna border-peach hover:brightness-95' : 'bg-paper text-ink border-line hover:bg-fog';
  return (
    <button
      type="button"
      className={`press inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-pill border px-4 text-xs font-medium whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-40 ${tone} ${className}`}
      {...rest}
    />
  );
}
