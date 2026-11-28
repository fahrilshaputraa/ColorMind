import { useMemo } from 'react';
import { AlertTriangle, Check, Minus } from 'lucide-react';
import { useT } from '../../i18n/index.ts';
import { evaluateRules } from '../../spec/rules.ts';
import type { RuleResult } from '../../spec/rules.ts';
import { useSpecStore } from '../../spec/store.ts';
import { Section } from '../shared/Controls.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';
import { ruleDetail, ruleTitle } from './ruleText.ts';

function Row({ r }: { r: RuleResult }) {
  const t = useT();
  const icon = r.status === 'pass'
    ? <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-mist"><Check className="size-3.5" strokeWidth={ICON_STROKE} aria-label={t('rulePass')} /></span>
    : r.status === 'fail'
      ? <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-danger text-paper"><AlertTriangle className="size-3.5" strokeWidth={ICON_STROKE} aria-label={t('ruleFail')} /></span>
      : <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-dashed border-line text-muted"><Minus className="size-3.5" strokeWidth={ICON_STROKE} aria-label={t('ruleNa')} /></span>;
  return (
    <li className={`rounded-field border p-3 ${r.status === 'fail' ? 'border-danger' : 'border-line'}`}>
      <div className="flex items-start gap-3">
        {icon}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{ruleTitle(t, r.rule)}</p>
          <p className={`mt-0.5 text-xs ${r.status === 'fail' ? 'text-danger' : 'text-muted'}`}>{r.status === 'na' ? t('ruleNaHint') : ruleDetail(t, r)}</p>
          <blockquote className="mt-2 border-l-2 border-line pl-3 text-xs text-muted">{r.rule.source}</blockquote>
        </div>
      </div>
    </li>
  );
}

export function RulesTab() {
  const t = useT();
  const spec = useSpecStore((s) => s.spec)!;
  const results = useMemo(() => evaluateRules(spec), [spec]);
  const checks = results.filter((r) => r.status !== 'note');
  const notes = results.filter((r) => r.status === 'note');
  const failing = checks.filter((r) => r.status === 'fail').length;

  if (results.length === 0) {
    return (
      <Section title={t('rulesTitle')} hint={t('rulesEmptyHint')}>
        <p className="rounded-field border border-dashed border-line p-4 text-sm text-muted">{t('rulesEmpty')}</p>
      </Section>
    );
  }
  return (
    <>
      <Section title={t('rulesTitle')} hint={failing ? t('rulesFailing', { n: failing, total: checks.length }) : t('rulesAllPass', { total: checks.length })}>
        <ul className="space-y-2">{[...checks].sort((a, b) => Number(b.status === 'fail') - Number(a.status === 'fail')).map((r) => <Row key={r.rule.id} r={r} />)}</ul>
      </Section>
      {notes.length > 0 && (
        <Section title={t('rulesNotes')} hint={t('rulesNotesHint')}>
          <details>
            <summary className="cursor-pointer text-xs font-medium">{t('rulesNotesCount', { n: notes.length })}</summary>
            <ul className="mt-3 space-y-2">
              {notes.map((r) => <li key={r.rule.id} className="rounded-field bg-fog p-3 text-xs text-muted">{r.rule.source}</li>)}
            </ul>
          </details>
        </Section>
      )}
    </>
  );
}
