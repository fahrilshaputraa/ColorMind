import { describe, expect, it } from 'vitest';
import { parseColor } from './parseColor.ts';

const hexOf = (s: string) => {
  const r = parseColor(s);
  return r.ok ? r.hex : null;
};

describe('parseColor', () => {
  it.each([
    ['#f00', '#ff0000'],
    ['#FF6347', '#ff6347'],
    ['ff6347', '#ff6347'],
    ['#ff634780', '#ff6347'],
    ['f63', '#ff6633'],
    ['rgb(255, 99, 71)', '#ff6347'],
    ['rgb(255 99 71)', '#ff6347'],
    ['255, 99, 71', '#ff6347'],
    ['255 99 71', '#ff6347'],
    ['hsl(9, 100%, 64%)', '#ff6347'],
    ['tomato', '#ff6347'],
    ['  Tomato  ', '#ff6347'],
    ['oklch(0.7 0.15 30)', null],
    ['oklab(0.7 0.1 0.05)', null],
  ])('accepts %s', (input, hex) => {
    const r = parseColor(input);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toMatch(/^oklch\(/);
      if (hex) expect(r.hex).toBe(hex);
    }
  });

  it.each(['', '   ', '#12', '#ggg', 'notacolor', '300, 0, 0', '255, 99', 'rgb(300, 0, 0)', '#12345', 'transparent', '1234567'])(
    'rejects %j',
    (input) => {
      expect(parseColor(input).ok).toBe(false);
    },
  );

  it('maps out-of-gamut oklch into sRGB', () => {
    expect(hexOf('oklch(0.7 0.4 150)')).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('is stable: canonical output parses back to the same value', () => {
    const a = parseColor('#3b82f6');
    expect(a.ok).toBe(true);
    if (a.ok) {
      const b = parseColor(a.value);
      expect(b.ok && b.value).toBe(a.value);
    }
  });
});
