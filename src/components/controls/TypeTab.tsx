import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { useFonts } from '../../hooks/useFonts.ts';
import { useT } from '../../i18n/index.ts';
import { useSpecStore } from '../../spec/store.ts';
import { headingWeightOf } from '../../spec/defaults.ts';
import { TYPE_LEVELS } from '../../spec/types.ts';
import type { FontCategory } from '../../spec/types.ts';
import { Section, Segmented, SelectField, Slider } from '../shared/Controls.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';

type Slot = 'heading' | 'body' | 'mono';
const CATEGORIES: { id: FontCategory | 'all'; key: 'catAll' | 'catSans' | 'catSerif' | 'catMono' | 'catDisplay' | 'catScript' }[] = [
  { id: 'all', key: 'catAll' }, { id: 'sans-serif', key: 'catSans' }, { id: 'serif', key: 'catSerif' },
  { id: 'monospace', key: 'catMono' }, { id: 'display', key: 'catDisplay' }, { id: 'handwriting', key: 'catScript' },
];
const RATIOS = [
  { id: '1.125', label: '1.125 - Major second' }, { id: '1.2', label: '1.2 - Minor third' }, { id: '1.25', label: '1.25 - Major third' },
  { id: '1.333', label: '1.333 - Perfect fourth' }, { id: '1.5', label: '1.5 - Perfect fifth' },
];

function Fonts() {
  const t = useT();
  const { data: fonts } = useFonts();
  const spec = useSpecStore((s) => s.spec)!;
  const setFont = useSpecStore((s) => s.setFont);
  const [slot, setSlot] = useState<Slot>('heading');
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<FontCategory | 'all'>('all');

  const list = useMemo(
    () => fonts.filter((f) => (cat === 'all' || f.category === cat) && f.name.toLowerCase().includes(query.toLowerCase())),
    [fonts, cat, query],
  );
  const current = spec.type[slot].name;

  return (
    <Section title={t('fonts')} hint={t('fontsHint')}>
      <Segmented<Slot>
        label={t('fontSlot')}
        value={slot}
        onChange={setSlot}
        options={[{ id: 'heading', label: t('slotHeading') }, { id: 'body', label: t('slotBody') }, { id: 'mono', label: t('slotMono') }]}
      />
      <p className="text-xs text-muted">{t('currentFont', { name: current })}</p>
      <label className="relative block">
        <span className="sr-only">{t('searchFonts')}</span>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" strokeWidth={ICON_STROKE} aria-hidden />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchFonts')} className="h-10 w-full rounded-field border border-line bg-paper pr-3 pl-9 text-sm focus-visible:border-ink" />
      </label>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={t('fontCategory')}>
        {CATEGORIES.map((c) => (
          <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}
            className={`press h-7 cursor-pointer rounded-pill border px-3 text-xs font-medium ${cat === c.id ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-muted hover:text-ink'}`}>
            {t(c.key)}
          </button>
        ))}
      </div>
      <ul className="custom-scrollbar max-h-64 space-y-0.5 overflow-y-auto rounded-field border border-line p-1" aria-label={t('fonts')}>
        {list.map((f) => (
          <li key={f.name}>
            <button type="button" onClick={() => setFont(slot, { name: f.name, category: f.category })}
              className="press flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-[12px] px-3 text-left text-sm hover:bg-fog" aria-pressed={f.name === current}>
              <span className="truncate">{f.name}</span>
              {f.name === current ? <Check className="size-4 shrink-0" strokeWidth={ICON_STROKE} aria-hidden /> : <span className="shrink-0 text-[11px] text-faint">{f.category}</span>}
            </button>
          </li>
        ))}
        {list.length === 0 && <li className="p-4 text-center text-xs text-muted">{t('noFonts')}</li>}
      </ul>
    </Section>
  );
}

function Scale() {
  const t = useT();
  const spec = useSpecStore((s) => s.spec)!;
  const { setBaseSize, setRatio, setHeadingWeight } = useSpecStore();
  const ty = spec.type;
  return (
    <Section title={t('typeScale')} hint={t('typeScaleHint')}>
      <Slider label={t('baseSize')} value={ty.baseSize} min={14} max={20} display={`${ty.baseSize}px`} onChange={setBaseSize} />
      <SelectField label={t('ratio')} value={String(ty.ratio)} onChange={(v) => setRatio(Number(v))} options={RATIOS.some((r) => r.id === String(ty.ratio)) ? RATIOS : [...RATIOS, { id: String(ty.ratio), label: String(ty.ratio) }]} />
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted">{t('headingWeight')}</p>
        <Segmented<number> label={t('headingWeight')} value={headingWeightOf(ty.levels)} onChange={setHeadingWeight} options={[400, 500, 600, 700].map((w) => ({ id: w, label: String(w) }))} />
      </div>
      <ul className="divide-y divide-line rounded-field border border-line text-xs">
        {[...TYPE_LEVELS].reverse().map((id) => (
          <li key={id} className="flex items-baseline justify-between gap-3 px-3 py-1.5">
            <span className="w-10 font-mono text-muted">{id}</span>
            <span className="min-w-0 flex-1 truncate" style={{ fontSize: Math.min(ty.levels[id].size, 28), fontWeight: ty.levels[id].weight, fontFamily: ty.levels[id].size >= 20 ? `"${ty.heading.name}", serif` : undefined }}>Aa Bb</span>
            <span className="font-mono tabular-nums text-muted">{ty.levels[id].size}px</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function TypeTab() {
  return (<><Fonts /><Scale /></>);
}
