import { buildLevels, headingWeightOf } from '../defaults.ts';
import { contrast, lch, toHex } from '../color.ts';
import { parseColor } from '../parseColor.ts';
import { buildSpec } from '../generate.ts';
import { deriveRoles } from '../roles.ts';
import { resolveComponents } from './components.ts';
import type { ScaleSet } from '../roles.ts';
import { ROLES } from '../types.ts';
import type { ColorRole, ColorValue, DesignSpec, FontRef, Mode, RoleColor, TypeLevelId } from '../types.ts';
import type { ImportColor, ImportResult } from './types.ts';

/** A role, `custom` (kept next to the system as a free colour) or `skip` (let the generator decide). */
export type Assignment = ColorRole | 'custom' | 'skip';

export function defaultAssignments(r: ImportResult): Record<string, Assignment> {
  const out: Record<string, Assignment> = {};
  for (const c of r.colors) {
    out[c.id] = c.auto || c.brand ? 'skip' : c.duplicate || !c.role ? 'custom' : c.role;
  }
  return out;
}

export interface ImportSummary {
  total: number;
  high: number;
  guess: number;
  unknown: number;
  fonts: number;
  radius: number;
  spacing: boolean;
  passthrough: number;
  autoRoles: ColorRole[];
}

export function summarize(r: ImportResult, a: Record<string, Assignment>): ImportSummary {
  const assigned = new Set<ColorRole>();
  for (const c of r.colors) {
    const v = a[c.id];
    if (v && v !== 'custom' && v !== 'skip') assigned.add(v);
  }
  return {
    total: r.colors.length,
    high: r.colors.filter((c) => c.confidence === 'high').length,
    guess: r.colors.filter((c) => c.confidence === 'guess').length,
    unknown: r.colors.filter((c) => c.confidence === 'unknown').length,
    fonts: r.fonts.length,
    radius: r.radius.length,
    spacing: !!r.spacing,
    passthrough: r.passthrough.length,
    autoRoles: ROLES.filter((x) => !assigned.has(x)),
  };
}

/** Generated values frozen into a locked role are rounded to 8-bit sRGB, like everything read from a file. */
const quant = (v: ColorValue): ColorValue => {
  const r = parseColor(toHex(v));
  return r.ok ? r.value : v;
};

function vividness(c: ImportColor): number {
  const x = lch(c.value);
  return x.c * (x.l > 0.25 && x.l < 0.9 ? 1 : 0.3);
}

/** Turn a reviewed import into a DesignSpec. Assigned roles are locked; the rest are generated around them. */
export function buildImportedSpec(r: ImportResult, assignments: Record<string, Assignment>): DesignSpec {
  const light: Partial<Record<ColorRole, ColorValue>> = {};
  const dark: Partial<Record<ColorRole, ColorValue>> = {};
  const names: Partial<Record<ColorRole, string>> = {};
  const custom: { id: string; name: string; value: ColorValue }[] = [];
  for (const c of r.colors) {
    const a = assignments[c.id] ?? 'custom';
    if (a === 'skip') continue;
    if (a === 'custom') {
      if (!custom.some((x) => x.name === c.name && x.value === c.value)) custom.push({ id: `imp-${custom.length + 1}`, name: c.name, value: c.value });
      continue;
    }
    (c.mode === 'dark' ? dark : light)[a] = c.value;
    names[a] ??= c.name;
  }

  const unassigned = r.colors.filter((c) => (assignments[c.id] ?? 'custom') === 'custom').sort((a, b) => vividness(b) - vividness(a));
  // No primary given: a colour described as the button / CTA colour is the brand, however neutral it is.
  const cta = r.colors.find((c) => c.mode === 'light' && !c.duplicate && /\b(button|cta|call[- ]to[- ]action)\b/i.test(c.hint ?? '') && !['canvas', 'surface', 'surface-alt', 'border'].includes(c.role ?? ''));
  const marked = r.colors.find((c) => c.brand && c.mode === 'light');
  const brand = light.primary ?? dark.primary ?? marked?.value ?? cta?.value ?? unassigned[0]?.value ?? 'oklch(0.62 0.19 259)';
  const accent = light.accent ?? dark.accent;
  const base = buildSpec({
    name: r.name ?? 'Imported',
    brand,
    brandStop: null,
    accent,
    accentLinked: !accent,
    harmony: 'analogous',
    accentOffset: 0,
    neutralTint: 0.3,
  });

  const byId = Object.fromEntries(base.color.scales.map((s) => [s.id, s]));
  const S = byId as unknown as ScaleSet;
  const seeded = { ...base.color.roles } as Record<ColorRole, RoleColor>;
  for (const role of ROLES) {
    if (light[role] === undefined && dark[role] === undefined) continue;
    seeded[role] = {
      light: light[role] ?? quant(base.color.roles[role].light),
      dark: dark[role] ?? quant(base.color.roles[role].dark),
      name: names[role],
      source: 'imported',
      locked: true,
    };
  }
  // The file speaks of hairline lines but names no divider colour: borrow the faintest visible surface.
  if (r.hairline && light.divider === undefined && dark.divider === undefined) {
    const canvas = light.canvas ?? base.color.roles.canvas.light;
    const pick = (['surface', 'surface-alt'] as const)
      .map((k) => light[k])
      .filter((v): v is ColorValue => !!v)
      .map((v) => ({ v, c: contrast(v, canvas) }))
      .filter((x) => x.c >= 1.05 && x.c <= 1.8)
      .sort((a, b) => b.c - a.c)[0];
    if (pick) seeded.divider = { light: pick.v, dark: quant(base.color.roles.divider.dark), name: 'Divider', source: 'imported', locked: true };
  }
  const roles = deriveRoles(S, seeded);

  const slot = (s: 'heading' | 'body' | 'mono'): FontRef => r.fonts.find((f) => f.slot === s)?.font ?? base.type[s];
  const baseSize = r.baseSize ?? base.type.baseSize;
  const ratio = r.ratio ?? base.type.ratio;
  const hw = r.headingWeight ?? headingWeightOf(base.type.levels);
  const levels = { ...buildLevels(baseSize, ratio, hw) };
  for (const [k, v] of Object.entries(r.levels ?? {})) levels[k as TypeLevelId] = v;

  const radius = { ...base.radius };
  for (const x of r.radius) radius[x.key] = x.value;

  return {
    ...base,
    meta: { name: r.name ?? 'Imported', description: r.description, source: 'designmd' },
    color: { ...base.color, roles, custom },
    type: { heading: slot('heading'), body: slot('body'), mono: slot('mono'), baseSize, ratio, levels },
    space: { base: r.spacing?.base ?? base.space.base },
    radius,
    shadow: r.shadows.length === 3 ? { sm: r.shadows[0], md: r.shadows[1], lg: r.shadows[2] } : base.shadow,
    components: r.components.length ? resolveComponents(r.components, roles) : undefined,
    rules: r.rules.length ? r.rules : undefined,
    passthrough: r.passthrough.length ? r.passthrough : undefined,
  };
}

export type { Mode };
