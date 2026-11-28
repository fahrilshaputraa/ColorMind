import { contrast, fmt, gamut, lch, normalize, WHITE } from './color.ts';
import type { ColorValue, Scale, Stop } from './types.ts';
import { STOPS } from './types.ts';

export const DEFAULT_L: Record<Stop, number> = {
  50: 0.97, 100: 0.94, 200: 0.89, 300: 0.82, 400: 0.72, 500: 0.63,
  600: 0.54, 700: 0.46, 800: 0.38, 900: 0.3, 950: 0.22,
};

/** Neutrals follow Tailwind-like lightness so dark surfaces are not too light. */
export const NEUTRAL_L: Record<Stop, number> = {
  50: 0.985, 100: 0.967, 200: 0.92, 300: 0.871, 400: 0.705, 500: 0.552,
  600: 0.442, 700: 0.37, 800: 0.274, 900: 0.21, 950: 0.141,
};

/** Darkest readable foreground; dark enough that white-or-ink is always >= 4.5:1. */
export const INK_L = 0.1;

const bell = (i: number) => Math.exp(-(((i - 5.5) / 3.6) ** 2));

/** Hue-shift weight: yellows and oranges drift toward warmer hues when darkened. */
function warmWeight(h: number): number {
  if (h >= 55 && h <= 115) return 1;
  if (h > 30 && h < 55) return (h - 30) / 25;
  if (h > 115 && h < 140) return (140 - h) / 25;
  return 0;
}

export const inkFor = (hue: number): ColorValue => fmt(gamut({ l: INK_L, c: 0.01, h: hue }));

export function bestOn(bg: ColorValue, ink: ColorValue): ColorValue {
  return contrast(WHITE, bg) >= contrast(ink, bg) ? WHITE : ink;
}

export function nearestStop(l: number, targets: Record<Stop, number> = DEFAULT_L): Stop {
  let best: Stop = 500;
  let bestD = Infinity;
  for (const s of STOPS) {
    const d = Math.abs(targets[s] - l);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

export interface ScaleOptions {
  id: string;
  name: string;
  value: ColorValue;
  stop?: Stop | null;
  targets?: Record<Stop, number>;
  /** Neutrals keep one chroma across the whole scale instead of a bell curve. */
  flatChroma?: boolean;
  /** Skip the warm hue drift (neutrals, status). */
  noHueShift?: boolean;
}

export function generateScale(opts: ScaleOptions): Scale {
  const T = opts.targets ?? DEFAULT_L;
  const value = normalize(opts.value);
  const a = lch(value);
  const aStop = opts.stop ?? nearestStop(a.l, T);
  const ia = STOPS.indexOf(aStop);

  const lightEnd = Math.min(1, Math.max(T[50], a.l + 0.015));
  const darkEnd = Math.max(0, Math.min(T[950], a.l - 0.015));
  const peak = opts.flatChroma ? a.c : Math.min(a.c / Math.max(bell(ia), 0.05), Math.max(a.c, 0.18));
  const offset = a.c - peak * (opts.flatChroma ? 1 : bell(ia));

  const stops = {} as Record<Stop, ColorValue>;
  STOPS.forEach((stop, i) => {
    if (i === ia) { stops[stop] = value; return; }
    let l: number;
    if (i < ia) {
      const frac = (T[stop] - T[aStop]) / (T[50] - T[aStop] || 1);
      l = a.l + (lightEnd - a.l) * frac;
    } else {
      const frac = (T[aStop] - T[stop]) / (T[aStop] - T[950] || 1);
      l = a.l + (darkEnd - a.l) * frac;
    }
    const base = opts.flatChroma ? peak : peak * bell(i);
    const c = Math.max(0, base + offset * 0.6 ** Math.abs(i - ia));
    let h = a.h;
    if (!opts.noHueShift && i > ia) {
      const t = (i - ia) / (STOPS.length - 1 - ia || 1);
      h = a.h - 6 * warmWeight(a.h) * t;
    }
    stops[stop] = fmt(gamut({ l, c, h }));
  });

  const ink = inkFor(a.h);
  const on = {} as Record<Stop, ColorValue>;
  for (const stop of STOPS) on[stop] = bestOn(stops[stop], ink);

  return { id: opts.id, name: opts.name, anchor: { stop: aStop, value }, stops, on };
}
