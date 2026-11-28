import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { ruleDetail, ruleTitle } from '../components/controls/ruleText.ts';
import { translate, useLangStore } from '../i18n/index.ts';
import { evaluateRules } from '../spec/rules.ts';
import type { RuleStatus } from '../spec/rules.ts';
import { useUIStore } from '../store/uiStore.ts';
import { useSpecStore } from '../spec/store.ts';
import type { RuleSpec } from '../spec/types.ts';

/**
 * Warns when an edit takes a passing rule to failing (one toast, however many rules break at once). Rules that already fail when a
 * file is imported are shown in the Rules panel instead of as a toast.
 */
export function useRuleWarnings() {
  useEffect(() => {
    let rules: RuleSpec[] | undefined;
    let previous = new Map<string, RuleStatus>();
    let warned = new Set<string>();
    return useSpecStore.subscribe((state) => {
      const spec = state.spec;
      if (!spec?.rules?.length) { rules = undefined; previous = new Map(); return; }
      const results = evaluateRules(spec);
      if (spec.rules !== rules) {
        // A different set of rules (new import): take a fresh baseline without warning.
        rules = spec.rules;
        previous = new Map(results.map((r) => [r.rule.id, r.status]));
        warned = new Set();
        return;
      }
      const lang = useLangStore.getState().lang;
      const base = {
        duration: 6000,
        icon: <AlertTriangle className="size-4" strokeWidth={1.75} aria-hidden />,
        ariaProps: { role: 'status' as const, 'aria-live': 'polite' as const },
      };
      const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) => translate(lang, key, vars);
      const broken: typeof results = [];
      for (const r of results) {
        const was = previous.get(r.rule.id);
        if (r.status === 'pass') warned.delete(r.rule.id);
        if (r.status === 'fail' && was === 'pass' && !warned.has(r.rule.id)) {
          warned.add(r.rule.id);
          broken.push(r);
        }
      }
      if (broken.length === 1) {
        const r = broken[0];
        toast(t('ruleBroken', { rule: ruleTitle(t, r.rule), detail: ruleDetail(t, r) }), { ...base, id: 'rule-warning' });
      } else if (broken.length > 1) {
        toast((tt) => (
          <span className="flex items-center gap-3">
            {t('rulesBroken', { n: broken.length })}
            <button
              type="button"
              onClick={() => { useUIStore.getState().set({ tab: 'rules', sheetOpen: window.matchMedia('(max-width: 1023px)').matches }); toast.dismiss(tt.id); }}
              className="press cursor-pointer rounded-pill border border-paper/40 px-3 py-1 text-xs font-medium hover:bg-paper/10"
            >
              {t('openRules')}
            </button>
          </span>
        ), { ...base, id: 'rule-warning' });
      }
      previous = new Map(results.map((r) => [r.rule.id, r.status]));
    });
  }, []);
}
