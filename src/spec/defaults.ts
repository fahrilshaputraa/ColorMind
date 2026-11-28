import type { FontRef, RadiusKey, TypeLevel, TypeLevelId } from './types.ts';
import { TYPE_LEVELS } from './types.ts';

export const DEFAULT_FONTS: { heading: FontRef; body: FontRef; mono: FontRef } = {
  heading: { name: 'Source Serif 4', category: 'serif' },
  body: { name: 'Inter', category: 'sans-serif' },
  mono: { name: 'JetBrains Mono', category: 'monospace' },
};

export const DEFAULT_RADIUS: Record<RadiusKey, number> = { card: 16, button: 10, input: 10, badge: 999, image: 12 };

export const SHADOW_PRESETS = {
  none: { sm: 'none', md: 'none', lg: 'none' },
  soft: {
    sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
    md: '0 4px 12px -2px rgb(0 0 0 / 0.08)',
    lg: '0 16px 32px -8px rgb(0 0 0 / 0.12)',
  },
  medium: {
    sm: '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)',
    md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
    lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  },
  strong: {
    sm: '0 2px 4px 0 rgb(0 0 0 / 0.16)',
    md: '0 8px 16px -2px rgb(0 0 0 / 0.2)',
    lg: '0 24px 40px -8px rgb(0 0 0 / 0.28)',
  },
} as const;
export type ShadowPreset = keyof typeof SHADOW_PRESETS;
export const DEFAULT_SHADOW = SHADOW_PRESETS.soft;

const EXPONENT: Record<TypeLevelId, number> = { xs: -2, sm: -1, base: 0, lg: 1, xl: 2, '2xl': 3, '3xl': 4, '4xl': 5 };
const LINE: Record<TypeLevelId, number> = { xs: 1.5, sm: 1.5, base: 1.6, lg: 1.5, xl: 1.35, '2xl': 1.25, '3xl': 1.15, '4xl': 1.08 };
const TRACK: Record<TypeLevelId, number> = { xs: 0.01, sm: 0, base: 0, lg: 0, xl: -0.005, '2xl': -0.01, '3xl': -0.02, '4xl': -0.025 };

export function buildLevels(baseSize: number, ratio: number, headingWeight = 600): Record<TypeLevelId, TypeLevel> {
  const out = {} as Record<TypeLevelId, TypeLevel>;
  for (const id of TYPE_LEVELS) {
    const raw = baseSize * ratio ** EXPONENT[id];
    const size = Math.round(id === 'xs' || id === 'sm' ? Math.max(12, raw) : raw);
    const heading = id === '2xl' || id === '3xl' || id === '4xl' || id === 'xl';
    out[id] = { size, lineHeight: LINE[id], tracking: TRACK[id], weight: heading ? headingWeight : id === 'lg' ? 500 : 400 };
  }
  return out;
}

export function headingWeightOf(levels: Record<TypeLevelId, TypeLevel>): number {
  return levels['3xl'].weight;
}
