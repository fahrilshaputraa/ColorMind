import type { Translate } from '../../i18n/index.ts';
import type { RuleResult } from '../../spec/rules.ts';
import type { RuleSpec } from '../../spec/types.ts';

const px = (n: number) => (n >= 999 ? 'pill' : `${n}px`);

/** Human title for a rule, from its kind and parameters. */
export function ruleTitle(t: Translate, r: RuleSpec): string {
  switch (r.kind) {
    case 'min-contrast': return t('ruleMinContrast', { n: r.value ?? 4.5 });
    case 'max-chromatic': return t('ruleMaxChromatic', { n: r.value ?? 1 });
    case 'radius': {
      const rule = r.exact !== undefined ? px(r.exact) : r.min !== undefined ? `>= ${px(r.min)}` : `<= ${px(r.max ?? 0)}`;
      return t('ruleRadius', { element: r.element ?? '', rule });
    }
    case 'heading-weight': return t('ruleHeadingWeight', { n: r.value ?? 400 });
    case 'no-shadow': return r.scope ? t('ruleNoShadowScope', { scope: r.scope }) : t('ruleNoShadow');
    case 'space-base': return t('ruleSpaceBase', { n: r.value ?? 4 });
    default: return t('ruleNote');
  }
}

/** The result sentence in the active language; falls back to the English text the engine produced. */
export const ruleDetail = (t: Translate, r: RuleResult): string => (r.detailKey ? t(r.detailKey, r.detailVars) : r.detail);
