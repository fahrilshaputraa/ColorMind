import { AlertTriangle } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { toHex } from '../../spec/color.ts';
import type { ComponentSpec, TokenRef } from '../../spec/types.ts';
import { ICON } from '../icon.ts';

const css = (t?: TokenRef): string | undefined =>
  !t ? undefined : t.value === 'transparent' ? 'transparent' : t.role ? `var(--color-${t.role})` : t.value;

const label = (t?: TokenRef): string => (!t ? '-' : t.value === 'transparent' ? 'transparent' : t.role ? `${t.role} (${toHex(t.value)})` : toHex(t.value));
const roles = (c: ComponentSpec) =>
  [c.bg?.role && `bg:${c.bg.role}`, c.text?.role && `text:${c.text.role}`, c.border?.color?.role && `border:${c.border.color.role}`].filter(Boolean).join(' ');

function styleOf(c: ComponentSpec): CSSProperties {
  const bg = css(c.bg) ?? 'transparent';
  const hover = bg === 'transparent' ? 'var(--color-surface-alt)' : `color-mix(in oklab, ${bg}, var(--color-text) 12%)`;
  const border = c.border?.none ? 'none' : c.border?.width ? `${c.border.width}px solid ${css(c.border.color) ?? 'var(--color-divider)'}` : undefined;
  return {
    ['--sc-bg' as string]: bg,
    ['--sc-hover' as string]: hover,
    background: 'var(--sc-bg)',
    color: css(c.text) ?? 'var(--color-text)',
    border,
    borderRadius: c.radius === undefined ? undefined : c.radius >= 999 ? 9999 : c.radius,
    padding: c.padding,
    fontSize: c.fontSize,
    fontWeight: c.fontWeight,
    fontFamily: 'var(--font-body)',
    boxShadow: c.shadow && c.shadow !== 'none' ? c.shadow : 'none',
  };
}

const STATES = ['default', 'hover', 'focus', 'active', 'disabled'] as const;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Sample({ c, state }: { c: ComponentSpec; state?: (typeof STATES)[number] }) {
  const common = { className: 'sc', 'data-state': state === 'default' ? undefined : state, 'data-roles-set': roles(c), style: styleOf(c) } as const;
  const text = c.variant ? cap(c.variant) : cap(c.kind);
  switch (c.kind) {
    case 'button':
      return <button type="button" disabled={state === 'disabled'} {...common} className="sc sc-btn">{text} action</button>;
    case 'input':
      return <input {...common} className="sc sc-input" disabled={state === 'disabled'} placeholder="Ask anything" readOnly defaultValue={state === 'focus' ? 'Typing here' : ''} />;
    case 'badge':
      return <span {...common} className="sc sc-badge">Marketing</span>;
    case 'avatar':
      return <span {...common} className="sc sc-avatar">JB</span>;
    case 'link':
      return <a href="#top" {...common} className="sc sc-link">Learn more &rarr;</a>;
    case 'nav':
      return <span {...common} className="sc sc-link">Product</span>;
    case 'card':
      return (
        <div {...common} className="sc sc-card">
          <p style={{ fontWeight: 600 }}>{c.name}</p>
          <p style={{ opacity: 0.8, fontSize: '0.875em' }}>Surface, radius and shadow as written in the file.</p>
        </div>
      );
    default:
      return <div {...common} className="sc sc-card"><p>{c.name}</p></div>;
  }
}

const hasStates = (c: ComponentSpec) => c.kind === 'button' || c.kind === 'input' || c.kind === 'link';

function Chip({ k, v }: { k: string; v: ReactNode }) {
  return <li className="inline-flex items-center gap-1.5 rounded-badge bg-surface-alt px-2.5 py-1 text-xs"><span className="text-text-muted">{k}</span><span className="font-medium">{v}</span></li>;
}

function Card({ c }: { c: ComponentSpec }) {
  if (!c.understood) {
    return (
      <li className="pv-card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold">{c.name}</h3>
          <span className="pv-badge pv-badge-warning"><AlertTriangle className="size-3" aria-hidden {...ICON} />Not understood</span>
        </div>
        <p className="mt-1 text-sm text-text-muted">Nothing here could be read as colors, radius, padding, font or shadow. The source text is shown instead.</p>
        <pre className="mt-3 max-h-48 overflow-auto rounded-image bg-surface-alt p-3 font-mono text-xs whitespace-pre-wrap">{c.source}</pre>
      </li>
    );
  }
  const states = hasStates(c) ? STATES.filter((s) => c.kind !== 'link' || s !== 'disabled') : (['default'] as const);
  return (
    <li className="pv-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold">{c.name}</h3>
        <span className="pv-badge">{c.kind}{c.variant ? ` / ${c.variant}` : ''}</span>
      </div>
      {c.purpose && <p className="mt-1 text-sm text-text-muted">{c.purpose}</p>}
      <div className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-4 rounded-image bg-surface-alt p-4">
        {states.map((s) => (
          <figure key={s} className="m-0 flex flex-col items-start gap-2">
            <Sample c={c} state={s} />
            {states.length > 1 && <figcaption className="text-xs text-text-muted capitalize">{s}</figcaption>}
          </figure>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5">
        <Chip k="background" v={label(c.bg)} />
        <Chip k="text" v={label(c.text)} />
        {c.border && <Chip k="border" v={c.border.none ? 'none' : `${c.border.width ?? 1}px ${label(c.border.color)}`} />}
        {c.radius !== undefined && <Chip k="radius" v={c.radius >= 999 ? 'pill' : `${c.radius}px`} />}
        {c.padding && <Chip k="padding" v={c.padding} />}
        {c.fontSize && <Chip k="font" v={`${c.fontName ?? ''} ${c.fontSize}px${c.fontWeight ? ` / ${c.fontWeight}` : ''}`.trim()} />}
        {c.shadow && <Chip k="shadow" v={c.shadow === 'none' ? 'none' : 'yes'} />}
      </ul>
      <details className="mt-3 text-xs text-text-muted"><summary className="cursor-pointer">Source text</summary><pre className="mt-2 whitespace-pre-wrap">{c.source}</pre></details>
    </li>
  );
}

/** Components read from the imported DESIGN.md, drawn from their tokens in every state. */
export function SpecComponents({ list }: { list: ComponentSpec[] }) {
  const bad = list.filter((c) => !c.understood).length;
  return (
    <section className="space-y-4" aria-labelledby="pv-from-md">
      <div>
        <h2 id="pv-from-md" className="text-xl font-semibold">From your DESIGN.md</h2>
        <p className="text-sm text-text-muted">{list.length} components read{bad ? `, ${bad} not understood` : ''}. Colors that match a role follow it; the rest keep the value from the file.</p>
      </div>
      <ul className="grid gap-4 lg:grid-cols-2">{list.map((c, i) => <Card key={`${c.name}-${i}`} c={c} />)}</ul>
    </section>
  );
}
