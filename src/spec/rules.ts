import { contrast, distance, lch } from './color.ts';
import { REQUIREMENTS } from './contrast.ts';
import type { Key } from '../i18n/en.ts';
import type { DesignSpec, Mode, RuleSpec } from './types.ts';

export type RuleStatus = 'pass' | 'fail' | 'na' | 'note';
export interface RuleResult {
  rule: RuleSpec;
  status: RuleStatus;
  /** What the spec currently does, in plain English. */
  detail: string;
  /** Dictionary key and values behind `detail`, so the UI can show it in the active language. */
  detailKey?: DetailKey;
  detailVars?: Record<string, string | number>;
}

export type DetailKey = Extract<Key, `rd${string}`>;

const isPill = (n: number) => n >= 999;
const px = (n: number) => (isPill(n) ? 'pill' : `${n}px`);
const TEXT_FG = new Set(['text', 'text-muted', 'on-primary', 'on-accent', 'on-success', 'on-warning', 'on-error', 'on-info']);

/** Colours that count as "chromatic": brand-facing roles and custom colours, not status or neutrals. */
export function chromaticColors(spec: DesignSpec): { name: string; value: string }[] {
  const r = spec.color.roles;
  const pool = [
    ...(['primary', 'accent', 'on-primary', 'on-accent'] as const).map((k) => ({ name: k, value: r[k].light })),
    ...spec.color.custom.map((c) => ({ name: c.name, value: c.value })),
  ].filter((c) => lch(c.value).c > 0.04);
  const out: { name: string; value: string }[] = [];
  for (const c of pool) if (out.every((o) => distance(o.value, c.value) >= 0.04)) out.push(c);
  return out;
}

function lowestTextContrast(spec: DesignSpec) {
  let worst = { ratio: Infinity, label: '' };
  for (const mode of ['light', 'dark'] as Mode[]) {
    for (const q of REQUIREMENTS) {
      if (!TEXT_FG.has(q.fg)) continue;
      const ratio = contrast(spec.color.roles[q.fg][mode], spec.color.roles[q.bg][mode]);
      if (ratio < worst.ratio) worst = { ratio, label: `${q.fg} on ${q.bg}, ${mode}` };
    }
  }
  return worst;
}

export function evaluateRule(spec: DesignSpec, rule: RuleSpec): RuleResult {
  const done = (status: RuleStatus, detail: string, detailKey?: DetailKey, detailVars?: Record<string, string | number>): RuleResult => ({ rule, status, detail, detailKey, detailVars });
  switch (rule.kind) {
    case 'min-contrast': {
      const w = lowestTextContrast(spec);
      return w.ratio >= (rule.value ?? 4.5) - 1e-9
        ? done('pass', `Lowest text contrast is ${w.ratio.toFixed(2)}:1 (${w.label}).`, 'rdMinPass', { ratio: w.ratio.toFixed(2), label: w.label })
        : done('fail', `${w.label} is ${w.ratio.toFixed(2)}:1, below ${rule.value}:1.`, 'rdMinFail', { ratio: w.ratio.toFixed(2), label: w.label, min: rule.value ?? 4.5 });
    }
    case 'max-chromatic': {
      const list = chromaticColors(spec);
      const max = rule.value ?? 1;
      const names = list.map((c) => c.name).join(', ') || 'none';
      return list.length <= max ? done('pass', `${list.length} chromatic color(s): ${names}.`, 'rdChromaPass', { n: list.length, names }) : done('fail', `${list.length} chromatic colors (${names}), allowed ${max}.`, 'rdChromaFail', { n: list.length, names, max });
    }
    case 'radius': {
      const key = rule.element as keyof DesignSpec['radius'];
      const v = spec.radius[key];
      if (v === undefined) return done('na', `No radius token for ${rule.element}.`, 'rdRadiusNone', { element: rule.element ?? '' });
      const cur = isPill(v) ? 9999 : v;
      const need = (n: number) => (isPill(n) ? 9999 : n);
      if (rule.exact !== undefined) return cur === need(rule.exact) ? done('pass', `${rule.element} radius is ${px(v)}.`, 'rdRadiusPass', { element: rule.element ?? '', v: px(v) }) : done('fail', `${rule.element} radius is ${px(v)}, expected ${px(rule.exact)}.`, 'rdRadiusExpected', { element: rule.element ?? '', v: px(v), x: px(rule.exact) });
      if (rule.min !== undefined) return cur >= need(rule.min) ? done('pass', `${rule.element} radius is ${px(v)}.`, 'rdRadiusPass', { element: rule.element ?? '', v: px(v) }) : done('fail', `${rule.element} radius is ${px(v)}, minimum ${px(rule.min)}.`, 'rdRadiusMin', { element: rule.element ?? '', v: px(v), x: px(rule.min) });
      if (rule.max !== undefined) return cur <= need(rule.max) ? done('pass', `${rule.element} radius is ${px(v)}.`, 'rdRadiusPass', { element: rule.element ?? '', v: px(v) }) : done('fail', `${rule.element} radius is ${px(v)}, maximum ${px(rule.max)}.`, 'rdRadiusMax', { element: rule.element ?? '', v: px(v), x: px(rule.max) });
      return done('na', 'No bound given.');
    }
    case 'heading-weight': {
      const ws = (['xl', '2xl', '3xl', '4xl'] as const).map((k) => spec.type.levels[k].weight);
      const bad = ws.filter((w) => w !== rule.value);
      return bad.length === 0 ? done('pass', `Headings use weight ${rule.value}.`, 'rdWeightPass', { n: rule.value ?? 400 }) : done('fail', `Headings use weight ${[...new Set(ws)].join(', ')}, expected ${rule.value}.`, 'rdWeightFail', { found: [...new Set(ws)].join(', '), n: rule.value ?? 400 });
    }
    case 'no-shadow': {
      if (rule.scope) {
        const comps = (spec.components ?? []).filter((c) => c.kind === rule.scope && !/floating|artifact|elevated|modal|popover|dropdown/i.test(c.name));
        if (comps.length === 0) return done('na', `No ${rule.scope} components to check.`, 'rdShadowNone', { scope: rule.scope });
        const bad = comps.filter((c) => c.shadow && c.shadow !== 'none');
        return bad.length === 0 ? done('pass', `${comps.length} ${rule.scope} component(s) have no shadow.`, 'rdShadowPassScope', { n: comps.length, scope: rule.scope }) : done('fail', `${bad.map((c) => c.name).join(', ')} has a shadow.`, 'rdShadowFailScope', { names: bad.map((c) => c.name).join(', ') });
      }
      const on = (['sm', 'md', 'lg'] as const).filter((k) => spec.shadow[k] !== 'none');
      return on.length === 0 ? done('pass', 'Shadows are off.', 'rdShadowOff') : done('fail', `Shadows are on (${on.join(', ')}).`, 'rdShadowOn', { on: on.join(', ') });
    }
    case 'space-base':
      return spec.space.base === rule.value ? done('pass', `Spacing unit is ${spec.space.base}px.`, 'rdSpacePass', { n: spec.space.base }) : done('fail', `Spacing unit is ${spec.space.base}px, expected ${rule.value}px.`, 'rdSpaceFail', { n: spec.space.base, x: rule.value ?? 4 });
    default:
      return done('note', '');
  }
}

export const evaluateRules = (spec: DesignSpec): RuleResult[] => (spec.rules ?? []).map((r) => evaluateRule(spec, r));
