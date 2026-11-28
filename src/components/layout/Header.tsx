import { Compass, FilePlus2, FileUp, Languages, MoreHorizontal, Redo2, Share2, Star, Undo2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { APP_NAME, APP_TAGLINE, REPO_URL } from '../../config.ts';
import { useGithubStars } from '../../hooks/useGithubStars.ts';
import { LANGS, useLangStore, useT } from '../../i18n/index.ts';
import { shareUrl } from '../../spec/share.ts';
import { selectCanRedo, selectCanUndo, useSpecStore } from '../../spec/store.ts';
import { useUIStore } from '../../store/uiStore.ts';
import { IconButton, ICON_STROKE } from '../shared/IconButton.tsx';
import { Popover } from '../shared/Popover.tsx';
import { copyText } from '../../utils/clipboard.ts';

function GithubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={ICON_STROKE} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

const menuItem = 'press flex h-10 w-full cursor-pointer items-center gap-3 rounded-field px-3 text-left text-sm hover:bg-fog disabled:cursor-not-allowed disabled:opacity-40';

export function Header() {
  const t = useT();
  const spec = useSpecStore((s) => s.spec);
  const canUndo = useSpecStore(selectCanUndo);
  const canRedo = useSpecStore(selectCanRedo);
  const { undo, redo, clear } = useSpecStore();
  const stars = useGithubStars();
  const setUi = useUIStore((s) => s.set);
  const { lang, setLang } = useLangStore();

  const share = async () => {
    if (!spec) return;
    if (await copyText(shareUrl(spec))) toast.success(t('shareCopied'));
    else toast.error(t('copyFailed'));
  };
  const presets = () => setUi({ presetsOpen: true });

  const langMenu = (
    <Popover
      trigger={({ toggle, open }) => (
        <IconButton label={t('language')} icon={Languages} onClick={toggle} aria-expanded={open} aria-haspopup="menu" tooltipAlign="end" />
      )}
    >
      {(close) => LANGS.map((l) => (
        <button key={l.id} type="button" role="menuitemradio" aria-checked={lang === l.id} className={menuItem} onClick={() => { setLang(l.id); close(); }}>
          <span className={`size-2 rounded-full ${lang === l.id ? 'bg-ink' : 'bg-line'}`} aria-hidden />{l.label}
        </button>
      ))}
    </Popover>
  );

  return (
    <header className="relative z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-line bg-paper px-4 sm:px-5">
      <div className="flex min-w-0 items-baseline gap-3">
        <h1 className="m-0 font-serif text-2xl leading-none font-normal tracking-tight">{APP_NAME}</h1>
        <p className="hidden truncate text-xs text-muted lg:block">{APP_TAGLINE}</p>
      </div>

      <div className="flex items-center gap-1.5">
        <IconButton label={t('undo')} icon={Undo2} onClick={undo} disabled={!canUndo} />
        <IconButton label={t('redo')} icon={Redo2} onClick={redo} disabled={!canRedo} />
        <span className="mx-1 hidden h-4 w-px bg-line md:block" aria-hidden />

        <div className="hidden items-center gap-1.5 md:flex">
          <IconButton label={t('importDesignMd')} icon={FileUp} onClick={() => setUi({ importOpen: true })} />
          <IconButton label={t('presets')} icon={Compass} onClick={presets} />
          <IconButton label={t('newProject')} icon={FilePlus2} onClick={clear} disabled={!spec} />
          <IconButton label={t('share')} icon={Share2} onClick={share} disabled={!spec} />
          {langMenu}
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('starOnGithub')}
            className="press ml-1 inline-flex h-9 items-center gap-2 rounded-pill border border-line bg-paper px-3 text-xs font-medium hover:bg-fog"
          >
            <GithubMark className="size-4" />
            <span className="h-3.5 w-px bg-line" aria-hidden />
            <Star className="size-3.5 fill-peach text-sienna" strokeWidth={ICON_STROKE} aria-hidden />
            <span className="font-mono tabular-nums">{stars ?? t('star')}</span>
          </a>
        </div>

        <div className="md:hidden">
          <Popover
            trigger={({ toggle, open }) => <IconButton label={t('more')} icon={MoreHorizontal} onClick={toggle} aria-expanded={open} aria-haspopup="menu" tooltipAlign="end" />}
          >
            {(close) => (
              <>
                <button type="button" className={menuItem} onClick={() => { setUi({ importOpen: true }); close(); }}><FileUp className="size-4" strokeWidth={ICON_STROKE} />{t('importDesignMd')}</button>
                <button type="button" className={menuItem} onClick={() => { presets(); close(); }}><Compass className="size-4" strokeWidth={ICON_STROKE} />{t('presets')}</button>
                <button type="button" className={menuItem} disabled={!spec} onClick={() => { clear(); close(); }}><FilePlus2 className="size-4" strokeWidth={ICON_STROKE} />{t('newProject')}</button>
                <button type="button" className={menuItem} disabled={!spec} onClick={() => { void share(); close(); }}><Share2 className="size-4" strokeWidth={ICON_STROKE} />{t('share')}</button>
                <div className="my-1 h-px bg-line" />
                {LANGS.map((l) => (
                  <button key={l.id} type="button" role="menuitemradio" aria-checked={lang === l.id} className={menuItem} onClick={() => { setLang(l.id); close(); }}>
                    <span className={`size-2 rounded-full ${lang === l.id ? 'bg-ink' : 'bg-line'}`} aria-hidden />{l.label}
                  </button>
                ))}
                <div className="my-1 h-px bg-line" />
                <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={menuItem}><GithubMark className="size-4" />{t('starOnGithub')}<span className="ml-auto font-mono text-xs tabular-nums">{stars ?? ''}</span></a>
              </>
            )}
          </Popover>
        </div>
      </div>
    </header>
  );
}
