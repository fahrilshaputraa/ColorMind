import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Check, HelpCircle, Link2, Loader2, Minus, Upload, X } from 'lucide-react';
import { useT } from '../../i18n/index.ts';
import type { Key } from '../../i18n/en.ts';
import { buildImportedSpec, defaultAssignments, summarize } from '../../spec/designmd/build.ts';
import type { Assignment } from '../../spec/designmd/build.ts';
import { parseDesignMd } from '../../spec/designmd/parse.ts';
import { fetchDesignMd } from '../../spec/designmd/source.ts';
import type { FetchErrorKind } from '../../spec/designmd/source.ts';
import { hasContent } from '../../spec/designmd/types.ts';
import type { ImportColor, ImportResult } from '../../spec/designmd/types.ts';
import { useSpecStore } from '../../spec/store.ts';
import { ROLES } from '../../spec/types.ts';
import { useCompareStore } from '../../store/compareStore.ts';
import { useUIStore } from '../../store/uiStore.ts';
import { PillButton } from '../shared/Controls.tsx';
import { IconButton, ICON_STROKE } from '../shared/IconButton.tsx';
import { Overlay } from '../shared/Overlay.tsx';

type ErrorState = { key: Key; vars?: Record<string, string | number> } | null;

const FETCH_ERRORS: Record<FetchErrorKind, Key> = {
  'invalid-url': 'errInvalidUrl',
  http: 'errHttp',
  network: 'errNetwork',
  empty: 'errEmpty',
};

function ConfidenceMark({ c }: { c: ImportColor['confidence'] }) {
  const t = useT();
  const map = {
    high: { icon: Check, label: t('confHigh'), cls: 'bg-mist text-ink' },
    guess: { icon: HelpCircle, label: t('confGuess'), cls: 'bg-peach text-sienna' },
    unknown: { icon: Minus, label: t('confUnknown'), cls: 'border border-dashed border-line text-muted' },
  }[c];
  const Icon = map.icon;
  return (
    <span className={`inline-flex h-6 items-center gap-1 rounded-pill px-2 text-[11px] font-medium ${map.cls}`}>
      <Icon className="size-3" strokeWidth={ICON_STROKE} aria-hidden />
      {map.label}
    </span>
  );
}

