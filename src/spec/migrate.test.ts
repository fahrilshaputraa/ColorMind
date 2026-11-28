import { describe, expect, it } from 'vitest';
import { migrateFromStorage, migrateV1 } from './migrate.ts';
import { toHex } from './color.ts';
import { isDesignSpec } from './validate.ts';
import { violations } from './contrast.ts';

const v1 = {
  palette: { colors: [{ hex: '#3b82f6' }, { hex: '#10b981' }, { hex: '#f59e0b' }, { hex: '#ef4444' }, { hex: '#6366f1' }], harmonyMode: 'triadic' },
  typography: {
    headingFont: { name: 'Playfair Display', category: 'serif' },
    bodyFont: { name: 'Inter', category: 'sans-serif' },
    monoFont: { name: 'Fira Code', category: 'monospace' },
    typeScaleRatio: 1.333,
    baseFontSize: 18,
  },
  spacing: { baseUnit: 8, borderRadius: { lg: 12 }, boxShadow: { sm: '0 1px 2px red', md: '0 2px 4px red', lg: '0 4px 8px red' } },
};

describe('migrateV1', () => {
  it('turns the first colour into the brand scale and the rest into custom colours', () => {
    const spec = migrateV1(v1)!;
    expect(isDesignSpec(spec)).toBe(true);
    const brand = spec.color.scales.find((s) => s.id === 'brand')!;
    expect(toHex(brand.anchor.value)).toBe('#3b82f6');
    expect(spec.color.custom.map((c) => toHex(c.value))).toEqual(['#10b981', '#f59e0b', '#ef4444', '#6366f1']);
    expect(spec.color.generator.harmony).toBe('triadic');
    expect(spec.type.heading.name).toBe('Playfair Display');
    expect(spec.type.baseSize).toBe(18);
    expect(spec.type.ratio).toBe(1.333);
    expect(spec.radius.card).toBe(12);
    expect(spec.shadow.md).toBe('0 2px 4px red');
    expect(violations(spec)).toEqual([]);
  });

  it('returns null when there is nothing to migrate', () => {
    expect(migrateV1({})).toBeNull();
    expect(migrateV1({ palette: { colors: [{ hex: 'nope' }] } })).toBeNull();
  });
});

describe('migrateFromStorage', () => {
  it('reads the three legacy keys once and removes them', () => {
    const data = new Map<string, string>([
      ['colorpallet-palette', JSON.stringify({ state: v1.palette, version: 0 })],
      ['colorpallet-typography', JSON.stringify({ state: v1.typography, version: 0 })],
      ['colorpallet-spacing', JSON.stringify({ state: v1.spacing, version: 0 })],
    ]);
    const storage = { getItem: (k: string) => data.get(k) ?? null, removeItem: (k: string) => void data.delete(k) };
    const spec = migrateFromStorage(storage);
    expect(spec?.type.mono.name).toBe('Fira Code');
    expect(data.size).toBe(0);
    expect(migrateFromStorage(storage)).toBeNull();
  });

  it('survives corrupt data', () => {
    const storage = { getItem: () => '{broken', removeItem: () => {} };
    expect(migrateFromStorage(storage)).toBeNull();
  });
});
