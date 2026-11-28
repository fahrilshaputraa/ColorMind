import { AlertTriangle, Check, Wand2 } from 'lucide-react';
import { useT } from '../../i18n/index.ts';
import type { AuditGroup } from '../../preview/protocol.ts';
import { useSpecStore } from '../../spec/store.ts';
import { PillButton } from '../shared/Controls.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';
import { toast } from 'react-hot-toast';

interface Props {
  groups: AuditGroup[];
  onPick: (id: string) => void;
  className?: string;
}

/** Failures found on the active page, each with a Fix button; Fix all covers every failing pair in the spec. */
export function AuditPanel({ groups, onPick, className = '' }: Props) {
  const t = useT();
  const { fixPair, fixAll } = useSpecStore();

  const fix = (g: AuditGroup) => {
    const status = fixPair({ mode: g.mode, fg: g.fg, bg: g.bg, min: g.required });
    if (status === 'locked') toast.error(t('fixLocked', { fg: g.fg, bg: g.bg }));
    else if (status === 'far') toast.error(t('fixFar', { fg: g.fg, bg: g.bg }));
    else if (status === 'fixed') toast.success(t('fixed'));
  };
  const all = () => {
    const r = fixAll(groups.map((g) => ({ mode: g.mode, fg: g.fg, bg: g.bg, min: g.required })));
    if (!r) return;
    if (r.stuck.length) toast.error(t('fixAllStuck', { fixed: r.fixed, stuck: r.stuck.length }));
    else toast.success(t('fixAllDone', { fixed: r.fixed }));
  };

  return (
    <aside aria-label={t('auditTitle')} className={`flex min-h-0 flex-col border-line bg-paper ${className}`}>
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="m-0 font-serif text-lg leading-tight">{t('auditTitle')}</h2>
          <p className="text-xs text-muted" role="status">{groups.length ? t('auditCount', { n: groups.length }) : t('auditClean')}</p>
        </div>
        {groups.length > 0 && <PillButton variant="solid" onClick={all}><Wand2 className="size-3.5" strokeWidth={ICON_STROKE} aria-hidden />{t('fixAll')}</PillButton>}
      </div>
      <ul className="custom-scrollbar min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
        {groups.length === 0 && (
          <li className="flex items-center gap-2 rounded-field bg-fog p-3 text-sm"><Check className="size-4" strokeWidth={ICON_STROKE} aria-hidden />{t('auditNone')}</li>
        )}
        {groups.map((g) => (
          <li key={g.id} className="rounded-field border border-line p-3">
            <button type="button" onClick={() => onPick(g.id)} className="press flex w-full cursor-pointer items-start gap-3 text-left">
              <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-danger text-xs font-semibold text-paper">{g.n}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{g.fg} {t('on')} {g.bg}</span>
                <span className="block text-xs text-muted tabular-nums">
                  {g.ratio.toFixed(2)}:1, {t('needs')} {g.required}:1 - {g.kind === 'text' ? t('kindText') : g.kind === 'border' ? t('kindBorder') : t('kindRing')} - {t('elements', { n: g.count })} - {t(g.mode === 'light' ? 'light' : 'dark')}
                </span>
              </span>
            </button>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] text-danger"><AlertTriangle className="size-3" strokeWidth={ICON_STROKE} aria-hidden />{t('failsPair')}</span>
              <PillButton onClick={() => fix(g)} aria-label={t('fixPair', { fg: g.fg, bg: g.bg })}>{t('fix')}</PillButton>
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
}
