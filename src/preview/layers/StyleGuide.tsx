import { useLayoutEffect, useRef, useState } from 'react';
import { AlertTriangle, Check, Lock } from 'lucide-react';
import { contrast, toHex } from '../../spec/color.ts';
import { REQUIREMENTS, similarRoles, violations } from '../../spec/contrast.ts';
import { bestOn, inkFor } from '../../spec/scale.ts';
import { ROLES, STOPS, TYPE_LEVELS } from '../../spec/types.ts';
import type { ColorRole, DesignSpec, Mode, Scale } from '../../spec/types.ts';
import { cvdReport } from '../../spec/cvd.ts';
import type { CvdTypeResult } from '../../spec/cvd.ts';
import { sendToHost } from '../protocol.ts';
import { measureShares } from '../measure.ts';
import type { Share } from '../measure.ts';
import type { ScreenId } from '../protocol.ts';
import { ScreenView } from '../PreviewRoot.tsx';
import {  } from '../ui.tsx';
import { ICON } from '../icon.ts';

const GROUPS: { title: string; roles: ColorRole[] }[] = [
  { title: 'Surfaces', roles: ['canvas', 'surface', 'surface-alt', 'border', 'divider'] },
  { title: 'Text', roles: ['text', 'text-muted', 'text-subtle'] },
  { title: 'Actions', roles: ['primary', 'on-primary', 'primary-hover', 'accent', 'on-accent', 'focus-ring'] },
  { title: 'Status', roles: ['success', 'on-success', 'warning', 'on-warning', 'error', 'on-error', 'info', 'on-info'] },
];

const fix = (r: number) => (r >= 100 ? '99+' : r.toFixed(1));

function Heading({ children, hint }: { children: string; hint?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-2xl font-semibold tracking-tight">{children}</h2>
      {hint && <p className="mt-1 text-sm text-text-muted">{hint}</p>}
    </div>
  );
}

function FixButton({ fg, bg, mode, min }: { fg: ColorRole; bg: ColorRole; mode: Mode; min: number }) {
  return (
    <button type="button" onClick={() => sendToHost({ type: 'action', action: 'fix', fg, bg, mode, min })}
      className="ml-1 inline-flex h-5 cursor-pointer items-center rounded-badge bg-text px-2 text-[10px] font-medium text-canvas hover:opacity-90">
      Fix
    </button>
  );
}

