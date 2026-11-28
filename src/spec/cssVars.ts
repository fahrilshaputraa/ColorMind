import { BUNDLED_FONT_LIST } from '../constants/fontList.ts';
import { toHex } from './color.ts';
import type { ColorValue, DesignSpec, Mode } from './types.ts';
import { ROLES, STOPS, TYPE_LEVELS } from './types.ts';

export type ColorFormat = 'oklch' | 'hex';

const paint = (v: ColorValue, f: ColorFormat) => (f === 'hex' ? toHex(v) : v);
const px = (n: number) => `${Number(n.toFixed(2))}px`;
const rem = (n: number) => `${Number((n / 16).toFixed(4))}rem`;

export const fontStack = (name: string, category: string) =>
  `"${name}", ${category === 'serif' ? 'ui-serif, Georgia, serif' : category === 'monospace' ? 'ui-monospace, monospace' : 'ui-sans-serif, system-ui, sans-serif'}`;

/** Colours that change between light and dark. */
export function colorVars(spec: DesignSpec, mode: Mode, f: ColorFormat = 'oklch'): Record<string, string> {
  const out: Record<string, string> = {};
  for (const role of ROLES) out[`--color-${role}`] = paint(spec.color.roles[role][mode], f);
  return out;
}

export function scaleVars(spec: DesignSpec, f: ColorFormat = 'oklch'): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of spec.color.scales) {
    for (const stop of STOPS) out[`--color-${s.id}-${stop}`] = paint(s.stops[stop], f);
  }
  spec.color.custom.forEach((c, i) => {
    out[`--color-custom-${i + 1}`] = paint(c.value, f);
  });
  spec.color.chart.forEach((c, i) => {
    out[`--color-chart-${i + 1}`] = paint(c, f);
  });
  return out;
}

/** Everything that does not depend on the mode. */
export function sharedVars(spec: DesignSpec): Record<string, string> {
  const t = spec.type;
  const out: Record<string, string> = {
    '--font-heading': fontStack(t.heading.name, t.heading.category),
    '--font-body': fontStack(t.body.name, t.body.category),
    '--font-mono': fontStack(t.mono.name, t.mono.category),
    '--spacing': px(spec.space.base),
    '--shadow-sm': spec.shadow.sm,
    '--shadow-md': spec.shadow.md,
    '--shadow-lg': spec.shadow.lg,
  };
  for (const [k, v] of Object.entries(spec.radius)) out[`--radius-${k}`] = px(v);
  for (const id of TYPE_LEVELS) {
    const l = t.levels[id];
    out[`--text-${id}`] = rem(l.size);
    out[`--text-${id}--line-height`] = String(l.lineHeight);
    out[`--text-${id}--letter-spacing`] = `${l.tracking}em`;
    out[`--text-${id}--font-weight`] = String(l.weight);
  }
  return out;
}

/** Full variable map the preview iframe applies to its root. */
export function previewVars(spec: DesignSpec, mode: Mode): Record<string, string> {
  return { ...sharedVars(spec), ...scaleVars(spec), ...colorVars(spec, mode) };
}

export function googleFontsUrl(spec: DesignSpec): string | null {
  // Imported files can name fonts Google does not serve; one bad family would fail the whole request.
  const known = new Set(BUNDLED_FONT_LIST.map((f) => f.name));
  const names = [...new Set([spec.type.heading.name, spec.type.body.name, spec.type.mono.name])].filter((n) => known.has(n));
  if (names.length === 0) return null;
  const fam = names.map((n) => `family=${n.replace(/ /g, '+')}:wght@300;400;500;600;700`).join('&');
  return `https://fonts.googleapis.com/css2?${fam}&display=swap`;
}
