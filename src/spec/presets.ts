import { COMMUNITY_PRESETS } from '../constants/community.ts';
import type { CommunityPreset } from '../constants/community.ts';
import { BUNDLED_FONT_LIST } from '../constants/fontList.ts';
import { distance, lch } from './color.ts';
import { buildLevels } from './defaults.ts';
import { buildSpec } from './generate.ts';
import { parseColor } from './parseColor.ts';
import type { ColorValue, DesignSpec, FontRef } from './types.ts';

function font(name: string, fallback: FontRef): FontRef {
  const f = BUNDLED_FONT_LIST.find((x) => x.name.toLowerCase() === name.toLowerCase());
  return f ? { name: f.name, category: f.category } : fallback;
}

/** Pick brand and accent from loose preset colours: the most vivid mid-lightness ones, with different hues. */
export function pickBrandAccent(values: ColorValue[]): { brand: ColorValue; accent?: ColorValue } {
  const score = (v: ColorValue) => {
    const c = lch(v);
    const mid = c.l > 0.3 && c.l < 0.85 ? 1 : 0.35;
    return c.c * mid;
  };
  const sorted = [...values].sort((a, b) => score(b) - score(a));
  const brand = sorted[0] ?? values[0];
  const bh = lch(brand).h;
  const accent = sorted.slice(1).find((v) => {
    const c = lch(v);
    const dh = Math.abs(((c.h - bh + 540) % 360) - 180);
    return c.c > 0.05 && dh > 25 && distance(v, brand) > 0.12;
  });
  return { brand, accent };
}

export function presetToSpec(p: CommunityPreset): DesignSpec {
  const values = p.colors.map((hex) => parseColor(hex)).flatMap((r) => (r.ok ? [r.value] : []));
  const { brand, accent } = pickBrandAccent(values);
  const heading = font(p.headingFont, { name: p.headingFont, category: 'sans-serif' });
  const body = font(p.bodyFont, { name: 'Inter', category: 'sans-serif' });
  const spec = buildSpec({
    name: p.name,
    brand,
    brandStop: null,
    accent,
    accentLinked: !accent,
    harmony: 'analogous',
    accentOffset: 0,
    neutralTint: 0.3,
  });
  const r = p.radius;
  return {
    ...spec,
    meta: { name: p.name, description: p.tags.join(', '), source: 'preset' },
    color: {
      ...spec.color,
      custom: values
        .filter((v) => v !== brand && v !== accent)
        .map((value, i) => ({ id: `preset-${i}`, name: `Color ${i + 1}`, value })),
    },
    type: {
      heading,
      body,
      mono: { name: 'JetBrains Mono', category: 'monospace' },
      baseSize: 16,
      ratio: 1.25,
      levels: buildLevels(16, 1.25, heading.category === 'serif' ? 400 : 600),
    },
    space: { base: p.baseUnit >= 8 ? 4 : 3.5 },
    radius: {
      card: r,
      button: r,
      input: Math.round(r * 0.8),
      badge: r >= 14 ? 999 : Math.max(2, Math.round(r / 2)),
      image: Math.round(r * 0.75),
    },
  };
}

export const PRESET_LIST = COMMUNITY_PRESETS;

/** Starting points offered next to the colour field on the start screen. */
export const QUICK_BRANDS = ['#3b82f6', '#16a34a', '#e11d48', '#f59e0b', '#7c3aed', '#0d9488'];