function RoleCard({ spec, role, mode }: { spec: DesignSpec; role: ColorRole; mode: Mode }) {
  const rc = spec.color.roles[role];
  const reqs = REQUIREMENTS.filter((r) => r.fg === role);
  const other: Mode = mode === 'light' ? 'dark' : 'light';
  return (
    <div className="pv-card overflow-hidden">
      <div className="flex h-16 items-end justify-between p-2" style={{ background: rc[mode] }}>
        {rc.locked && <Lock className="size-3.5" style={{ color: bestOn(rc[mode], inkFor(0)) }} aria-label="Locked" {...ICON} />}
      </div>
      <div className="space-y-2 p-3">
        <p className="text-sm font-semibold">{role}</p>
        <dl className="space-y-1 text-xs text-text-muted">
          <div className="flex items-center gap-2"><span className="size-3 rounded-sm border border-divider" style={{ background: rc.light }} aria-hidden /><dt className="w-8">Light</dt><dd className="font-mono">{toHex(rc.light)}</dd></div>
          <div className="flex items-center gap-2"><span className="size-3 rounded-sm border border-divider" style={{ background: rc.dark }} aria-hidden /><dt className="w-8">Dark</dt><dd className="font-mono">{toHex(rc.dark)}</dd></div>
        </dl>
        {reqs.length > 0 && (
          <ul className="space-y-0.5 border-t border-divider pt-2 text-xs">
            {reqs.map((r) => {
              const ratio = contrast(rc[mode], spec.color.roles[r.bg][mode]);
              const ok = ratio >= r.min - 1e-9;
              const ratioOther = contrast(rc[other], spec.color.roles[r.bg][other]);
              return (
                <li key={r.bg} className="flex items-center justify-between gap-2">
                  <span className="truncate text-text-muted">on {r.bg}</span>
                  <span className={`inline-flex items-center gap-1 font-medium tabular-nums ${ok ? '' : 'status-error'}`}>
                    {ok ? <Check className="size-3" aria-label="passes" {...ICON} /> : <AlertTriangle className="size-3" aria-label="fails" {...ICON} />}
                    {fix(ratio)}:1<span className="font-normal text-text-subtle"> / {fix(ratioOther)}</span>
                    {!ok && <FixButton fg={role} bg={r.bg} mode={mode} min={r.min} />}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

const MATRIX_FG: ColorRole[] = ['text', 'text-muted', 'text-subtle', 'border', 'primary', 'accent', 'focus-ring', 'on-primary', 'on-accent', 'on-success', 'on-warning', 'on-error', 'on-info'];
const MATRIX_BG: ColorRole[] = ['canvas', 'surface', 'surface-alt', 'primary', 'primary-hover', 'accent', 'success', 'warning', 'error', 'info'];

function Matrix({ spec, mode }: { spec: DesignSpec; mode: Mode }) {
  const v = (r: ColorRole) => spec.color.roles[r][mode];
  const required = new Map(REQUIREMENTS.map((r) => [`${r.fg}|${r.bg}`, r.min]));
  return (
    <div className="pv-card overflow-x-auto p-4">
      <table className="w-full min-w-[44rem] border-separate border-spacing-1 text-xs">
        <caption className="sr-only">Contrast ratios, foreground role by background role, in {mode} mode</caption>
        <thead>
          <tr>
            <th className="text-left font-normal text-text-muted">Foreground / background</th>
            {MATRIX_BG.map((b) => <th key={b} className="px-1 pb-1 text-left font-medium">{b}</th>)}
          </tr>
        </thead>
        <tbody>
          {MATRIX_FG.map((f) => (
            <tr key={f}>
              <th scope="row" className="pr-2 text-left font-medium whitespace-nowrap">{f}</th>
              {MATRIX_BG.map((b) => {
                if (f === b) return <td key={b} className="rounded-md bg-surface-alt text-center text-text-subtle">-</td>;
                const ratio = contrast(v(f), v(b));
                const min = required.get(`${f}|${b}`);
                const pass = min === undefined ? null : ratio >= min - 1e-9;
                return (
                  <td key={b} className="relative rounded-md px-1.5 py-1.5 text-center font-medium tabular-nums"
                    style={{ background: v(b), color: v(f), outline: pass === null ? undefined : `2px solid ${pass ? 'var(--color-text)' : 'var(--color-error)'}`, outlineOffset: -2 }}
                    title={`${f} on ${b}: ${ratio.toFixed(2)}:1${min ? ` (needs ${min})` : ''}`}>
                    {fix(ratio)}{pass === false && <span aria-label="fails"> !</span>}
                    {pass === false && min !== undefined && (
                      <button type="button" aria-label={`Fix ${f} on ${b}`} onClick={() => sendToHost({ type: 'action', action: 'fix', fg: f, bg: b, mode, min })}
                        className="mt-1 block w-full cursor-pointer rounded-sm bg-text px-1 text-[10px] font-medium text-canvas">Fix</button>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-text-muted">Outlined cells are the pairs this system promises. A red outline marks a pair that fails; unoutlined cells are for reference.</p>
    </div>
  );
}

function ScaleRow({ scale }: { scale: Scale }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{scale.name} <span className="font-normal text-text-muted">anchored at {scale.anchor.stop}</span></p>
      <ol className="grid grid-cols-6 gap-1.5 sm:grid-cols-11">
        {STOPS.map((s) => (
          <li key={s} className="min-w-0">
            <div className="relative flex h-14 items-end justify-center rounded-image border border-divider pb-1 text-[11px] font-medium" style={{ background: scale.stops[s], color: scale.on[s] }}>
              {s === scale.anchor.stop && <span className="absolute top-1.5 size-1.5 rounded-full" style={{ background: scale.on[s] }} aria-label="anchor" />}
              {s}
            </div>
            <p className="mt-1 truncate text-center font-mono text-[10px] text-text-muted">{toHex(scale.stops[s]).slice(1)}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

const CVD_LABEL = { protan: 'Protanopia', deutan: 'Deuteranopia', tritan: 'Tritanopia' } as const;

function CvdRow({ r, items }: { r: CvdTypeResult; items: { label: string; value: string }[] }) {
  return (
    <div className="grid items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[9rem_1fr_auto]">
      <p className="text-sm font-medium">{CVD_LABEL[r.type]}</p>
      <ul className="flex gap-1" aria-label={`${CVD_LABEL[r.type]} simulation`}>
        {r.simulated.map((s, i) => <li key={i} className="h-8 min-w-0 flex-1 rounded-md border border-divider" style={{ background: s.value }} title={items[i].label} />)}
      </ul>
      <p className={`inline-flex items-center gap-1.5 text-xs font-medium tabular-nums ${r.pass ? '' : 'status-error'}`}>
        {r.pass ? <Check className="size-3.5" aria-hidden {...ICON} /> : <AlertTriangle className="size-3.5" aria-hidden {...ICON} />}
        min {r.min.toFixed(2)} {r.pass ? 'clear' : `below 0.10`}
      </p>
      {!r.pass && <p className="text-xs text-text-muted sm:col-span-3">{r.failing.map((f) => `${f.a} / ${f.b} ${f.distance.toFixed(2)}`).join(', ')}</p>}
    </div>
  );
}

function Cvd({ spec, mode }: { spec: DesignSpec; mode: Mode }) {
  const report = cvdReport(spec, mode);
  const r = spec.color.roles;
  const groups = [
    { name: 'chart', title: 'Chart palette', items: spec.color.chart.map((value, i) => ({ label: `chart ${i + 1}`, value })) },
    { name: 'status', title: 'Success, warning, error', items: (['success', 'warning', 'error'] as const).map((k) => ({ label: k, value: r[k][mode] })) },
  ] as const;
  return (
    <div className="space-y-4">
      <p className={`inline-flex items-center gap-2 text-sm font-medium ${report.pass ? '' : 'status-error'}`}>
        {report.pass ? <Check className="size-4" aria-hidden {...ICON} /> : <AlertTriangle className="size-4" aria-hidden {...ICON} />}
        {report.pass ? 'Every pair stays distinguishable under all three simulations.' : 'Some pairs become hard to tell apart.'}
        <span className="font-normal text-text-muted"> Chart palette: {spec.color.chartPreset === 'okabe-ito' ? 'Okabe-Ito' : 'matches the brand'}.</span>
      </p>
      {groups.map((g, gi) => (
        <div key={g.name} className="pv-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-semibold">{g.title}</h3>
            <ul className="flex w-1/2 max-w-xs gap-1" aria-label={`${g.title}, normal vision`}>
              {g.items.map((it) => <li key={it.label} className="h-6 min-w-0 flex-1 rounded-md border border-divider" style={{ background: it.value }} title={it.label} />)}
            </ul>
          </div>
          <div className="mt-1 divide-y divide-divider">{report.groups[gi].results.map((res) => <CvdRow key={res.type} r={res} items={[...g.items]} />)}</div>
        </div>
      ))}
      {!report.pass && spec.color.chartPreset !== 'okabe-ito' && <p className="text-xs text-text-muted">Tip: the Okabe-Ito chart palette in Color settings is built to stay apart under all three.</p>}
    </div>
  );
}

function Proportions({ shares }: { shares: Share | null }) {
  if (!shares) return <div className="pv-card h-24 animate-pulse" />;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const seg = [
    { k: 'Base', v: shares.base, c: 'var(--color-surface-alt)', fg: 'var(--color-text)' },
    { k: 'Primary', v: shares.primary, c: 'var(--color-primary)', fg: 'var(--color-on-primary)' },
    { k: 'Accent', v: shares.accent, c: 'var(--color-accent)', fg: 'var(--color-on-accent)' },
    { k: 'Other', v: shares.other, c: 'var(--color-border)', fg: 'var(--color-text)' },
  ];
  const warn = shares.accent > shares.primary && shares.accent > 0.1;
  return (
    <div className="pv-card p-4">
      <div className="flex h-10 overflow-hidden rounded-button border border-divider" role="img"
        aria-label={`Area share: base ${pct(shares.base)}, primary ${pct(shares.primary)}, accent ${pct(shares.accent)}, other ${pct(shares.other)}`}>
        {seg.filter((s) => s.v > 0.004).map((s) => (
          <div key={s.k} className="flex items-center justify-center overflow-hidden text-xs font-medium" style={{ width: `${s.v * 100}%`, background: s.c, color: s.fg }}>
            {s.v > 0.05 && pct(s.v)}
          </div>
        ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {seg.map((s) => (
          <li key={s.k} className="flex items-center gap-2"><span className="size-3 rounded-sm border border-divider" style={{ background: s.c }} aria-hidden />{s.k} <span className="text-text-muted tabular-nums">{pct(s.v)}</span></li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-text-muted">
        Measured on the active screen. A balanced layout keeps base colours dominant, primary supporting and accent rare (about 60-30-10).
        {warn && ' Accent covers more area than primary here, so it may compete for attention.'}
      </p>
    </div>
  );
}

export function StyleGuide({ spec, mode, screen }: { spec: DesignSpec; mode: Mode; screen: ScreenId }) {
  const probe = useRef<HTMLDivElement>(null);
  const [shares, setShares] = useState<Share | null>(null);
  useLayoutEffect(() => {
    const el = probe.current;
    if (!el) return;
    const run = () => setShares(measureShares(el));
    const id = window.requestAnimationFrame(run);
    return () => window.cancelAnimationFrame(id);
  }, [spec, mode, screen]);

  const issues = violations(spec).filter((x) => x.mode === mode);
  const similar = similarRoles(spec).filter((x) => x.mode === mode);
  const t = spec.type;

  return (
    <div className="mx-auto max-w-6xl space-y-14 bg-canvas px-5 py-10 text-text">
      <header>
        <p className="pv-section-label">Style guide</p>
        <h1 className="mt-1 text-4xl font-semibold tracking-tight">{spec.meta.name}</h1>
        <p className="mt-2 max-w-[60ch] text-text-muted">Roles, contrast, scales, type, spacing, radius and shadow, all read from one spec. Showing {mode} mode; the dark column is always listed.</p>
        {issues.length > 0 && (
          <p className="status-error mt-3 inline-flex flex-wrap items-center gap-2 text-sm font-medium"><AlertTriangle className="size-4" aria-hidden {...ICON} />{issues.length} pair{issues.length > 1 ? 's' : ''} below the promised contrast in {mode} mode
            <button type="button" onClick={() => sendToHost({ type: 'action', action: 'fixAll' })} className="inline-flex h-7 cursor-pointer items-center rounded-button bg-text px-3 text-xs font-medium text-canvas hover:opacity-90">Fix all</button></p>
        )}
        {similar.length > 0 && (
          <p className="mt-2 text-sm text-text-muted">Nearly identical roles: {similar.map((s) => `${s.a} and ${s.b}`).join(', ')}.</p>
        )}
      </header>

      <section>
        <Heading hint="Each card shows the light and dark value and the ratio against its partner (current mode / other mode).">Color roles</Heading>
        <div className="space-y-8">
          {GROUPS.map((g) => (
            <div key={g.title}>
              <h3 className="pv-section-label mb-3">{g.title}</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {g.roles.filter((r) => ROLES.includes(r)).map((r) => <RoleCard key={r} spec={spec} role={r} mode={mode} />)}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section><Heading hint="Foreground role against every background role.">Contrast matrix</Heading><Matrix spec={spec} mode={mode} /></section>

      <section>
        <Heading hint="Your input colour stays exactly where the dot is; the other stops are even in lightness.">Scales</Heading>
        <div className="space-y-6">{spec.color.scales.map((s) => <ScaleRow key={s.id} scale={s} />)}</div>
        {spec.color.custom.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-sm font-medium">Custom colors</p>
            <ul className="flex flex-wrap gap-2">
              {spec.color.custom.map((c) => (
                <li key={c.id} className="pv-card flex items-center gap-2 py-1.5 pr-3 pl-1.5 text-xs"><span className="size-6 rounded-md" style={{ background: c.value }} aria-hidden />{c.name}<span className="font-mono text-text-muted">{toHex(c.value)}</span></li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-6">
          <p className="mb-2 text-sm font-medium">Chart palette</p>
          <ul className="flex gap-1.5">{spec.color.chart.map((c, i) => <li key={i} className="h-8 flex-1 rounded-md" style={{ background: c }} title={toHex(c)} />)}</ul>
        </div>
      </section>

      <section><Heading hint="Chart colors and success / warning / error, simulated for three kinds of colour-blindness (OKLab distance of at least 0.10).">Color-blind check</Heading><Cvd spec={spec} mode={mode} /></section>

      <section><Heading hint="Share of painted area on the screen picked in the Screens tab.">Proportion</Heading><Proportions shares={shares} /></section>

      <section>
        <Heading hint={`${t.heading.name} for headings, ${t.body.name} for text, ${t.mono.name} for code. Base ${t.baseSize}px, ratio ${t.ratio}.`}>Typography</Heading>
        <div className="pv-card divide-y divide-divider">
          {[...TYPE_LEVELS].reverse().map((id) => {
            const l = t.levels[id];
            const heading = l.weight >= 500 && l.size >= 20;
            return (
              <div key={id} className="grid items-baseline gap-1 px-4 py-3 sm:grid-cols-[7rem_1fr]">
                <p className="font-mono text-xs text-text-muted">{id} / {l.size}px / {l.weight}</p>
                <p className="truncate" style={{ fontFamily: heading ? 'var(--font-heading)' : 'var(--font-body)', fontSize: l.size, lineHeight: l.lineHeight, letterSpacing: `${l.tracking}em`, fontWeight: l.weight }}>
                  The quick brown fox jumps over the lazy dog
                </p>
              </div>
            );
          })}
          <p className="px-4 py-3 font-mono text-sm">{'const palette = generate(brand); // mono'}</p>
        </div>
      </section>

      <section className="grid gap-10 md:grid-cols-2">
        <div>
          <Heading hint={`Unit ${spec.space.base}px (Tailwind --spacing).`}>Spacing</Heading>
          <ul className="pv-card space-y-2 p-4">
            {[1, 2, 3, 4, 6, 8, 12, 16].map((n) => (
              <li key={n} className="flex items-center gap-3 text-xs"><span className="w-14 font-mono text-text-muted">{n} / {Number((n * spec.space.base).toFixed(1))}px</span><span className="h-3 rounded-sm bg-primary" style={{ width: n * spec.space.base }} /></li>
            ))}
          </ul>
        </div>
        <div>
          <Heading>Radius</Heading>
          <ul className="pv-card grid grid-cols-3 gap-3 p-4 sm:grid-cols-5">
            {Object.entries(spec.radius).map(([k, v]) => (
              <li key={k} className="text-center text-xs"><div className="mx-auto size-14 border-2 border-primary bg-surface-alt" style={{ borderRadius: Math.min(v, 28) }} /><p className="mt-2 font-medium">{k}</p><p className="text-text-muted">{v >= 999 ? 'pill' : `${v}px`}</p></li>
            ))}
          </ul>
        </div>
      </section>

      <section>
        <Heading>Shadow</Heading>
        <ul className="grid grid-cols-3 gap-4">
          {(['sm', 'md', 'lg'] as const).map((k) => (
            <li key={k} className="rounded-card bg-surface p-5 text-center text-sm" style={{ boxShadow: spec.shadow[k] }}>
              <p className="font-medium">{k}</p>
              <p className="mt-1 hidden text-xs text-text-muted sm:block">{spec.shadow[k] === 'none' ? 'none' : 'elevated'}</p>
            </li>
          ))}
        </ul>
      </section>

      <div ref={probe} aria-hidden inert style={{ position: 'absolute', left: -99999, top: 0, width: 1280, visibility: 'hidden', pointerEvents: 'none' }}>
        <ScreenView screen={screen} name={spec.meta.name} />
      </div>
    </div>
  );
}
