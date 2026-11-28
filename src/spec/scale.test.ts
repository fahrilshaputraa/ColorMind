import { describe, expect, it } from 'vitest';
import { contrast, lch, toHex } from './color.ts';
import { parseColor } from './parseColor.ts';
import { generateScale } from './scale.ts';
import { STOPS } from './types.ts';
import type { Stop } from './types.ts';

const INPUTS = ['#3b82f6', '#ef4444', '#f5d90a', '#00e5ff', '#fff7ed', '#0b1020', '#7c3aed', '#16a34a', '#808080', '#fde047', '#e11d48', '#064e3b'];

function value(hex: string) {
  const r = parseColor(hex);
  if (!r.ok) throw new Error(hex);
  return r.value;
}

describe('generateScale', () => {
  it.each(INPUTS)('keeps lightness monotonic for %s', (hex) => {
    const s = generateScale({ id: 'brand', name: 'Brand', value: value(hex) });
    const ls = STOPS.map((st) => lch(s.stops[st]).l);
    for (let i = 1; i < ls.length; i++) expect(ls[i]).toBeLessThan(ls[i - 1]);
  });

  it.each(INPUTS)('keeps the anchor exactly for %s', (hex) => {
    const v = value(hex);
    const s = generateScale({ id: 'brand', name: 'Brand', value: v });
    expect(s.stops[s.anchor.stop]).toBe(s.anchor.value);
    expect(s.anchor.value).toBe(v);
    expect(toHex(s.stops[s.anchor.stop])).toBe(hex.toLowerCase().length === 4 ? hex : toHex(v));
    if (hex.length === 7) expect(toHex(s.stops[s.anchor.stop])).toBe(hex.toLowerCase());
  });

  it('does not force the anchor to 500', () => {
    expect(generateScale({ id: 'a', name: 'a', value: value('#0b1020') }).anchor.stop).toBe(950);
    expect(generateScale({ id: 'a', name: 'a', value: value('#fff7ed') }).anchor.stop).toBe(50);
  });

  it('honours a chosen stop and stays monotonic', () => {
    for (const stop of [50, 300, 500, 950] as Stop[]) {
      const s = generateScale({ id: 'a', name: 'a', value: value('#3b82f6'), stop });
      expect(s.anchor.stop).toBe(stop);
      const ls = STOPS.map((st) => lch(s.stops[st]).l);
      for (let i = 1; i < ls.length; i++) expect(ls[i]).toBeLessThanOrEqual(ls[i - 1]);
    }
  });

  it('gives every stop a readable on-colour', () => {
    for (const hex of INPUTS) {
      const s = generateScale({ id: 'a', name: 'a', value: value(hex) });
      for (const st of STOPS) expect(contrast(s.on[st], s.stops[st])).toBeGreaterThanOrEqual(4.5);
    }
  });
});
