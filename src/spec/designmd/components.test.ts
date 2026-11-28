import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toHex } from '../color.ts';
import { evaluateRule, evaluateRules } from '../rules.ts';
import { exportDesignMd } from './exportMd.ts';
import { buildImportedSpec, defaultAssignments } from './build.ts';
import { parseComponent } from './components.ts';
import { parseDesignMd } from './parse.ts';
import { rulesFromSentence } from './rules.ts';
import type { DesignSpec } from '../types.ts';

const fx = (n: string) => readFileSync(new URL(`./__fixtures__/${n}`, import.meta.url), 'utf8');
const imp = (md: string) => {
  const r = parseDesignMd(md);
  return buildImportedSpec(r, defaultAssignments(r));
};

describe('component parsing', () => {
  const spec = imp(fx('steep.md'));
  const byName = (n: string) => spec.components!.find((c) => c.name.startsWith(n))!;

  it('reads every component block of the repo DESIGN.md', () => {
    expect(spec.components!.map((c) => c.name)).toEqual([
      'Pill Button — Filled', 'Pill Button — Ghost', 'Text Link with Arrow', 'Nav Link', 'Neutral Card', 'Accent Peach Card',
      'Floating Product Artifact', 'Input / Composer', 'Stat Card with Chart', 'Avatar Bubble', 'Tag / Category Label',
    ]);
    expect(spec.components!.filter((c) => c.understood).length).toBeGreaterThanOrEqual(9);
  });

  it('turns the filled pill button into primary, white text, 9999px', () => {
    const b = byName('Pill Button — Filled');
    expect(b.kind).toBe('button');
    expect(b.variant).toBe('filled');
    expect(b.bg?.role).toBe('primary');
    expect(toHex(b.bg!.value as string)).toBe('#17191c');
    expect(b.text?.role).toBe('on-primary');
    expect(toHex(b.text!.value as string)).toBe('#ffffff');
    expect(b.radius).toBe(9999);
    expect(b.padding).toBe('0 20px');
    expect(b.fontSize).toBe(16);
    expect(b.fontWeight).toBe(400);
    expect(b.fontName).toBe('Sohne');
    expect(b.shadow).toBe('none');
  });

  it('reads the ghost button, cards and the floating artifact', () => {
    const g = byName('Pill Button — Ghost');
    expect(g.bg?.value).toBe('transparent');
    expect(g.border?.width).toBe(1);
    expect(g.text?.role).toBe('text');
    const card = byName('Neutral Card');
    expect(card.kind).toBe('card');
    expect(card.bg?.role).toBe('surface');
    expect(card.radius).toBe(24);
    expect(card.shadow).toBe('none');
    const peach = byName('Accent Peach Card');
    expect(peach.bg?.role).toBe('accent');
    expect(peach.text?.literal).toBe('#5d2a1a');
    const art = byName('Floating Product Artifact');
    expect(art.radius).toBe(20);
    expect(art.shadow).toContain('rgba(4,23,43,0.05)');
    expect(art.padding).toBe('16px 20px 12px 12px');
    expect(byName('Input / Composer').kind).toBe('input');
    expect(byName('Avatar Bubble').kind).toBe('avatar');
    expect(byName('Tag / Category Label').kind).toBe('badge');
    expect(byName('Nav Link').kind).toBe('nav');
  });

  it('marks a block it cannot read as not understood and keeps its source', () => {
    const c = parseComponent('Mystery Widget', ['', 'Behaves like a widget, sort of.']);
    expect(c.understood).toBe(false);
    expect(c.source).toContain('Behaves like a widget');
    const spec2 = imp('# X\n\n## Colors\n\n- primary: #1a5fd0\n\n## Components\n\n### Mystery Widget\n\nSomething vague.\n');
    expect(spec2.components![0].understood).toBe(false);
  });

  it('survives import -> export -> import', () => {
    const again = imp(exportDesignMd(spec));
    expect(again.components).toEqual(spec.components);
    expect(again.rules).toEqual(spec.rules);
  });
});

