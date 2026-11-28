import { describe, expect, it } from 'vitest';
import { checkRoles, similarRoles, statusGaps, modeValues, violations } from './contrast.ts';
import { generateVariants, newSpec, rebuild } from './generate.ts';
import { parseColor } from './parseColor.ts';
import { lch } from './color.ts';
import type { Harmony, Mode } from './types.ts';

const BRANDS = [
  '#3b82f6', '#ef4444', '#facc15', '#fde047', '#00e5ff', '#22d3ee', '#fff7ed', '#ffffff', '#f8fafc',
  '#0b1020', '#000000', '#111827', '#7c3aed', '#16a34a', '#ff6600', '#808080', '#d946ef', '#064e3b',
];
const HARMONIES: Harmony[] = ['analogous', 'complementary', 'split', 'triadic', 'mono'];

const brand = (hex: string) => {
  const r = parseColor(hex);
  if (!r.ok) throw new Error(hex);
  return r.value;
};

describe('role derivation', () => {
  for (const hex of BRANDS) {
    for (const harmony of HARMONIES) {
      it(`meets every PRD pair for ${hex} / ${harmony}`, () => {
        const spec = newSpec(brand(hex), 'T', harmony);
        for (const mode of ['light', 'dark'] as Mode[]) {
          const failing = checkRoles(spec, mode).filter((c) => !c.pass);
          expect(failing.map((c) => `${mode} ${c.fg}/${c.bg} ${c.ratio.toFixed(2)}<${c.min}`)).toEqual([]);
          const gaps = statusGaps(modeValues(spec.color.roles, mode)).filter((g) => !g.pass);
          expect(gaps).toEqual([]);
        }
        expect(violations(spec)).toEqual([]);
      });
    }
  }

  it('builds dark from the scales, not by inverting light', () => {
    const spec = newSpec(brand('#3b82f6'));
    const r = spec.color.roles;
    expect(lch(r.canvas.light).l).toBeGreaterThan(0.9);
    expect(lch(r.canvas.dark).l).toBeLessThan(0.25);
    expect(r.primary.dark).not.toBe(r.primary.light);
    expect(lch(r['text-muted'].dark).l).toBeGreaterThan(0.6);
  });

  it('keeps locked roles and only flags their violations', () => {
    const spec = newSpec(brand('#3b82f6'));
    const locked = {
      ...spec,
      color: {
        ...spec.color,
        roles: {
          ...spec.color.roles,
          text: { ...spec.color.roles.text, light: 'oklch(0.8 0 0)', locked: true },
          canvas: { ...spec.color.roles.canvas, light: 'oklch(0.9 0 0)', locked: true },
        },
      },
    };
    const next = rebuild(locked, { brand: brand('#ef4444') });
    expect(next.color.roles.text.light).toBe('oklch(0.8 0 0)');
    expect(violations(next).some((v) => v.mode === 'light' && v.fg === 'text')).toBe(true);
    // when only one side is locked the unlocked partner is moved instead
    const half = rebuild({ ...locked, color: { ...locked.color, roles: { ...locked.color.roles, canvas: { ...locked.color.roles.canvas, locked: false } } } }, {});
    expect(half.color.roles.text.light).toBe('oklch(0.8 0 0)');
    expect(violations(half).filter((v) => v.mode === 'light' && v.fg === 'text')).toEqual([]);
    expect(checkRoles(next, 'dark').every((c) => c.pass)).toBe(true);
  });

  it('does not make unlocked roles worse after the brand changes', () => {
    const spec = rebuild(newSpec(brand('#3b82f6')), { brand: brand('#facc15') });
    expect(violations(spec)).toEqual([]);
  });

  it('generates three different variants and keeps the brand', () => {
    const spec = newSpec(brand('#3b82f6'));
    let n = 0;
    const rng = () => ((n = (n * 9301 + 49297) % 233280) || 0.3, (n % 1000) / 1000);
    const vs = generateVariants(spec, rng);
    expect(vs).toHaveLength(3);
    expect(new Set(vs.map((v) => v.color.generator.harmony)).size).toBe(3);
    for (const v of vs) {
      expect(v.color.scales[0].anchor.value).toBe(spec.color.scales[0].anchor.value);
      expect(violations(v)).toEqual([]);
    }
  });

  it('warns about near-identical colours', () => {
    const spec = newSpec(brand('#3b82f6'), 'T', 'mono');
    const same = {
      ...spec,
      color: { ...spec.color, roles: { ...spec.color.roles, accent: { ...spec.color.roles.accent, light: spec.color.roles.primary.light } } },
    };
    expect(similarRoles(same).some((p) => p.a === 'primary' && p.b === 'accent' && p.mode === 'light')).toBe(true);
    expect(similarRoles(newSpec(brand('#3b82f6'), 'T', 'complementary'))).toEqual([]);
  });

  it.each(['#3b82f6', '#4f46e5', '#dc2626', '#7c3aed', '#2563eb', '#e11d48'])('uses a white label on %s in light mode', (hex) => {
    const spec = newSpec(brand(hex));
    expect(spec.color.roles['on-primary'].light).toBe('oklch(1 0 0)');
    expect(violations(spec)).toEqual([]);
  });

  it('maps the default blue to stop 600 with white', () => {
    const spec = newSpec(brand('#3b82f6'));
    const b = spec.color.scales[0];
    expect(spec.color.roles.primary.light).toBe(b.stops[600]);
    expect(spec.color.roles['on-primary'].light).toBe('oklch(1 0 0)');
  });

  it.each(['#facc15', '#fde047', '#22d3ee'])('keeps ink for %s', (hex) => {
    const spec = newSpec(brand(hex));
    expect(spec.color.roles['on-primary'].light).not.toBe('oklch(1 0 0)');
    expect(violations(spec)).toEqual([]);
  });

  it('lime still meets every pair (primary moves darker to keep 3:1 on canvas)', () => {
    expect(violations(newSpec(brand('#a3e635')))).toEqual([]);
  });
});
