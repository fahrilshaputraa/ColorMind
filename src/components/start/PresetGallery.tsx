import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { COMMUNITY_PRESETS } from '../../constants/community.ts';
import type { CommunityPreset } from '../../constants/community.ts';
import { useT } from '../../i18n/index.ts';
import { useSpecStore } from '../../spec/store.ts';
import { useUIStore } from '../../store/uiStore.ts';
import { IconButton, ICON_STROKE } from '../shared/IconButton.tsx';
import { Overlay } from '../shared/Overlay.tsx';

export function PresetGallery() {
  const t = useT();
  const open = useUIStore((s) => s.presetsOpen);
  const setUi = useUIStore((s) => s.set);
  const startFromPreset = useSpecStore((s) => s.startFromPreset);
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');

  const tags = useMemo(() => [...new Set(COMMUNITY_PRESETS.flatMap((p) => p.tags))], []);
  const list = COMMUNITY_PRESETS.filter((p) => p.name.toLowerCase().includes(query.toLowerCase()) && (!tag || p.tags.includes(tag)));
  const close = () => setUi({ presetsOpen: false });
  const pick = (p: CommunityPreset) => { startFromPreset(p); close(); };

  return (
    <Overlay open={open} onClose={close} label={t('presets')} className="flex max-h-[85dvh] w-full max-w-3xl flex-col rounded-card">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="m-0 font-serif text-2xl leading-tight">{t('presets')}</h2>
          <p className="text-xs text-muted">{t('presetsHint')}</p>
        </div>
        <IconButton label={t('close')} icon={X} onClick={close} />
      </div>
      <div className="space-y-3 border-b border-line px-5 py-3">
        <label className="relative block">
          <span className="sr-only">{t('searchPresets')}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" strokeWidth={ICON_STROKE} aria-hidden />
          <input data-autofocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchPresets')} className="h-10 w-full rounded-field border border-line bg-paper pr-3 pl-9 text-sm focus-visible:border-ink" />
        </label>
        <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label={t('tags')}>
          {['', ...tags].map((g) => (
            <button key={g || 'all'} type="button" aria-pressed={tag === g} onClick={() => setTag(g)}
              className={`press h-7 shrink-0 cursor-pointer rounded-pill border px-3 text-xs font-medium ${tag === g ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-muted hover:text-ink'}`}>
              {g || t('catAll')}
            </button>
          ))}
        </div>
      </div>
      <ul className="custom-scrollbar grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2">
        {list.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => pick(p)} className="press group block w-full cursor-pointer rounded-field border border-line p-3 text-left hover:border-ink">
              <span className="flex h-12 overflow-hidden rounded-[12px] border border-line" aria-hidden>
                {p.colors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
              </span>
              <span className="mt-2.5 block text-sm font-medium">{p.name}</span>
              <span className="mt-0.5 block truncate text-xs text-muted">{p.headingFont} / {p.bodyFont}</span>
              <span className="mt-2 flex flex-wrap gap-1">{p.tags.map((g) => <span key={g} className="rounded-pill bg-mist px-2 py-0.5 text-[11px] text-muted">{g}</span>)}</span>
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="col-span-full p-8 text-center text-sm text-muted">{t('noPresets')}</li>}
      </ul>
    </Overlay>
  );
}
