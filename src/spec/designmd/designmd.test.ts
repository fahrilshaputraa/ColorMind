import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toHex } from '../color.ts';
import { violations } from '../contrast.ts';
import { exportDesignMd } from './exportMd.ts';
import { buildImportedSpec, defaultAssignments, summarize } from './build.ts';
import { parseDesignMd } from './parse.ts';
import { fetchDesignMd, toRawUrl } from './source.ts';
import { ROLES } from '../types.ts';
import type { DesignSpec } from '../types.ts';

const fx = (n: string) => readFileSync(new URL(`./__fixtures__/${n}`, import.meta.url), 'utf8');
const importSpec = (md: string) => {
  const r = parseDesignMd(md);
  return { r, spec: buildImportedSpec(r, defaultAssignments(r)) };
};
const roleHex = (spec: DesignSpec, role: (typeof ROLES)[number], mode: 'light' | 'dark' = 'light') => toHex(spec.color.roles[role][mode]);
const byName = (r: ReturnType<typeof parseDesignMd>, n: string) => r.colors.find((c) => c.name.toLowerCase() === n.toLowerCase());

describe('repo DESIGN.md', () => {
  const { r, spec } = importSpec(fx('steep.md'));

  it('reads all nine colours and at least 90% get a high-confidence role', () => {
    expect(r.colors).toHaveLength(9);
    const high = r.colors.filter((c) => c.confidence === 'high').length;
    expect(high / r.colors.length).toBeGreaterThanOrEqual(0.9);
    expect(r.colors.filter((c) => c.confidence === 'high' && c.role).length).toBeGreaterThanOrEqual(8);
  });

  it('maps the well-known roles', () => {
    expect(byName(r, 'Ink Black')?.role).toBe('text');
    expect(byName(r, 'Paper White')?.role).toBe('canvas');
    expect(byName(r, 'Mist Gray')?.role).toBe('surface');
    expect(byName(r, 'Fog White')?.role).toBe('surface-alt');
    expect(byName(r, 'Slate Gray')?.role).toBe('text-muted');
    expect(byName(r, 'Blush Peach')?.role).toBe('accent');
    expect(byName(r, 'Sienna Brown')?.role).toBe('on-accent');
  });

  it('reads fonts with substitutes, radius, spacing and shadows', () => {
    expect(spec.type.heading).toMatchObject({ name: 'Source Serif 4', original: 'Signifier' });
    expect(spec.type.body).toMatchObject({ name: 'Inter', original: 'Sohne' });
    expect(spec.type.levels['3xl'].weight).toBe(400);
    expect(spec.radius).toMatchObject({ card: 24, button: 999, input: 16, image: 12 });
    expect(spec.space.base).toBe(4);
    expect(spec.shadow.sm).toContain('4px 24px');
  });

  it('keeps unrecognised sections in order with their position', () => {
    const titles = (spec.passthrough ?? []).map((p) => /\n## (.+)/.exec(p)?.[1] ?? (p.includes('\n') ? 'preamble' : ''));
    expect(titles.filter(Boolean)).toEqual(['preamble', 'Components', "Do's and Don'ts", 'Surfaces', 'Imagery', 'Layout', 'Similar Brands']);
    expect(spec.passthrough![1].startsWith('<!--tw:after=spacing-->')).toBe(true);
  });

  it('generates the roles it was not given and stays valid', () => {
    expect(spec.meta).toMatchObject({ name: 'Steep', source: 'designmd' });
    expect(roleHex(spec, 'canvas')).toBe('#ffffff');
    expect(spec.color.roles['primary-hover'].source).toBe('generated');
    // Colours taken from the file may fail contrast; those are flagged, never silently changed.
    const locked = (role: string) => spec.color.roles[role as (typeof ROLES)[number]].locked;
    expect(violations(spec).filter((v) => !locked(v.fg) && !locked(v.bg))).toEqual([]);
  });
});

describe('other formats', () => {
  it('reads a Stitch-style bullet list', () => {
    const { r, spec } = importSpec(fx('meridian-stitch.md'));
    expect(r.colors).toHaveLength(9);
    expect(roleHex(spec, 'primary')).toBe('#1a5fd0');
    expect(roleHex(spec, 'on-primary')).toBe('#ffffff');
    expect(roleHex(spec, 'canvas')).toBe('#f7f8fa');
    expect(roleHex(spec, 'text')).toBe('#1b1f27');
    expect(roleHex(spec, 'border')).toBe('#c4c9d4');
    expect(roleHex(spec, 'error')).toBe('#c62828');
    expect(spec.type.heading.name).toBe('Playfair Display');
    expect(spec.type.mono.name).toBe('JetBrains Mono');
    expect(spec.radius).toMatchObject({ card: 14, button: 10, input: 8 });
    expect(spec.space.base).toBe(8);
    expect(r.passthrough.length).toBeGreaterThan(0);
  });

  it('reads CSS variable blocks, shadcn triplets and the dark theme', () => {
    const { r, spec } = importSpec(fx('tokens-css.md'));
    expect(r.colors.some((c) => c.mode === 'dark')).toBe(true);
    expect(roleHex(spec, 'canvas')).toBe('#ffffff');
    expect(roleHex(spec, 'canvas', 'dark')).toBe(toHex(spec.color.roles.canvas.dark));
    expect(spec.color.roles.canvas.dark).not.toBe(spec.color.roles.canvas.light);
    expect(spec.color.roles['on-primary'].source).toBe('imported');
    expect(spec.color.roles['text-muted'].locked).toBe(true);
    expect(spec.type.body.name).toBe('DM Sans');
    expect(spec.type.heading.name).toBe('Outfit');
    expect(spec.type.mono.name).toBe('Fira Code');
    expect(spec.space.base).toBe(4);
  });

  it('pulls colours, fonts and radius out of prose, never above "guess"', () => {
    const { r, spec } = importSpec(fx('prose-only.md'));
    expect(r.colors).toHaveLength(4);
    expect(r.colors.every((c) => c.confidence !== 'high')).toBe(true);
    expect(r.colors.map((c) => c.hex)).toHaveLength(4);
    expect(spec.type.heading.name).toBe('Playfair Display');
    expect(spec.type.body.name).toBe('Inter');
    expect(spec.radius.card).toBe(12);
    expect(spec.space.base).toBe(4);
    expect(r.passthrough).toEqual([]);
  });

  it('finds nothing in unrelated text', () => {
    const r = parseDesignMd('# Meeting notes\n\nWe talked about lunch and the roadmap.');
    expect(r.colors).toEqual([]);
    expect(r.fonts).toEqual([]);
    expect(summarize(r, {}).total).toBe(0);
  });
});

describe('summary and review', () => {
  it('counts confidence and lists the roles left to the generator', () => {
    const { r } = importSpec(fx('steep.md'));
    const s = summarize(r, defaultAssignments(r));
    expect(s).toMatchObject({ total: 9, high: 9, fonts: 2 });
    expect(s.autoRoles).toContain('primary');
    expect(s.autoRoles).not.toContain('canvas');
  });

  it('lets the reviewer change a role', () => {
    const r = parseDesignMd(fx('steep.md'));
    const a = defaultAssignments(r);
    const ink = byName(r, 'Ink Black')!;
    a[ink.id] = 'primary';
    const spec = buildImportedSpec(r, a);
    expect(roleHex(spec, 'primary')).toBe('#17191c');
  });
});

describe('round trip', () => {
  const same = (a: DesignSpec, b: DesignSpec) => {
    for (const role of ROLES) {
      expect(roleHex(b, role, 'light')).toBe(roleHex(a, role, 'light'));
      expect(roleHex(b, role, 'dark')).toBe(roleHex(a, role, 'dark'));
      expect(b.color.roles[role].locked).toBe(a.color.roles[role].locked);
    }
    expect(b.type.heading).toEqual(a.type.heading);
    expect(b.type.body).toEqual(a.type.body);
    expect(b.type.mono).toEqual(a.type.mono);
    expect(b.type.levels).toEqual(a.type.levels);
    expect(b.type.baseSize).toBe(a.type.baseSize);
    expect(b.radius).toEqual(a.radius);
    expect(b.space).toEqual(a.space);
    expect(b.shadow).toEqual(a.shadow);
    expect(b.passthrough).toEqual(a.passthrough);
    expect(b.meta).toEqual(a.meta);
    expect(b.color.custom.map((c) => [c.name, toHex(c.value)])).toEqual(a.color.custom.map((c) => [c.name, toHex(c.value)]));
  };

  it.each(['steep.md', 'meridian-stitch.md', 'tokens-css.md', 'prose-only.md'])('import -> export -> import is stable for %s', (file) => {
    const a = importSpec(fx(file)).spec;
    const md = exportDesignMd(a);
    const b = importSpec(md).spec;
    same(a, b);
    // and exporting again is a fixed point
    expect(exportDesignMd(b)).toBe(md);
  });

  it('writes the canonical structure', () => {
    const md = exportDesignMd(importSpec(fx('steep.md')).spec);
    expect(md).toMatch(/^# Steep — Style Reference\n> serif analytics on warm paper\n/);
    expect(md).toContain('## Colors');
    expect(md).toContain('| Name | Value | Role |');
    expect(md).toContain('## Typography');
    expect(md).toContain('## Spacing & Layout');
    expect(md).toContain('### Border Radius');
    expect(md).toContain('## Elevation');
    expect(md.indexOf('## Components')).toBeGreaterThan(md.indexOf('### Border Radius'));
    expect(md.indexOf('## Elevation')).toBeGreaterThan(md.indexOf('## Components'));
    expect(md).not.toContain('<!--tw:');
  });
});

describe('URL import', () => {
  it('rewrites GitHub links to raw content', () => {
    expect(toRawUrl('https://github.com/acme/site/blob/main/docs/DESIGN.md')).toBe('https://raw.githubusercontent.com/acme/site/main/docs/DESIGN.md');
    expect(toRawUrl('https://github.com/acme/site/raw/refs/heads/dev/DESIGN.md')).toBe('https://raw.githubusercontent.com/acme/site/refs/heads/dev/DESIGN.md');
    expect(toRawUrl('https://gist.github.com/someone/abc123')).toBe('https://gist.githubusercontent.com/someone/abc123/raw');
    expect(toRawUrl('https://raw.githubusercontent.com/a/b/main/DESIGN.md')).toBe('https://raw.githubusercontent.com/a/b/main/DESIGN.md');
    expect(toRawUrl('https://example.com/design.md')).toBe('https://example.com/design.md');
    expect(toRawUrl('not a url')).toBeNull();
    expect(toRawUrl('ftp://example.com/x.md')).toBeNull();
  });

  it('reports the failure kind', async () => {
    const ok = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch;
    expect(await fetchDesignMd('nope')).toEqual({ ok: false, kind: 'invalid-url' });
    expect(await fetchDesignMd('https://x.dev/a.md', (async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch)).toEqual({ ok: false, kind: 'network' });
    expect(await fetchDesignMd('https://x.dev/a.md', ok('', 404))).toEqual({ ok: false, kind: 'http', status: 404 });
    expect(await fetchDesignMd('https://x.dev/a.md', ok('   '))).toEqual({ ok: false, kind: 'empty' });
    const good = await fetchDesignMd('https://github.com/a/b/blob/main/D.md', ok('# Hi'));
    expect(good).toEqual({ ok: true, text: '# Hi', url: 'https://raw.githubusercontent.com/a/b/main/D.md' });
  });
});

describe('divider role', () => {
  it('maps hairline, separator and barely-there wording to divider, and borders to border', async () => {
    const { guessRole } = await import('./roleGuess.ts');
    expect(guessRole('Hairline', '').role).toBe('divider');
    expect(guessRole('Row separator', 'Thin line between table rows').role).toBe('divider');
    expect(guessRole('Rule', 'Barely-there lines between sections').role).toBe('divider');
    expect(guessRole('Input border', 'Border of form controls').role).toBe('border');
    expect(guessRole('divider', '').role).toBe('divider');
    expect(guessRole('border', '').role).toBe('border');
  });

  it('gives Steep a divider of #f2f2f3 while border still passes 3:1', async () => {
    const { contrast } = await import('../color.ts');
    const { spec } = importSpec(fx('steep.md'));
    expect(roleHex(spec, 'divider')).toBe('#f2f2f3');
    expect(roleHex(spec, 'divider', 'dark')).not.toBe(roleHex(spec, 'divider'));
    expect(contrast(spec.color.roles.border.light, spec.color.roles.canvas.light)).toBeGreaterThanOrEqual(3);
    expect(spec.color.roles.border.locked).toBe(false);
  });

  it('is derived for generated specs and stays faint', async () => {
    const { newSpec } = await import('../generate.ts');
    const { contrast } = await import('../color.ts');
    const spec = newSpec('oklch(0.62 0.19 259)');
    const d = spec.color.roles.divider;
    expect(d.locked).toBe(false);
    expect(contrast(d.light, spec.color.roles.canvas.light)).toBeLessThan(1.3);
    expect(contrast(spec.color.roles.border.light, spec.color.roles.canvas.light)).toBeGreaterThanOrEqual(3);
  });

  it('upgrades specs saved before divider existed', async () => {
    const { newSpec } = await import('../generate.ts');
    const { upgradeSpec } = await import('../upgrade.ts');
    const { isDesignSpec } = await import('../validate.ts');
    const old = JSON.parse(JSON.stringify(newSpec('oklch(0.62 0.19 259)')));
    delete old.color.roles.divider;
    expect(isDesignSpec(old)).toBe(false);
    const fixed = upgradeSpec(old);
    expect(isDesignSpec(fixed)).toBe(true);
    expect((fixed as DesignSpec).color.roles.divider.light).toBe(old.color.scales.find((s: { id: string }) => s.id === 'neutral').stops[200]);
  });

  it('exports divider in every format', async () => {
    const { EXPORTERS } = await import('../exports.ts');
    const { spec } = importSpec(fx('steep.md'));
    for (const f of ['designmd', 'tailwind', 'css', 'json', 'figma'] as const) expect(EXPORTERS[f].run(spec), f).toMatch(/divider/);
    expect(EXPORTERS.shadcn.run(spec)).toContain('--divider:');
  });
});
