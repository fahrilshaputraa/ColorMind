import { AlertTriangle, CheckCircle2, Info, Loader2, XCircle } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ICON } from './icon.ts';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive' | 'inverse';
export type ButtonState = 'default' | 'hover' | 'focus' | 'active' | 'disabled' | 'loading';
export type Tone = 'success' | 'warning' | 'error' | 'info';


interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  state?: ButtonState;
  size?: 'sm' | 'md' | 'lg';
  block?: boolean;
}

export function Button({ variant = 'primary', state = 'default', size = 'md', block, className = '', children, ...rest }: ButtonProps) {
  const cls = `pv-btn pv-btn-${variant} ${size === 'lg' ? 'pv-btn-lg' : size === 'sm' ? 'pv-btn-sm' : ''} ${block ? 'pv-btn-block' : ''} ${className}`;
  return (
    <button
      type="button"
      className={cls}
      data-state={state === 'default' ? undefined : state}
      disabled={state === 'disabled' || state === 'loading' || undefined}
      aria-busy={state === 'loading' || undefined}
      {...rest}
    >
      {state === 'loading' && <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden {...ICON} />}
      {children}
    </button>
  );
}

export function Badge({ tone, children }: { tone?: 'primary' | 'accent' | Tone; children: ReactNode }) {
  return <span className={`pv-badge ${tone ? `pv-badge-${tone}` : ''}`}>{children}</span>;
}

const TONE_ICON = { success: CheckCircle2, warning: AlertTriangle, error: XCircle, info: Info } as const;

export function Alert({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  const Icon = TONE_ICON[tone];
  return (
    <div className={`pv-alert pv-alert-${tone}`} role="status">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden {...ICON} />
      <div>
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-text-muted">{children}</p>
      </div>
    </div>
  );
}

export function Field({ label, help, children, htmlFor }: { label: string; help?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="pv-field">
      <label className="pv-label" htmlFor={htmlFor}>{label}</label>
      {children}
      {help && <p className="pv-help">{help}</p>}
    </div>
  );
}

export function LogoMark({ name, size = 'md' }: { name: string; size?: 'md' | 'sm' }) {
  return (
    <span className="inline-flex items-center gap-2 font-heading font-semibold text-text">
      <span className={`inline-flex items-center justify-center rounded-button bg-primary font-body text-on-primary ${size === 'sm' ? 'size-6 text-xs' : 'size-8 text-sm'}`} aria-hidden>
        {name.trim().charAt(0).toUpperCase()}
      </span>
      <span className="max-w-[16ch] truncate text-lg">{name}</span>
    </span>
  );
}
