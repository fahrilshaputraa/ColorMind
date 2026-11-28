import { clampChroma, converter, formatHex, parse } from './culori.ts';
import type { ColorValue } from './types.ts';

export interface Lch {
  l: number;
  c: number;
  h: number;
}

const toRgb = converter('rgb');
const toOklch = converter('oklch');
const toOklab = converter('oklab');

const round = (n: number, d: number) => Number(n.toFixed(d));
const wrapHue = (h: number) => ((h % 360) + 360) % 360;

export function fmt(c: Lch): ColorValue {
  return `oklch(${round(c.l, 5)} ${round(c.c, 5)} ${round(wrapHue(c.h), 3)})`;
}

const lchCache = new Map<string, Lch>();
const OKLCH_RE = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/;

export function lch(v: ColorValue): Lch {
  const hit = lchCache.get(v);
  if (hit) return hit;
  const m = OKLCH_RE.exec(v);
  let out: Lch;
  if (m) {
    out = { l: Number(m[1]), c: Number(m[2]), h: Number(m[3]) };
  } else {
    const p = parse(v);
    const o = p ? toOklch(p) : undefined;
    out = o ? { l: o.l, c: o.c || 0, h: o.h ?? 0 } : { l: 0, c: 0, h: 0 };
  }
  lchCache.set(v, out);
  return out;
}

/** Pull chroma down until the colour fits in sRGB; lightness and hue are kept. */
export function gamut(c: Lch): Lch {
  const l = Math.min(1, Math.max(0, c.l));
  const base = { mode: 'oklch' as const, l, c: Math.max(0, c.c), h: c.h };
  if (l === 0 || l === 1) return { l, c: 0, h: c.h };
  const m = clampChroma(base, 'oklch');
  return { l, c: m.c ?? 0, h: c.h };
}

export const make = (l: number, c: number, h: number): ColorValue => fmt(gamut({ l, c, h }));
export const normalize = (v: ColorValue): ColorValue => fmt(gamut(lch(v)));

const linear = (u: number) => (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const lumCache = new Map<string, number>();

export function luminance(v: ColorValue): number {
  const hit = lumCache.get(v);
  if (hit !== undefined) return hit;
  const { l, c, h } = lch(v);
  const rgb = toRgb({ mode: 'oklch', l, c, h });
  const y = 0.2126 * linear(clamp01(rgb.r)) + 0.7152 * linear(clamp01(rgb.g)) + 0.0722 * linear(clamp01(rgb.b));
  lumCache.set(v, y);
  return y;
}

export function contrast(a: ColorValue, b: ColorValue): number {
  const ya = luminance(a);
  const yb = luminance(b);
  return (Math.max(ya, yb) + 0.05) / (Math.min(ya, yb) + 0.05);
}

export function toHex(v: ColorValue): string {
  const { l, c, h } = lch(v);
  return formatHex({ mode: 'oklch', l, c, h }) ?? '#000000';
}

/** Euclidean distance in OKLab (perceptual). */
export function distance(a: ColorValue, b: ColorValue): number {
  const x = toOklab({ mode: 'oklch', ...lch(a) });
  const y = toOklab({ mode: 'oklch', ...lch(b) });
  return Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b);
}

export const WHITE: ColorValue = 'oklch(1 0 0)';

/**
 * Move lightness (keeping chroma/hue) until `min` contrast against `other` is met.
 * Returns the closest passing colour, or the best achievable one.
 */
export function fixAgainst(color: Lch, other: ColorValue, min: number): Lch {
  const test = (l: number) => fmt(gamut({ ...color, l }));
  if (contrast(fmt(gamut(color)), other) >= min) return color;
  const search = (target: number): Lch | null => {
    if (contrast(test(target), other) < min) return null;
    let lo = color.l;
    let hi = target;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (contrast(test(mid), other) >= min) hi = mid;
      else lo = mid;
    }
    return gamut({ ...color, l: hi });
  };
  const down = search(0);
  const up = search(1);
  const pick = [down, up].filter((x): x is Lch => !!x).sort((a, b) => Math.abs(a.l - color.l) - Math.abs(b.l - color.l))[0];
  if (pick) return pick;
  return contrast(test(0), other) >= contrast(test(1), other) ? gamut({ ...color, l: 0 }) : gamut({ ...color, l: 1 });
}