describe('rule extraction', () => {
  it('reads each supported rule kind from a sentence', () => {
    expect(rulesFromSentence('All text must meet WCAG AA.')[0]).toMatchObject({ kind: 'min-contrast', value: 4.5 });
    expect(rulesFromSentence('Body text needs a contrast ratio of at least 7:1')[0]).toMatchObject({ kind: 'min-contrast', value: 7 });
    expect(rulesFromSentence('Use a single warm accent')[0]).toMatchObject({ kind: 'max-chromatic', value: 1 });
    expect(rulesFromSentence("Don't use chromatic colors beyond the peach/brown pair")[0]).toMatchObject({ kind: 'max-chromatic', value: 2 });
    expect(rulesFromSentence('Set border-radius to 9999px on all buttons and 24px on all content cards')).toMatchObject([
      { kind: 'radius', element: 'button', exact: 9999 }, { kind: 'radius', element: 'card', exact: 24 },
    ]);
    expect(rulesFromSentence("Don't use border-radius below 16px on cards or below 9999px on buttons")).toMatchObject([
      { kind: 'radius', element: 'card', min: 16 }, { kind: 'radius', element: 'button', min: 9999 },
    ]);
    expect(rulesFromSentence('Headings: the serif stays at 400 across all sizes')[0]).toMatchObject({ kind: 'heading-weight', value: 400 });
    expect(rulesFromSentence('No shadows anywhere')[0]).toMatchObject({ kind: 'no-shadow' });
    expect(rulesFromSentence("Don't apply drop shadows to content cards")[0]).toMatchObject({ kind: 'no-shadow', scope: 'card' });
    expect(rulesFromSentence('Keep the 4px base unit')[0]).toMatchObject({ kind: 'space-base', value: 4 });
    expect(rulesFromSentence('Pair every filled button with a ghost button')).toEqual([]);
  });

  it('extracts rules from the repo Do and Don\'t lists, with sources and notes', () => {
    const spec = imp(fx('steep.md'));
    const kinds = new Set(spec.rules!.map((r) => r.kind));
    for (const k of ['heading-weight', 'radius', 'no-shadow', 'max-chromatic', 'space-base', 'note']) expect(kinds.has(k as never), k).toBe(true);
    expect(spec.rules!.find((r) => r.kind === 'heading-weight')!.source).toMatch(/Signifier/);
    expect(spec.rules!.filter((r) => r.kind === 'note').length).toBeGreaterThan(2);
  });
});

describe('rule evaluation', () => {
  const base = (): DesignSpec => imp(fx('steep.md'));
  const run = (spec: DesignSpec, kind: string, pick?: (r: DesignSpec['rules'] extends (infer R)[] | undefined ? R : never) => boolean) =>
    evaluateRules(spec).filter((x) => x.rule.kind === kind && (!pick || pick(x.rule)));

  it('passes the rules the Steep import satisfies', () => {
    const spec = base();
    expect(run(spec, 'heading-weight').every((r) => r.status === 'pass')).toBe(true);
    expect(run(spec, 'space-base').every((r) => r.status === 'pass')).toBe(true);
    expect(run(spec, 'max-chromatic')[0].status).toBe('pass');
    expect(run(spec, 'radius', (r) => r.element === 'card' && r.exact !== undefined)[0].status).toBe('pass');
    expect(run(spec, 'no-shadow')[0].status).toBe('pass');
  });

  it('fails a rule when an edit breaks it', () => {
    const spec = base();
    const levels = { ...spec.type.levels, '3xl': { ...spec.type.levels['3xl'], weight: 700 } };
    expect(run({ ...spec, type: { ...spec.type, levels } }, 'heading-weight')[0].status).toBe('fail');
    expect(run({ ...spec, radius: { ...spec.radius, card: 8 } }, 'radius', (r) => r.element === 'card')[0].status).toBe('fail');
    expect(run({ ...spec, radius: { ...spec.radius, button: 12 } }, 'radius', (r) => r.element === 'button')[0].status).toBe('fail');
    expect(run({ ...spec, space: { base: 8 } }, 'space-base')[0].status).toBe('fail');
    const comps = spec.components!.map((c) => (c.name === 'Neutral Card' ? { ...c, shadow: '0 4px 8px rgba(0,0,0,0.2)' } : c));
    expect(run({ ...spec, components: comps }, 'no-shadow')[0].status).toBe('fail');
    const extra = { ...spec, color: { ...spec.color, custom: [...spec.color.custom, { id: 'x', name: 'Blue', value: 'oklch(0.6 0.2 260)' }, { id: 'y', name: 'Green', value: 'oklch(0.6 0.2 150)' }] } };
    expect(run(extra, 'max-chromatic')[0].status).toBe('fail');
  });

  it('checks a minimum text contrast and global no-shadow', () => {
    const spec = base();
    const aaa = evaluateRule(spec, { id: 't', kind: 'min-contrast', value: 4.5, source: 'AA' });
    expect(['pass', 'fail']).toContain(aaa.status);
    const impossible = evaluateRule(spec, { id: 't2', kind: 'min-contrast', value: 40, source: 'x' });
    expect(impossible.status).toBe('fail');
    const flat = { ...spec, shadow: { sm: 'none', md: 'none', lg: 'none' } };
    expect(evaluateRule(flat, { id: 's', kind: 'no-shadow', source: 'x' }).status).toBe('pass');
    expect(evaluateRule(spec, { id: 's', kind: 'no-shadow', source: 'x' }).status).toBe('fail');
  });
});
