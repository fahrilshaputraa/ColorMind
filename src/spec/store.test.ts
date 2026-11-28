import { beforeEach, describe, expect, it, vi } from 'vitest';

const mem = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
});

const { useSpecStore, COALESCE_MS, HISTORY_LIMIT } = await import('./store.ts');
const { decodeShare, encodeShare } = await import('./share.ts');
const { exportCss, exportJson, exportTailwind } = await import('./exports.ts');
const { isDesignSpec } = await import('./validate.ts');

const s = () => useSpecStore.getState();

beforeEach(() => {
  vi.useRealTimers();
  useSpecStore.setState({ spec: null, past: [], future: [], lastEdit: null });
  s().startFromBrand('oklch(0.62 0.19 259)');
});

describe('spec store', () => {
  it('undoes and redoes across different kinds of edit', () => {
    const first = s().spec!;
    s().setRadius('card', 4);
    s().setFont('body', { name: 'Lora', category: 'serif' });
    s().setBrand('oklch(0.7 0.15 30)');
    expect(s().spec!.type.body.name).toBe('Lora');
    s().undo();
    s().undo();
    expect(s().spec!.radius.card).toBe(4);
    s().undo();
    expect(s().spec).toEqual(first);
    s().redo();
    expect(s().spec!.radius.card).toBe(4);
  });

  it('coalesces rapid edits with the same key', () => {
    vi.useFakeTimers();
    const before = s().past.length;
    for (let i = 0; i < 10; i++) {
      s().setRadius('card', i);
      vi.advanceTimersByTime(50);
    }
    expect(s().past.length).toBe(before + 1);
    vi.advanceTimersByTime(COALESCE_MS + 10);
    s().setRadius('card', 30);
    expect(s().past.length).toBe(before + 2);
    s().undo();
    expect(s().spec!.radius.card).toBe(9);
  });

  it('caps history', () => {
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) s().setHeadingWeight(i % 2 ? 400 : 600);
    expect(s().past.length).toBe(HISTORY_LIMIT);
  });

  it('clears redo after a new edit', () => {
    s().setRadius('card', 2);
    s().undo();
    expect(s().future.length).toBe(1);
    s().setRadius('card', 3);
    expect(s().future.length).toBe(0);
  });

  it('persists only the spec', () => {
    s().setRadius('card', 7);
    const saved = JSON.parse(mem.get('colormind-spec-v2')!);
    expect(Object.keys(saved.state)).toEqual(['spec']);
    expect(saved.state.spec.radius.card).toBe(7);
  });
});

describe('share and export', () => {
  it('round-trips the whole spec through the URL hash', () => {
    const spec = s().spec!;
    const hash = encodeShare(spec);
    expect(hash.startsWith('#s=')).toBe(true);
    expect(decodeShare(hash)).toEqual(spec);
    expect(decodeShare('#s=garbage')).toBeNull();
    expect(decodeShare('#other')).toBeNull();
    expect(isDesignSpec(JSON.parse('{"version":2}'))).toBe(false);
  });

  it('exports Tailwind v4, CSS variables and W3C tokens', () => {
    const spec = s().spec!;
    const tw = exportTailwind(spec);
    expect(tw).toContain('@theme {');
    expect(tw).toContain('--color-canvas: #');
    expect(tw).toContain('--color-brand-500');
    expect(tw).toContain('.dark {');
    expect(tw).toContain('--spacing: 4px');
    const css = exportCss(spec);
    expect(css).toContain(':root {');
    expect(css).toContain('[data-theme="dark"] {');
    const json = JSON.parse(exportJson(spec));
    expect(json.color.light.primary.$type).toBe('color');
    expect(json.color.dark.canvas.$value).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('shadcn and Figma exports', () => {
  it('shadcn has every standard variable for light and dark', async () => {
    const { exportShadcn, SHADCN_MAP } = await import('./exports.ts');
    const css = exportShadcn(s().spec!);
    const [root, dark] = [css.slice(css.indexOf(':root {'), css.indexOf('.dark {')), css.slice(css.indexOf('.dark {'), css.indexOf('@theme inline'))];
    for (const k of Object.keys(SHADCN_MAP)) {
      expect(root).toContain(`--${k}: oklch(`);
      expect(dark).toContain(`--${k}: oklch(`);
    }
    for (const i of [1, 2, 3, 4, 5]) expect(root).toContain(`--chart-${i}:`);
    expect(root).toContain('--radius:');
    expect(css).toContain('--color-background: var(--background)');
    expect(dark).not.toBe(root);
  });

  it('Figma tokens follow the Tokens Studio file layout', async () => {
    const { exportFigma } = await import('./exports.ts');
    const f = JSON.parse(exportFigma(s().spec!));
    expect(Object.keys(f)).toEqual(expect.arrayContaining(['global', 'light', 'dark', '$themes', '$metadata']));
    expect(f.$metadata.tokenSetOrder).toEqual(['global', 'light', 'dark']);
    expect(f.$themes).toHaveLength(2);
    for (const set of ['light', 'dark']) {
      for (const role of ['canvas', 'surface', 'text', 'primary', 'on-primary', 'accent', 'error', 'focus-ring']) {
        expect(f[set].color[role]).toMatchObject({ type: 'color', value: expect.stringMatching(/^#[0-9a-f]{6}$/) });
      }
    }
    expect(f.global.color.scale.brand['500'].type).toBe('color');
    expect(f.global.fontFamilies.heading.type).toBe('fontFamilies');
    expect(f.global.fontSizes['2xl'].value).toMatch(/^\d+$/);
    expect(f.global.spacing.base.type).toBe('spacing');
    expect(f.global.borderRadius.card.type).toBe('borderRadius');
    expect(f.global.boxShadow.md.type).toBe('boxShadow');
    expect(JSON.stringify(f.global.boxShadow.md.value)).toContain('blur');
  });

  it('every export format runs and is non-empty', async () => {
    const { EXPORTERS } = await import('./exports.ts');
    for (const [k, e] of Object.entries(EXPORTERS)) expect(e.run(s().spec!).length, k).toBeGreaterThan(100);
  });
});
