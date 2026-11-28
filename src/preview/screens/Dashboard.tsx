import { ArrowDownRight, ArrowUpRight, Bell, CreditCard, Home, LineChart, Search, Settings, Users } from 'lucide-react';
import { Badge, LogoMark } from '../ui.tsx';
import { ICON } from '../icon.ts';
import type { Tone } from '../ui.tsx';

const NAV = [
  { icon: Home, label: 'Overview', active: true },
  { icon: LineChart, label: 'Reports' },
  { icon: Users, label: 'Customers' },
  { icon: CreditCard, label: 'Billing' },
  { icon: Settings, label: 'Settings' },
];

/** The arrow follows the sign of the change; the colour follows whether that direction is good. */
const STATS: { label: string; value: string; delta: string; dir: 'up' | 'down'; goodWhen: 'up' | 'down' }[] = [
  { label: 'Revenue', value: '$48,290', delta: '+12.4%', dir: 'up', goodWhen: 'up' },
  { label: 'Active users', value: '3,842', delta: '+4.1%', dir: 'up', goodWhen: 'up' },
  { label: 'Conversion', value: '3.6%', delta: '-0.4%', dir: 'down', goodWhen: 'up' },
  { label: 'Open tickets', value: '27', delta: '-9', dir: 'down', goodWhen: 'down' },
];

const ROWS: { name: string; email: string; plan: string; status: string; tone?: Tone; amount: string }[] = [
  { name: 'Amara Okafor', email: 'amara@lantern.io', plan: 'Team', status: 'Paid', tone: 'success', amount: '$1,240.00' },
  { name: 'Jonas Weber', email: 'jonas@kiln.de', plan: 'Company', status: 'Pending', tone: 'warning', amount: '$3,800.00' },
  { name: 'Sora Tanaka', email: 'sora@moss.jp', plan: 'Team', status: 'Failed', tone: 'error', amount: '$620.00' },
  { name: 'Lucia Mendes', email: 'lucia@orbit.br', plan: 'Starter', status: 'Draft', amount: '$0.00' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const SERIES = {
  highlight: [22, 26, 25, 31, 36, 34, 42, 47, 45, 55, 61, 68],
  others: [
    [18, 20, 22, 21, 24, 27, 26, 30, 31, 33, 35, 36],
    [30, 28, 29, 27, 26, 28, 27, 25, 26, 24, 25, 23],
    [12, 14, 13, 16, 15, 18, 17, 19, 21, 20, 22, 24],
  ],
};

function Chart() {
  const W = 640;
  const H = 240;
  const pad = { l: 36, r: 16, t: 12, b: 28 };
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (MONTHS.length - 1);
  const y = (v: number) => pad.t + (1 - v / 80) * (H - pad.t - pad.b);
  const path = (d: number[]) => d.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Monthly revenue by segment; the highlighted line is Team plans, rising through the year">
      {[0, 20, 40, 60, 80].map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeOpacity="0.3" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--color-text-muted)">{t}</text>
        </g>
      ))}
      {MONTHS.map((m, i) => (
        i % 2 === 0 && <text key={m} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-text-muted)">{m}</text>
      ))}
      {SERIES.others.map((d, i) => (
        <path key={i} d={path(d)} fill="none" stroke="var(--color-text-subtle)" strokeOpacity={0.75 - i * 0.18} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      ))}
      <path d={path(SERIES.highlight)} fill="none" stroke="var(--color-primary)" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(11)} cy={y(68)} r="5" fill="var(--color-primary)" stroke="var(--color-surface)" strokeWidth="2" />
      <text x={x(11) - 10} y={y(68) - 12} textAnchor="end" fontSize="12" fontWeight="600" fill="var(--color-text)">Team $68k</text>
    </svg>
  );
}

export function Dashboard({ name }: { name: string }) {
  return (
    <div className="flex min-h-screen bg-canvas text-text">
      <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r border-border/30 bg-surface p-4 md:flex">
        <div className="px-2 pt-2"><LogoMark name={name} /></div>
        <nav className="flex flex-col gap-1" aria-label="Sections">
          {NAV.map(({ icon: Icon, label, active }) => (
            <a key={label} href="#top" aria-current={active ? 'page' : undefined}
              className={`flex h-10 items-center gap-3 rounded-button px-3 text-sm font-medium ${active ? 'bg-primary text-on-primary' : 'text-text-muted hover:bg-surface-alt hover:text-text'}`}>
              <Icon className="size-4" aria-hidden {...ICON} />{label}
            </a>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between gap-3 border-b border-border/30 bg-surface px-4 sm:px-6">
          <div className="md:hidden"><LogoMark name={name} size="sm" /></div>
          <label className="relative hidden max-w-xs flex-1 sm:block">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-muted" aria-hidden {...ICON} />
            <input className="pv-input pl-9" placeholder="Search customers" />
          </label>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="Notifications" className="relative flex size-10 cursor-pointer items-center justify-center rounded-button text-text-muted hover:bg-surface-alt">
              <Bell className="size-5" {...ICON} />
              <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-accent" />
            </button>
            <span className="inline-flex size-9 items-center justify-center rounded-full bg-accent text-sm font-semibold text-on-accent" aria-hidden>AO</span>
          </div>
        </header>

        <main className="space-y-6 p-4 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div><h1 className="text-2xl font-semibold tracking-tight">Overview</h1><p className="text-sm text-text-muted">Last 12 months across all plans</p></div>
            <Badge>Updated 2 min ago</Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="pv-card p-4">
                <p className="text-sm text-text-muted">{s.label}</p>
                <p className="mt-1 font-heading text-2xl font-semibold tabular-nums">{s.value}</p>
                <p className={`mt-1 inline-flex items-center gap-1 text-sm font-medium ${s.dir === s.goodWhen ? 'status-success' : 'status-error'}`}>
                  {s.dir === 'up' ? <ArrowUpRight className="size-4" aria-hidden {...ICON} /> : <ArrowDownRight className="size-4" aria-hidden {...ICON} />}
                  {s.delta}
                </p>
              </div>
            ))}
          </div>

          <section className="pv-card p-5" aria-labelledby="pv-rev">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="pv-rev" className="text-lg font-semibold">Revenue by plan</h2>
              <ul className="flex flex-wrap gap-4 text-sm text-text-muted">
                <li className="flex items-center gap-2"><span className="h-1 w-5 rounded-full bg-primary" aria-hidden />Team</li>
                <li className="flex items-center gap-2"><span className="h-1 w-5 rounded-full bg-text-subtle" aria-hidden />Other plans</li>
              </ul>
            </div>
            <div className="mt-4 overflow-x-auto"><div className="min-w-[30rem]"><Chart /></div></div>
          </section>

          <section className="pv-card overflow-hidden" aria-labelledby="pv-inv">
            <h2 id="pv-inv" className="px-5 pt-5 pb-3 text-lg font-semibold">Recent invoices</h2>
            <div className="overflow-x-auto">
              <table className="pv-table min-w-[34rem]">
                <thead><tr><th scope="col">Customer</th><th scope="col">Plan</th><th scope="col">Status</th><th scope="col" className="text-right">Amount</th></tr></thead>
                <tbody>
                  {ROWS.map((r) => (
                    <tr key={r.email}>
                      <td><p className="font-medium">{r.name}</p><p className="text-xs text-text-muted">{r.email}</p></td>
                      <td className="text-text-muted">{r.plan}</td>
                      <td><Badge tone={r.tone}>{r.status}</Badge></td>
                      <td className="text-right tabular-nums">{r.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
