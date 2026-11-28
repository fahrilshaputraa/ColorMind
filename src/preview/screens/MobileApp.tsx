import { ArrowDownLeft, ArrowUpRight, Bell, Coffee, Home, PieChart, Plus, Send, ShoppingBag, User, Wallet } from 'lucide-react';
import {  } from '../ui.tsx';
import { ICON } from '../icon.ts';

const ACTIONS = [
  { icon: Send, label: 'Send' },
  { icon: ArrowDownLeft, label: 'Request' },
  { icon: Plus, label: 'Top up' },
  { icon: PieChart, label: 'Budget' },
];

const ACTIVITY = [
  { icon: Coffee, title: 'Corner Roasters', meta: 'Today, 8:42', amount: '-$4.80' },
  { icon: ShoppingBag, title: 'Market Basket', meta: 'Yesterday', amount: '-$63.20' },
  { icon: ArrowDownLeft, title: 'Salary', meta: 'Mon, 1 Dec', amount: '+$2,450.00', income: true },
  { icon: ArrowUpRight, title: 'Rent', meta: 'Mon, 1 Dec', amount: '-$900.00' },
];

const TABS = [{ icon: Home, label: 'Home', active: true }, { icon: Wallet, label: 'Cards' }, { icon: PieChart, label: 'Insights' }, { icon: User, label: 'Profile' }];

function Screen({ name }: { name: string }) {
  return (
    <div className="relative flex h-full min-h-screen flex-col bg-canvas text-text min-[520px]:min-h-0">
      <div className="flex-1 overflow-y-auto px-5 pt-6 pb-24">
        <div className="flex items-center justify-between">
          <div><p className="text-sm text-text-muted">Good morning</p><h1 className="text-2xl font-semibold tracking-tight">Ana</h1></div>
          <button type="button" aria-label="Notifications" className="relative flex size-11 cursor-pointer items-center justify-center rounded-full border border-border/40 bg-surface">
            <Bell className="size-5" {...ICON} />
            <span className="absolute top-2.5 right-3 size-2 rounded-full bg-accent" />
          </button>
        </div>

        <div className="elev-md mt-6 rounded-card bg-primary p-5 text-on-primary">
          <p className="text-sm opacity-90">{name} balance</p>
          <p className="mt-1 font-heading text-4xl font-semibold tabular-nums">$12,480.52</p>
          <p className="mt-4 inline-flex rounded-badge bg-on-primary/15 px-3 py-1 text-xs font-medium">+$320 this week</p>
        </div>

        <div className="mt-6 grid grid-cols-4 gap-2">
          {ACTIONS.map(({ icon: Icon, label }) => (
            <button key={label} type="button" className="flex cursor-pointer flex-col items-center gap-2 rounded-card py-2 text-xs font-medium">
              <span className="flex size-12 items-center justify-center rounded-full bg-accent text-on-accent"><Icon className="size-5" aria-hidden {...ICON} /></span>
              {label}
            </button>
          ))}
        </div>

        <h2 className="mt-6 mb-2 text-lg font-semibold">Recent activity</h2>
        <ul className="pv-card divide-y divide-border/25 overflow-hidden">
          {ACTIVITY.map(({ icon: Icon, title, meta, amount, income }) => (
            <li key={title} className="flex items-center gap-3 px-4 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-alt"><Icon className="size-4" aria-hidden {...ICON} /></span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{title}</p><p className="text-xs text-text-muted">{meta}</p></div>
              <p className={`text-sm font-medium tabular-nums ${income ? 'status-success' : ''}`}>{amount}</p>
            </li>
          ))}
        </ul>
      </div>

      <nav className="absolute inset-x-0 bottom-0 grid grid-cols-4 border-t border-border/30 bg-surface px-2 pt-2 pb-4" aria-label="Tabs">
        {TABS.map(({ icon: Icon, label, active }) => (
          <a key={label} href="#top" aria-current={active ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 rounded-button py-1 text-xs font-medium ${active ? 'text-primary' : 'text-text-muted'}`}>
            <Icon className="size-5" aria-hidden {...ICON} />{label}
          </a>
        ))}
      </nav>
    </div>
  );
}

/** Fills the frame on a phone-sized viewport; on wider frames it is shown inside a device outline. */
export function MobileApp({ name }: { name: string }) {
  return (
    <div className="min-h-screen bg-canvas min-[520px]:flex min-[520px]:items-center min-[520px]:justify-center min-[520px]:bg-surface-alt min-[520px]:p-8">
      <div className="elev-lg w-full overflow-hidden bg-canvas min-[520px]:h-[780px] min-[520px]:w-[390px] min-[520px]:rounded-[44px] min-[520px]:border-[10px] min-[520px]:border-text dark:min-[520px]:border-border">
        <Screen name={name} />
      </div>
    </div>
  );
}
