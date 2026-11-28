import { useT } from '../../i18n/index.ts';
import { useUIStore } from '../../store/uiStore.ts';
import { ColorTab } from '../controls/ColorTab.tsx';
import { ExportTab } from '../controls/ExportTab.tsx';
import { RulesTab } from '../controls/RulesTab.tsx';
import { ShapeTab } from '../controls/ShapeTab.tsx';
import { TypeTab } from '../controls/TypeTab.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';
import { TABS } from './tabs.ts';


export function TabBar({ className = '' }: { className?: string }) {
  const t = useT();
  const { tab, set } = useUIStore();
  return (
    <div role="tablist" aria-label={t('controls')} className={`flex ${className}`}>
      {TABS.map(({ id, key, icon: Icon }) => (
        <button
          key={id}
          id={`tab-${id}`}
          role="tab"
          type="button"
          aria-selected={tab === id}
          aria-controls="panel-body"
          onClick={() => set({ tab: id })}
          className={`press flex h-12 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 border-b-2 px-0.5 text-[11px] leading-none font-medium ${tab === id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink'}`}
        >
          <Icon className="size-4" strokeWidth={ICON_STROKE} aria-hidden />
          <span className="max-w-full truncate">{t(key)}</span>
        </button>
      ))}
    </div>
  );
}

export function PanelBody() {
  const tab = useUIStore((s) => s.tab);
  return (
    <div id="panel-body" role="tabpanel" aria-labelledby={`tab-${tab}`} className="custom-scrollbar min-h-0 flex-1 overflow-y-auto" key={tab}>
      <div className="animate-fade-in">
        {tab === 'color' && <ColorTab />}
        {tab === 'type' && <TypeTab />}
        {tab === 'shape' && <ShapeTab />}
        {tab === 'rules' && <RulesTab />}
        {tab === 'export' && <ExportTab />}
      </div>
    </div>
  );
}

export function ControlPanel() {
  return (
    <aside className="flex min-h-0 w-[340px] shrink-0 flex-col border-r border-line bg-paper">
      <TabBar className="shrink-0 border-b border-line" />
      <PanelBody />
    </aside>
  );
}
