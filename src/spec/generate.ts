import { parseColor } from './parseColor.ts';
import { distance, fmt, gamut, lch, make, normalize } from './color.ts';
import { buildLevels, DEFAULT_FONTS, DEFAULT_RADIUS, DEFAULT_SHADOW } from './defaults.ts';
import { deriveRoles, STATUS_HUE, STATUS_L } from './roles.ts';
import type { ScaleSet } from './roles.ts';
import { generateScale, NEUTRAL_L } from './scale.ts';
import type { ColorValue, DesignSpec, Harmony, Scale, Stop } from './types.ts';
import { HARMONIES } from './types.ts';

export interface GenInput {
  name: string;
  brand: ColorValue;
  brandStop: Stop | null;
  accent?: ColorValue;
  accentLinked: boolean;
  harmony: Harmony;
  accentOffset: number;
  neutralTint: number;
}

const HUE_OFFSET: Record<Harmony, number> = { analogous: 30, complementary: 180, split: 150, triadic: 120, mono: 0 };

export function accentFromBrand(brand: ColorValue, harmony: Harmony, offset = 0): ColorValue {
  const b = lch(brand);
  if (harmony === 'mono') {
    const l = b.l < 0.6 ? Math.min(0.85, b.l + 0.22) : Math.max(0.35, b.l - 0.22);
    return make(l, Math.max(0.06, b.c * 0.85), b.h);
  }
  const c = b.c < 0.05 ? 0.14 : Math.min(0.2, Math.max(0.09, b.c * 0.95));
  return make(Math.min(0.75, Math.max(0.5, b.l)), c, b.h + HUE_OFFSET[harmony] + offset);
}

export function neutralValue(brandHue: number, tint: number): ColorValue {
  return make(NEUTRAL_L[500], 0.005 + tint * 0.03, brandHue);
}

export function buildScaleSet(input: GenInput): ScaleSet {
  const brandV = normalize(input.brand);
  const b = lch(brandV);
  const accentV = input.accentLinked || !input.accent ? accentFromBrand(brandV, input.harmony, input.accentOffset) : normalize(input.accent);
  const baseC = Math.min(0.19, Math.max(0.1, b.c));
  const status = (id: keyof typeof STATUS_HUE, name: string): Scale =>
    generateScale({
      id,
      name,
      value: make(STATUS_L.light[id], id === 'error' ? Math.max(baseC, 0.16) : baseC, STATUS_HUE[id]),
      noHueShift: true,
    });
  return {
    brand: generateScale({ id: 'brand', name: 'Brand', value: brandV, stop: input.brandStop }),
    accent: generateScale({ id: 'accent', name: 'Accent', value: accentV }),
    neutral: generateScale({
      id: 'neutral',
      name: 'Neutral',
      value: neutralValue(b.h, input.neutralTint),
      stop: 500,
      targets: NEUTRAL_L,
      flatChroma: true,
      noHueShift: true,
    }),
    success: status('success', 'Success'),
    warning: status('warning', 'Warning'),
    error: status('error', 'Error'),
    info: status('info', 'Info'),
  };
}

const hexToValue = (hex: string): ColorValue => {
  const r = parseColor(hex);
  return r.ok ? r.value : 'oklch(0.5 0 0)';
};
/** The eight Okabe and Ito colour-blind-safe colours. */
export const OKABE_ITO: ColorValue[] = ['#0072b2', '#e69f00', '#009e73', '#d55e00', '#56b4e9', '#cc79a7', '#f0e442', '#000000'].map(hexToValue);
/**
 * Six of the eight, chosen so every pair stays at OKLab distance 0.1 or more under protan, deutan and
 * tritan simulation (green and reddish purple are the ones that collide with their neighbours).
 */
export const OKABE_ITO_CHART: ColorValue[] = ['#0072b2', '#e69f00', '#d55e00', '#56b4e9', '#f0e442', '#000000'].map(hexToValue);

