import { BarChart3, Check, ChevronDown, Menu, MessageSquare, Plug, Sparkles, Users } from 'lucide-react';
import { Badge, Button, LogoMark } from '../ui.tsx';
import { ICON } from '../icon.ts';

const STEPS = [
  { icon: Plug, title: 'Connect your tools', text: 'Bring in tasks from the apps your team already uses. Nothing to migrate by hand.' },
  { icon: Users, title: 'Invite your team', text: 'Share a workspace in one click. Everyone sees the same plan and the same priorities.' },
  { icon: BarChart3, title: 'Track what ships', text: 'Weekly summaries show progress, blockers and what moved since last Friday.' },
];

const PLANS = [
  { name: 'Starter', price: '$0', note: 'For trying things out', features: ['Up to 3 projects', 'Basic reports', 'Community support'], featured: false },
  { name: 'Team', price: '$12', note: 'per seat, billed yearly', features: ['Unlimited projects', 'Weekly summaries', 'Priority support', 'Custom roles'], featured: true },
  { name: 'Company', price: '$29', note: 'per seat, billed yearly', features: ['Everything in Team', 'Single sign-on', 'Audit log', 'Dedicated manager'], featured: false },
];

const FAQ = [
  { q: 'Can I change plans later?', a: 'Yes. Upgrade or downgrade any time and the difference is prorated on your next invoice.' },
  { q: 'Is there a free trial for Team?', a: 'Every new workspace gets 14 days of Team features, no card required.' },
  { q: 'Where is my data stored?', a: 'In encrypted storage in the region you pick at sign-up. You can export everything whenever you like.' },
  { q: 'Do you offer discounts for nonprofits?', a: 'We do. Write to us with your registration details and we will set it up within two days.' },
];

export function Landing({ name }: { name: string }) {
  return (
    <div className="min-h-screen bg-canvas text-text">
      <header className="sticky top-0 z-10 border-b border-border/30 bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
          <LogoMark name={name} />
          <nav className="hidden items-center gap-7 text-sm text-text-muted md:flex" aria-label="Primary">
            <a href="#how" className="hover:text-text">How it works</a>
            <a href="#pricing" className="hover:text-text">Pricing</a>
            <a href="#faq" className="hover:text-text">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <Button variant="ghost" className="hidden sm:inline-flex">Sign in</Button>
            <Button className="hidden sm:inline-flex">Get started</Button>
            <Button variant="ghost" className="px-2.5 md:hidden" aria-label="Open menu"><Menu className="size-5" {...ICON} /></Button>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-16 lg:grid-cols-[1.1fr_1fr] lg:py-24">
        <div>
          <Badge tone="accent"><Sparkles className="size-3" aria-hidden {...ICON} /> New: team workspaces</Badge>
          <h1 className="mt-5 text-4xl leading-[1.08] font-semibold tracking-tight sm:text-5xl">Plan the work.<br />Ship it on time.</h1>
          <p className="mt-6 max-w-[46ch] text-lg text-text-muted">
            {name} keeps goals, tasks and weekly progress in one calm place, so your team spends less time updating and more time building.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg">Start for free</Button>
            <Button size="lg" variant="secondary">Book a demo</Button>
          </div>
          <p className="mt-4 text-sm text-text-muted">No credit card needed. Cancel whenever you like.</p>
        </div>

        <div className="pv-card elev-lg p-5" aria-hidden>
          <div className="flex items-center justify-between">
            <p className="font-heading text-lg font-semibold">This week</p>
            <Badge tone="success">On track</Badge>
          </div>
          <div className="mt-4 space-y-3">
            {[['Launch checklist', 82], ['Onboarding revamp', 54], ['Pricing page', 31]].map(([label, pct]) => (
              <div key={label} className="rounded-image bg-surface-alt p-3">
                <div className="flex items-center justify-between text-sm"><span className="font-medium">{label}</span><span className="text-text-muted">{pct}%</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-border/40"><div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-image bg-accent p-3 text-on-accent">
            <MessageSquare className="size-4 shrink-0" {...ICON} />
            <p className="text-sm">Priya moved &quot;Pricing page&quot; to review.</p>
          </div>
        </div>
      </section>

      <section id="how" className="bg-surface-alt py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
          <p className="mt-3 max-w-[52ch] text-text-muted">Three steps from signing up to a plan everybody trusts.</p>
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {STEPS.map(({ icon: Icon, title, text }, i) => (
              <li key={title} className="pv-card p-6">
                <span className="inline-flex size-10 items-center justify-center rounded-button bg-accent text-on-accent"><Icon className="size-5" aria-hidden {...ICON} /></span>
                <p className="mt-5 text-sm text-text-muted">Step {i + 1}</p>
                <h3 className="mt-1 text-xl font-semibold">{title}</h3>
                <p className="mt-2 text-text-muted">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl px-5 py-16 lg:py-20">
        <h2 className="text-3xl font-semibold tracking-tight">Simple pricing</h2>
        <p className="mt-3 text-text-muted">Pay per seat. Switch plans whenever your team changes.</p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {PLANS.map((p) => (
            <div key={p.name} className={`pv-card flex flex-col p-6 ${p.featured ? 'elev-md border-2 !border-primary' : ''}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-semibold">{p.name}</h3>
                {p.featured && <Badge tone="primary">Most popular</Badge>}
              </div>
              <p className="mt-4 font-heading text-4xl font-semibold">{p.price}</p>
              <p className="text-sm text-text-muted">{p.note}</p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {p.features.map((f) => (
                  <li key={f} className="flex items-center gap-2"><Check className="size-4 shrink-0 text-primary" aria-hidden {...ICON} />{f}</li>
                ))}
              </ul>
              <Button className="mt-6" variant={p.featured ? 'primary' : 'secondary'} block>Choose {p.name}</Button>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="bg-surface-alt py-16 lg:py-20">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="text-3xl font-semibold tracking-tight">Questions, answered</h2>
          <div className="mt-8 divide-y divide-border/30 rounded-card bg-surface">
            {FAQ.map((f, i) => (
              <details key={f.q} className="group px-5 py-4" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <ChevronDown className="size-4 shrink-0 text-text-muted transition-transform group-open:rotate-180" aria-hidden {...ICON} />
                </summary>
                <p className="mt-2 text-text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 py-16">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 rounded-card bg-primary p-8 text-on-primary md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-3xl font-semibold tracking-tight">Ready when your team is.</h2>
            <p className="mt-2 opacity-90">Set up a workspace in under five minutes.</p>
          </div>
          <Button size="lg" variant="secondary">Create workspace</Button>
        </div>
      </section>

      <footer className="border-t border-border/30 bg-canvas">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-text-muted md:flex-row md:items-center md:justify-between">
          <LogoMark name={name} size="sm" />
          <nav className="flex flex-wrap gap-x-6 gap-y-2" aria-label="Footer">
            <a href="#how" className="hover:text-text">Product</a>
            <a href="#pricing" className="hover:text-text">Pricing</a>
            <a href="#faq" className="hover:text-text">Help</a>
            <a href="#how" className="hover:text-text">Privacy</a>
          </nav>
          <p>&copy; 2026 {name}. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
