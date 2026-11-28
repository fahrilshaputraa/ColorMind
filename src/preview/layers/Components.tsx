import { Bell, Check, ChevronDown, Search, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { DesignSpec } from '../../spec/types.ts';
import { SpecComponents } from './SpecComponents.tsx';
import { Alert, Badge, Button, Field, LogoMark } from '../ui.tsx';
import { ICON } from '../icon.ts';
import type { ButtonState, ButtonVariant } from '../ui.tsx';

function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <div><h2 className="text-xl font-semibold">{title}</h2>{hint && <p className="text-sm text-text-muted">{hint}</p>}</div>
      {children}
    </section>
  );
}

const VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'ghost', 'destructive'];
const STATES: ButtonState[] = ['default', 'hover', 'focus', 'active', 'disabled', 'loading'];

export function Components({ spec }: { spec: DesignSpec }) {
  return (
    <div className="mx-auto max-w-6xl space-y-12 bg-canvas px-5 py-10 text-text">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Components</h1>
        <p className="mt-1 text-text-muted">Every state is drawn statically so nothing is hidden behind a hover.</p>
      </header>

      {spec.components && spec.components.length > 0 && (
        <>
          <SpecComponents list={spec.components} />
          <div className="border-t border-divider pt-10"><h2 className="text-xl font-semibold">Built-in components</h2><p className="text-sm text-text-muted">The generic set, drawn from your roles.</p></div>
        </>
      )}

      <Section title="Buttons" hint="Variant by state">
        <div className="pv-card overflow-x-auto p-5">
          <table className="w-full min-w-[40rem] border-separate border-spacing-y-3 text-sm">
            <thead>
              <tr>
                <th className="w-28 text-left font-normal text-text-muted" />
                {STATES.map((s) => <th key={s} className="pb-1 text-left text-xs font-medium text-text-muted capitalize">{s}</th>)}
              </tr>
            </thead>
            <tbody>
              {VARIANTS.map((v) => (
                <tr key={v}>
                  <th scope="row" className="text-left font-medium capitalize">{v}</th>
                  {STATES.map((s) => <td key={s} className="pr-3"><Button variant={v} state={s}>Button</Button></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Inputs" hint="Empty, filled, focus, error, disabled">
        <div className="pv-card grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Empty"><input className="pv-input" placeholder="Placeholder text" /></Field>
          <Field label="Filled"><input className="pv-input" defaultValue="hello@northwind.co" /></Field>
          <Field label="Focus"><input className="pv-input" data-state="focus" defaultValue="Typing here" /></Field>
          <Field label="Error" help={<span className="status-error font-medium">That address is missing an @.</span>}>
            <input className="pv-input" data-state="error" defaultValue="hello.northwind" aria-invalid />
          </Field>
          <Field label="Disabled"><input className="pv-input" data-state="disabled" disabled defaultValue="Read only" /></Field>
          <Field label="Select">
            <div className="relative">
              <select className="pv-input appearance-none pr-9" defaultValue="team">
                <option value="solo">Solo</option><option value="team">Team</option><option value="company">Company</option>
              </select>
              <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden {...ICON} />
            </div>
          </Field>
        </div>
      </Section>

      <Section title="Selection controls">
        <div className="pv-card grid gap-6 p-5 sm:grid-cols-2">
          <div className="space-y-3">
            {[['Checked', true], ['Unchecked', false]].map(([label, on]) => (
              <label key={String(label)} className="flex items-center gap-3 text-sm">
                <span className="pv-check" data-checked={on as boolean}>{on && <Check className="size-3.5" aria-hidden strokeWidth={2.5} />}</span>{label}
              </label>
            ))}
          </div>
          <div className="space-y-3">
            {[['Notifications on', true], ['Notifications off', false]].map(([label, on]) => (
              <label key={String(label)} className="flex items-center gap-3 text-sm"><span className="pv-switch" data-checked={on as boolean} role="switch" aria-checked={on as boolean} />{label}</label>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Cards, badges and alerts">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5">
            <div className="pv-card elev-md p-5">
              <h3 className="text-lg font-semibold">Quarterly summary</h3>
              <p className="mt-1 text-sm text-text-muted">Cards sit on the surface role with a hairline border and the shadow scale.</p>
              <div className="mt-4 flex gap-2"><Button size="sm">Open</Button><Button size="sm" variant="secondary">Share</Button></div>
            </div>
            <div className="pv-card flex flex-wrap gap-2 p-5">
              <Badge>Neutral</Badge><Badge tone="primary">Primary</Badge><Badge tone="accent">Accent</Badge>
              <Badge tone="success">Success</Badge><Badge tone="warning">Warning</Badge><Badge tone="error">Error</Badge><Badge tone="info">Info</Badge>
            </div>
          </div>
          <div className="space-y-3">
            <Alert tone="success" title="Changes saved">Your workspace is up to date.</Alert>
            <Alert tone="info" title="Heads up">A new version is available.</Alert>
            <Alert tone="warning" title="Almost full">You have used 90% of your storage.</Alert>
            <Alert tone="error" title="Payment failed">Check your card details and try again.</Alert>
          </div>
        </div>
      </Section>

      <Section title="Table, tabs and navigation">
        <div className="space-y-5">
          <div className="pv-tabs" role="tablist" aria-label="Sample tabs">
            {['Overview', 'Activity', 'Settings'].map((t, i) => <button key={t} type="button" role="tab" className="pv-tab" aria-selected={i === 0}>{t}</button>)}
          </div>
          <div className="pv-card overflow-x-auto">
            <table className="pv-table min-w-[30rem]">
              <thead><tr><th>Project</th><th>Owner</th><th>Status</th><th className="text-right">Budget</th></tr></thead>
              <tbody>
                <tr><td className="font-medium">Website refresh</td><td>Priya</td><td><Badge tone="success">Done</Badge></td><td className="text-right tabular-nums">$12,000</td></tr>
                <tr><td className="font-medium">Mobile onboarding</td><td>Tomas</td><td><Badge tone="warning">At risk</Badge></td><td className="text-right tabular-nums">$8,400</td></tr>
                <tr><td className="font-medium">Billing migration</td><td>Aisha</td><td><Badge>Planned</Badge></td><td className="text-right tabular-nums">$21,500</td></tr>
              </tbody>
            </table>
          </div>
          <div className="pv-card flex items-center justify-between gap-3 px-4 py-3">
            <LogoMark name="Northwind" size="sm" />
            <nav className="hidden gap-5 text-sm text-text-muted sm:flex" aria-label="Sample nav"><a href="#a" className="font-medium text-text">Home</a><a href="#b">Docs</a><a href="#c">Pricing</a></nav>
            <div className="flex items-center gap-2"><Search className="size-4 text-text-muted" aria-hidden {...ICON} /><Bell className="size-4 text-text-muted" aria-hidden {...ICON} /><Button size="sm">Sign in</Button></div>
          </div>
          <div className="elev-lg flex max-w-sm items-center gap-3 rounded-card bg-text px-4 py-3 text-canvas" role="status">
            <Check className="size-4 shrink-0" aria-hidden {...ICON} />
            <p className="flex-1 text-sm">Invoice sent to Jonas.</p>
            <button type="button" aria-label="Dismiss" className="cursor-pointer rounded-md p-1 opacity-80 hover:opacity-100"><X className="size-4" {...ICON} /></button>
          </div>
        </div>
      </Section>
    </div>
  );
}
