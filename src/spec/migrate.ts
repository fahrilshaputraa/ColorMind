import { distance } from './color.ts';
import { buildLevels } from './defaults.ts';
import { buildSpec } from './generate.ts';
import { parseColor } from './parseColor.ts';
import type { DesignSpec, FontCategory, FontRef, Harmony } from './types.ts';

export const V1_KEYS = ['colorpallet-palette', 'colorpallet-typography', 'colorpallet-spacing'] as const;

interface V1Font { name?: string; category?: string }
export interface V1State {
  palette?: { colors?: { hex: string }[]; harmonyMode?: string };
  typography?: {
    headingFont?: V1Font | null; bodyFont?: V1Font | null; monoFont?: V1Font | null;
    typeScaleRatio?: number; baseFontSize?: number;
  };
  spacing?: { baseUnit?: number; borderRadius?: Record<string, number>; customRadius?: number; boxShadow?: Record<string, string> };
}

const HARMONY: Record<string, Harmony> = {
  tetradic: 'triadic', analogous: 'analogous', complementary: 'complementary', triadic: 'triadic',
  'split-complementary': 'split', split: 'split', monochromatic: 'mono', mono: 'mono',
};
const CATEGORIES: FontCategory[] = ['sans-serif', 'serif', 'monospace', 'display', 'handwriting'];

function fontRef(f: V1Font | null | undefined, fallback: FontRef): FontRef {
  if (!f?.name) return fallback;
  const category = CATEGORIES.find((c) => c === f.category) ?? fallback.category;
  return { name: f.name, category };
}

/** v1 stored each slice in its own zustand-persist key. Returns null if there is nothing usable. */
export function migrateV1(v1: V1State): DesignSpec | null {
  const colors = (v1.palette?.colors ?? []).map((c) => parseColor(c.hex)).flatMap((r) => (r.ok ? [r.value] : []));
  if (colors.length === 0) return null;
  const [brand, ...rest] = colors;
  const spec = buildSpec({
    name: 'Imported from v1',
    brand,
    brandStop: null,
    accentLinked: true,
    harmony: HARMONY[v1.palette?.harmonyMode ?? ''] ?? 'analogous',
    accentOffset: 0,
    neutralTint: 0.3,
  });
  const t = v1.typography;
  const sp = v1.spacing;
  const base = t?.baseFontSize && t.baseFontSize >= 12 && t.baseFontSize <= 24 ? t.baseFontSize : 16;
  const ratio = t?.typeScaleRatio && t.typeScaleRatio > 1 && t.typeScaleRatio < 2 ? t.typeScaleRatio : 1.25;
  const md = sp?.borderRadius?.lg ?? sp?.customRadius ?? 12;
  const shadow = sp?.boxShadow;
  return {
    ...spec,
    meta: { name: 'Imported from v1', source: 'generator' },
    color: {
      ...spec.color,
      custom: rest
        .filter((v) => distance(v, brand) > 0.001)
        .map((value, i) => ({ id: `v1-${i}`, name: `Color ${i + 2}`, value })),
    },
    type: {
      heading: fontRef(t?.headingFont, spec.type.heading),
      body: fontRef(t?.bodyFont, spec.type.body),
      mono: fontRef(t?.monoFont, spec.type.mono),
      baseSize: base,
      ratio,
      levels: buildLevels(base, ratio),
    },
    space: { base: sp?.baseUnit && sp.baseUnit < 8 ? Math.max(3, sp.baseUnit) : 4 },
    radius: { card: md, button: md, input: Math.round(md * 0.8), badge: 999, image: Math.round(md * 0.75) },
    shadow: {
      sm: shadow?.sm ?? spec.shadow.sm,
      md: shadow?.md ?? spec.shadow.md,
      lg: shadow?.lg ?? spec.shadow.lg,
    },
  };
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'removeItem'>;

function readState(storage: Storage, key: string): unknown {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as { state?: unknown }).state : undefined;
  } catch {
    return undefined;
  }
}

/** Reads the three legacy keys; removes them once a spec is produced. */
export function migrateFromStorage(storage: Storage): DesignSpec | null {
  const found = V1_KEYS.some((k) => storage.getItem(k) !== null);
  if (!found) return null;
  const spec = migrateV1({
    palette: readState(storage, V1_KEYS[0]) as V1State['palette'],
    typography: readState(storage, V1_KEYS[1]) as V1State['typography'],
    spacing: readState(storage, V1_KEYS[2]) as V1State['spacing'],
  });
  for (const k of [...V1_KEYS, 'colorpallet-ui']) {
    try { storage.removeItem(k); } catch { /* ignore */ }
  }
  return spec;
}