/** Six categorical colours: brand, accent, then evenly spread hues at matching lightness. */
export function deriveChart(brand: ColorValue, accent: ColorValue): ColorValue[] {
  const b = lch(brand);
  const a = lch(accent);
  const out = [brand, accent];
  const step = 360 / 5;
  for (let i = 1; out.length < 6 && i < 12; i++) {
    const cand = make(0.66, 0.13, b.h + step * i);
    if (out.every((o) => distance(o, cand) > 0.1)) out.push(cand);
  }
  while (out.length < 6) out.push(make(0.6, 0.12, a.h + out.length * 47));
  return out;
}

export function buildSpec(input: GenInput, base?: DesignSpec): DesignSpec {
  const S = buildScaleSet(input);
  const roles = deriveRoles(S, base?.color.roles);
  return {
    version: 2,
    meta: base?.meta ?? { name: input.name, source: 'generator' },
    color: {
      scales: [S.brand, S.accent, S.neutral, S.success, S.warning, S.error, S.info],
      roles,
      custom: base?.color.custom ?? [],
      neutralTint: input.neutralTint,
      chart: base?.color.chartPreset === 'okabe-ito' ? OKABE_ITO_CHART : deriveChart(S.brand.anchor.value, S.accent.anchor.value),
      chartPreset: base?.color.chartPreset,
      generator: {
        harmony: input.harmony,
        accentLinked: input.accentLinked,
        accentOffset: input.accentOffset,
        brandStop: input.brandStop,
      },
    },
    type: base?.type ?? {
      ...DEFAULT_FONTS,
      baseSize: 16,
      ratio: 1.25,
      levels: buildLevels(16, 1.25, 600),
    },
    space: base?.space ?? { base: 4 },
    radius: base?.radius ?? { ...DEFAULT_RADIUS },
    shadow: base?.shadow ?? { ...DEFAULT_SHADOW },
    components: base?.components,
    rules: base?.rules,
    passthrough: base?.passthrough,
  };
}

export function inputOf(spec: DesignSpec): GenInput {
  const scale = (id: string) => spec.color.scales.find((s) => s.id === id)!;
  const g = spec.color.generator;
  return {
    name: spec.meta.name,
    brand: scale('brand').anchor.value,
    brandStop: g.brandStop,
    accent: scale('accent').anchor.value,
    accentLinked: g.accentLinked,
    harmony: g.harmony,
    accentOffset: g.accentOffset,
    neutralTint: spec.color.neutralTint,
  };
}

/** Rebuild scales and unlocked roles after a colour-level change; everything else is kept. */
export function rebuild(spec: DesignSpec, patch: Partial<GenInput>): DesignSpec {
  return buildSpec({ ...inputOf(spec), ...patch }, spec);
}

export function newSpec(brand: ColorValue, name = 'Northwind', harmony: Harmony = 'analogous'): DesignSpec {
  return buildSpec({
    name,
    brand,
    brandStop: null,
    accentLinked: true,
    harmony,
    accentOffset: 0,
    neutralTint: 0.3,
  });
}

/** A random but pleasant brand colour. */
export function randomBrand(rng: () => number = Math.random): ColorValue {
  return fmt(gamut({ l: 0.5 + rng() * 0.22, c: 0.1 + rng() * 0.1, h: rng() * 360 }));
}

export function randomSpec(rng: () => number = Math.random): DesignSpec {
  const harmony = HARMONIES[Math.floor(rng() * HARMONIES.length)];
  return newSpec(randomBrand(rng), 'Northwind', harmony);
}

/**
 * Three side-by-side alternatives that keep the brand and any locked roles
 * but change how the accent relates to it and how tinted the neutrals are.
 */
export function generateVariants(spec: DesignSpec, rng: () => number = Math.random): DesignSpec[] {
  const pool = [...HARMONIES].sort(() => rng() - 0.5);
  const picks = pool.filter((h) => h !== spec.color.generator.harmony).slice(0, 3);
  while (picks.length < 3) picks.push(pool[picks.length % pool.length]);
  const tints = [0.12, 0.3, 0.55].sort(() => rng() - 0.5);
  return picks.map((harmony, i) =>
    rebuild(spec, {
      harmony,
      accentLinked: true,
      accentOffset: Math.round((rng() - 0.5) * 24),
      neutralTint: tints[i],
    }),
  );
}
