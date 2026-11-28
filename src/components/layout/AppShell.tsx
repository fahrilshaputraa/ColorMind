import { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';
import { X } from 'lucide-react';
import { useT } from '../../i18n/index.ts';
import { useRuleWarnings } from '../../hooks/useRuleWarnings.tsx';
import { useSpecStore } from '../../spec/store.ts';
import { useUIStore } from '../../store/uiStore.ts';
import { PreviewPane } from '../preview/PreviewPane.tsx';
import { IconButton } from '../shared/IconButton.tsx';
import { Overlay } from '../shared/Overlay.tsx';
import { ImportDialog } from '../import/ImportDialog.tsx';
import { PresetGallery } from '../start/PresetGallery.tsx';
import { StartScreen } from '../start/StartScreen.tsx';
import { ControlPanel, PanelBody, TabBar } from './ControlPanel.tsx';
import { TABS } from './tabs.ts';
import { Header } from './Header.tsx';
import { ShareBanner } from './ShareBanner.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';

function isTyping(el: EventTarget | null) {
  const n = el as HTMLElement | null;
  return !!n && (n.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(n.tagName));
}

function useUndoShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || isTyping(e.target)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); useSpecStore.getState().undo(); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); useSpecStore.getState().redo(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
}

/** Below 1024px the controls live in a bottom sheet opened from a tab bar. */
function MobileControls() {
  const t = useT();
  const { sheetOpen, tab, set } = useUIStore();
  return (
    <>
      <nav className="flex shrink-0 border-t border-line bg-paper lg:hidden" aria-label={t('controls')}>
        {TABS.map(({ id, key, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-expanded={sheetOpen && tab === id}
            onClick={() => set({ tab: id, sheetOpen: !(sheetOpen && tab === id) })}
            className={`press flex h-14 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${sheetOpen && tab === id ? 'text-ink' : 'text-muted'}`}
          >
            <Icon className="size-5" strokeWidth={ICON_STROKE} aria-hidden />
            {t(key)}
          </button>
        ))}
      </nav>
      <Overlay open={sheetOpen} onClose={() => set({ sheetOpen: false })} label={t('controls')} variant="bottom" className="flex h-[78dvh] w-full flex-col rounded-t-card">
        <div className="flex shrink-0 items-center border-b border-line pr-2">
          <TabBar className="flex-1" />
          <IconButton label={t('close')} icon={X} onClick={() => set({ sheetOpen: false })} />
        </div>
        <PanelBody />
      </Overlay>
    </>
  );
}

/** A .md file dropped anywhere on the page opens the import dialog with its text. */
function useDropImport() {
  useEffect(() => {
    const hasFile = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
    const over = (e: DragEvent) => { if (hasFile(e)) e.preventDefault(); };
    const drop = async (e: DragEvent) => {
      if (!hasFile(e)) return;
      e.preventDefault();
      const file = e.dataTransfer?.files[0];
      if (!file || file.size > 2_000_000) return;
      useUIStore.getState().set({ importSeed: await file.text(), importOpen: true });
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => { window.removeEventListener('dragover', over); window.removeEventListener('drop', drop); };
  }, []);
}

export function AppShell() {
  const hasSpec = useSpecStore((s) => s.spec !== null);
  useUndoShortcuts();
  useDropImport();
  useRuleWarnings();
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-paper">
      <Header />
      <ShareBanner />
      {hasSpec ? (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <div className="hidden min-h-0 lg:flex"><ControlPanel /></div>
          <PreviewPane />
          <MobileControls />
        </div>
      ) : (
        <StartScreen />
      )}
      <PresetGallery />
      <ImportDialog />
      <Toaster position="bottom-center" toastOptions={{ style: { background: 'var(--color-ink)', color: 'var(--color-paper)', borderRadius: 'var(--radius-pill)', fontSize: '13px' } }} />
    </div>
  );
}
