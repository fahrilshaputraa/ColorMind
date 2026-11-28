import { converter, parse } from './culori.ts';
import { fmt, gamut, toHex } from './color.ts';
import type { ColorValue } from './types.ts';

export type ParseResult = { ok: true; value: ColorValue; hex: string } | { ok: false };

const toOklch = converter('oklch');
const TRIPLE = /^(\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)$/;
const BARE_HEX = /^(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

/**
 * Accepts #rgb, #rrggbb, #rrggbbaa, hex without '#', rgb(), hsl(), oklch(), oklab(),
 * CSS names and bare "255, 99, 71" triples. Never throws; invalid input returns { ok: false }.
 */
export function parseColor(input: string): ParseResult {
  let s = (input ?? '').trim().replace(/;$/, '').trim();
  if (!s) return { ok: false };

  const triple = TRIPLE.exec(s);
  if (triple) {
    const [r, g, b] = [triple[1], triple[2], triple[3]].map(Number);
    if (r > 255 || g > 255 || b > 255) return { ok: false };
    s = `rgb(${r}, ${g}, ${b})`;
  } else if (BARE_HEX.test(s)) {
    s = `#${s}`;
  } else if (/^[a-z]+$/i.test(s)) {
    s = s.toLowerCase();
  }

  const parsed = parse(s);
  if (!parsed) return { ok: false };
  if (parsed.alpha === 0) return { ok: false };
  if (parsed.mode === 'rgb') {
    const eps = 1e-6;
    if ([parsed.r, parsed.g, parsed.b].some((n) => !Number.isFinite(n) || n < -eps || n > 1 + eps)) return { ok: false };
  }
  const o = toOklch(parsed);
  if (!o || !Number.isFinite(o.l)) return { ok: false };
  const value = fmt(gamut({ l: o.l, c: Number.isFinite(o.c) ? o.c : 0, h: o.h ?? 0 }));
  return { ok: true, value, hex: toHex(value) };
}