function Review({ result, assignments, setAssignments }: { result: ImportResult; assignments: Record<string, Assignment>; setAssignments: (a: Record<string, Assignment>) => void }) {
  const t = useT();
  const summary = useMemo(() => summarize(result, assignments), [result, assignments]);
  return (
    <div className="space-y-6 px-5 py-5">
      <div className="rounded-field bg-fog p-4" role="status">
        <p className="text-sm font-medium">{t('summaryColors', { total: summary.total, high: summary.high, guess: summary.guess, unknown: summary.unknown })}</p>
        <p className="mt-1 text-xs text-muted">{t('summaryOther', { fonts: summary.fonts, radius: summary.radius, spacing: summary.spacing ? t('yes') : t('no'), kept: summary.passthrough })}</p>
      </div>

      <section aria-labelledby="imp-colors">
        <h3 id="imp-colors" className="mb-2 font-serif text-lg">{t('colorsSection')}</h3>
        {result.colors.length === 0 ? (
          <p className="rounded-field border border-dashed border-line p-4 text-sm text-muted">{t('noColorsFound')}</p>
        ) : (
          <ul className="divide-y divide-line rounded-field border border-line">
            {result.colors.map((c) => {
              const value = assignments[c.id] ?? 'custom';
              return (
                <li key={c.id} className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 p-3 sm:grid-cols-[auto_minmax(0,1fr)_11rem_5.5rem]">
                  <span className="size-9 rounded-full border border-line" style={{ background: c.value }} aria-hidden />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="truncate font-mono text-xs text-muted">{c.raw}{c.mode === 'dark' ? ` - ${t('dark')}` : ''}</p>
                    {c.duplicate && <p className="text-[11px] text-muted">{t('duplicateNote')}</p>}
                    {c.auto && <p className="text-[11px] text-muted">{t('autoInFile')}</p>}
                    {c.brand && <p className="text-[11px] text-muted">{t('brandInFile')}</p>}
                  </div>
                  <label className="col-span-2 sm:col-span-1">
                    <span className="sr-only">{t('roleFor', { name: c.name })}</span>
                    <select
                      value={value}
                      onChange={(e) => setAssignments({ ...assignments, [c.id]: e.target.value as Assignment })}
                      className="h-9 w-full cursor-pointer rounded-field border border-line bg-paper px-2 text-xs focus-visible:border-ink"
                    >
                      <option value="custom">{t('roleCustom')}</option>
                      <option value="skip">{t('roleSkip')}</option>
                      {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </label>
                  <div className="col-span-2 sm:col-span-1 sm:justify-self-end"><ConfidenceMark c={c.confidence} /></div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {(result.fonts.length > 0 || result.baseSize || result.levels) && (
        <section aria-labelledby="imp-fonts">
          <h3 id="imp-fonts" className="mb-2 font-serif text-lg">{t('fontsSection')}</h3>
          <ul className="divide-y divide-line rounded-field border border-line text-sm">
            {result.fonts.map((f) => (
              <li key={f.slot} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="w-16 text-xs text-muted capitalize">{f.slot}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{f.font.original ? `${f.font.original} → ${f.font.name}` : f.font.name}</span>
                <ConfidenceMark c={f.confidence} />
              </li>
            ))}
            {result.baseSize && <li className="flex justify-between px-3 py-2.5"><span className="text-xs text-muted">{t('baseSize')}</span><span className="font-mono">{result.baseSize}px</span></li>}
          </ul>
        </section>
      )}

      {(result.radius.length > 0 || result.spacing) && (
        <section aria-labelledby="imp-shape">
          <h3 id="imp-shape" className="mb-2 font-serif text-lg">{t('shapeSection')}</h3>
          <ul className="divide-y divide-line rounded-field border border-line text-sm">
            {result.spacing && <li className="flex items-center justify-between gap-3 px-3 py-2.5"><span className="text-xs text-muted">{t('spaceUnit')}</span><span className="font-mono">{result.spacing.base}px</span><ConfidenceMark c={result.spacing.confidence} /></li>}
            {result.radius.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="w-24 text-xs text-muted capitalize">{r.key}</span>
                <span className="flex-1 font-mono">{r.value >= 999 ? t('pill') : `${r.value}px`}</span>
                <ConfidenceMark c={r.confidence} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="imp-auto">
        <h3 id="imp-auto" className="mb-1 font-serif text-lg">{t('autoRolesTitle')}</h3>
        <p className="mb-2 text-xs text-muted">{t('autoRolesHint')}</p>
        <ul className="flex flex-wrap gap-1.5">
          {summary.autoRoles.map((r) => (
            <li key={r} className="inline-flex items-center gap-1.5 rounded-pill border border-line px-2.5 py-1 text-xs">
              {r}<span className="rounded-pill bg-mist px-1.5 text-[10px] font-medium text-muted">{t('autoTag')}</span>
            </li>
          ))}
          {summary.autoRoles.length === 0 && <li className="text-xs text-muted">{t('autoRolesNone')}</li>}
        </ul>
      </section>
    </div>
  );
}

export function ImportDialog() {
  const t = useT();
  const open = useUIStore((s) => s.importOpen);
  const seed = useUIStore((s) => s.importSeed);
  const setUi = useUIStore((s) => s.set);
  const hasSpec = useSpecStore((s) => s.spec !== null);
  const replace = useSpecStore((s) => s.replace);
  const startCompare = useCompareStore((s) => s.start);

  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ErrorState>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [assignments, setAssignments] = useState<Record<string, Assignment>>({});
  const [over, setOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const close = () => setUi({ importOpen: false, importSeed: null });
  const reset = () => { setResult(null); setError(null); setLoading(false); };

  const analyze = (source: string) => {
    const r = parseDesignMd(source);
    if (!hasContent(r)) {
      setError({ key: 'errNothing' });
      setResult(null);
      return;
    }
    setError(null);
    setResult(r);
    setAssignments(defaultAssignments(r));
  };

  useEffect(() => {
    if (!open) return;
    if (seed) { setText(seed); analyze(seed); setUi({ importSeed: null }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seed]);

  useEffect(() => { if (!open) window.setTimeout(reset, 200); }, [open]);

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) { setError({ key: 'errFileSize' }); return; }
    try {
      const body = await file.text();
      setText(body);
      analyze(body);
    } catch {
      setError({ key: 'errFileRead' });
    }
  };

  const load = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchDesignMd(url);
    setLoading(false);
    if (!res.ok) { setError({ key: FETCH_ERRORS[res.kind], vars: { status: res.status ?? '' } }); return; }
    setText(res.text);
    analyze(res.text);
  };

  const apply = (compare: boolean) => {
    if (!result) return;
    const spec = buildImportedSpec(result, assignments);
    if (compare) startCompare();
    replace(spec);
    toast.success(t('importedToast', { name: spec.meta.name }));
    close();
  };

  return (
    <Overlay open={open} onClose={close} label={t('importDesignMd')} className="flex max-h-[90dvh] w-full max-w-3xl flex-col rounded-card">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <h2 className="m-0 font-serif text-2xl leading-tight">{result ? t('reviewTitle') : t('importDesignMd')}</h2>
          <p className="text-xs text-muted">{result ? t('reviewIntro') : t('importHint')}</p>
        </div>
        <IconButton label={t('close')} icon={X} onClick={close} />
      </div>

      <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto">
        {result ? (
          <Review result={result} assignments={assignments} setAssignments={setAssignments} />
        ) : (
          <div className="space-y-5 px-5 py-5">
            <div
              onDragOver={(e) => { e.preventDefault(); setOver(true); }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); e.stopPropagation(); setOver(false); void readFile(e.dataTransfer.files[0]); }}
              className={`flex flex-col items-center gap-2 rounded-card border-2 border-dashed p-6 text-center transition-colors duration-150 ${over ? 'border-ink bg-fog' : 'border-line'}`}
            >
              <Upload className="size-6 text-muted" strokeWidth={ICON_STROKE} aria-hidden />
              <p className="text-sm font-medium">{t('dropFile')}</p>
              <PillButton onClick={() => fileInput.current?.click()} data-autofocus>{t('chooseFile')}</PillButton>
              <input ref={fileInput} type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" className="sr-only" tabIndex={-1} aria-label={t('chooseFile')} onChange={(e) => { void readFile(e.target.files?.[0]); e.target.value = ''; }} />
            </div>

            <div>
              <label htmlFor="imp-paste" className="mb-1.5 block text-xs font-medium text-muted">{t('pasteLabel')}</label>
              <textarea
                id="imp-paste"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={7}
                spellCheck={false}
                placeholder={t('pastePlaceholder')}
                className="custom-scrollbar w-full resize-y rounded-field border border-line bg-paper p-3 font-mono text-xs focus-visible:border-ink"
              />
              <div className="mt-2 flex justify-end"><PillButton variant="solid" disabled={!text.trim()} onClick={() => analyze(text)}>{t('reviewImport')}</PillButton></div>
            </div>

            <div>
              <label htmlFor="imp-url" className="mb-1.5 block text-xs font-medium text-muted">{t('fromUrl')}</label>
              <div className="flex gap-2">
                <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-field border border-line bg-paper px-3 focus-within:border-ink">
                  <Link2 className="size-4 shrink-0 text-faint" strokeWidth={ICON_STROKE} aria-hidden />
                  <input id="imp-url" type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && url.trim() && void load()} placeholder="https://github.com/owner/repo/blob/main/DESIGN.md" className="min-w-0 flex-1 bg-transparent text-sm outline-none" />
                </div>
                <PillButton className="h-10" disabled={!url.trim() || loading} onClick={() => void load()}>
                  {loading ? <Loader2 className="size-3.5 motion-safe:animate-spin" strokeWidth={ICON_STROKE} aria-hidden /> : null}
                  {loading ? t('loading') : t('load')}
                </PillButton>
              </div>
              <p className="mt-1.5 text-xs text-muted">{t('urlHint')}</p>
            </div>
          </div>
        )}

        {error && <p role="alert" className="mx-5 mb-5 rounded-field bg-peach px-4 py-3 text-sm text-sienna">{t(error.key, error.vars)}</p>}
      </div>

      {result && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3">
          <PillButton onClick={reset}>{t('back')}</PillButton>
          <div className="flex flex-wrap justify-end gap-2">
            <PillButton onClick={close}>{t('cancel')}</PillButton>
            {hasSpec && <PillButton onClick={() => apply(true)}>{t('applyCompare')}</PillButton>}
            <PillButton variant="solid" onClick={() => apply(false)}>{t('applyImport')}</PillButton>
          </div>
        </div>
      )}
    </Overlay>
  );
}
