import { contrast, distance, lch } from './color.ts';
import type { ColorRole, ColorValue, DesignSpec, Mode, RoleColor } from './types.ts';

export interface Requirement {
  fg: ColorRole;
  bg: ColorRole;
  min: number;
}

/** PRD section 4. */
export const REQUIREMENTS: Requirement[] = [
  { fg: 'text', bg: 'canvas', min: 7 },
  { fg: 'text', bg: 'surface', min: 7 },
  { fg: 'text', bg: 'surface-alt', min: 7 },
  { fg: 'text-muted', bg: 'canvas', min: 4.5 },
  { fg: 'text-muted', bg: 'surface', min: 4.5 },
  // Not in the PRD table, but muted text sits on surface-alt bands and table headers in every layout.
  { fg: 'text-muted', bg: 'surface-alt', min: 4.5 },
  { fg: 'text-subtle', bg: 'canvas', min: 3 },
  { fg: 'primary', bg: 'canvas', min: 3 },
  { fg: 'border', bg: 'canvas', min: 3 },
  { fg: 'focus-ring', bg: 'canvas', min: 3 },
  { fg: 'focus-ring', bg: 'surface', min: 3 },
  { fg: 'on-primary', bg: 'primary', min: 4.5 },
  { fg: 'on-primary', bg: 'primary-hover', min: 4.5 },
  { fg: 'on-accent', bg: 'accent', min: 4.5 },
  { fg: 'on-success', bg: 'success', min: 4.5 },
  { fg: 'on-warning', bg: 'warning', min: 4.5 },
  { fg: 'on-error', bg: 'error', min: 4.5 },
  { fg: 'on-info', bg: 'info', min: 4.5 },
];

export const MIN_STATUS_L_GAP = 0.08;
export const SIMILAR_THRESHOLD = 0.04;

export interface Check extends Requirement {
  ratio: number;
  pass: boolean;
}

type RoleValues = Record<ColorRole, ColorValue>;

export function modeValues(roles: Record<ColorRole, RoleColor>, mode: Mode): RoleValues {
  const out = {} as RoleValues;
  for (const k of Object.keys(roles) as ColorRole[]) out[k] = roles[k][mode];
  return out;
}

export function checkValues(values: RoleValues): Check[] {
  return REQUIREMENTS.map((r) => {
    const ratio = contrast(values[r.fg], values[r.bg]);
    return { ...r, ratio, pass: ratio >= r.min - 1e-9 };
  });
}

export const checkRoles = (spec: DesignSpec, mode: Mode): Check[] => checkValues(modeValues(spec.color.roles, mode));

export interface StatusGap {
  a: ColorRole;
  b: ColorRole;
  gap: number;
  pass: boolean;
}

export function statusGaps(values: RoleValues): StatusGap[] {
  const pairs: [ColorRole, ColorRole][] = [['success', 'warning'], ['success', 'error'], ['warning', 'error']];
  return pairs.map(([a, b]) => {
    const gap = Math.abs(lch(values[a]).l - lch(values[b]).l);
    return { a, b, gap, pass: gap >= MIN_STATUS_L_GAP - 1e-9 };
  });
}

export interface Violation {
  mode: Mode;
  kind: 'contrast' | 'status-gap';
  fg: ColorRole;
  bg: ColorRole;
  ratio: number;
  min: number;
}

export function violations(spec: DesignSpec): Violation[] {
  const out: Violation[] = [];
  for (const mode of ['light', 'dark'] as Mode[]) {
    const values = modeValues(spec.color.roles, mode);
    for (const c of checkValues(values)) {
      if (!c.pass) out.push({ mode, kind: 'contrast', fg: c.fg, bg: c.bg, ratio: c.ratio, min: c.min });
    }
    for (const g of statusGaps(values)) {
      if (!g.pass) out.push({ mode, kind: 'status-gap', fg: g.a, bg: g.b, ratio: g.gap, min: MIN_STATUS_L_GAP });
    }
  }
  return out;
}

/** Roles that should look clearly different from each other. Surfaces are near-identical by design and excluded. */
const DISTINCT_ROLES: ColorRole[] = ['primary', 'accent', 'success', 'warning', 'error', 'info'];

export interface SimilarPair {
  a: ColorRole;
  b: ColorRole;
  mode: Mode;
  distance: number;
}

export function similarRoles(spec: DesignSpec, threshold = SIMILAR_THRESHOLD): SimilarPair[] {
  const out: SimilarPair[] = [];
  for (const mode of ['light', 'dark'] as Mode[]) {
    for (let i = 0; i < DISTINCT_ROLES.length; i++) {
      for (let j = i + 1; j < DISTINCT_ROLES.length; j++) {
        const a = DISTINCT_ROLES[i];
        const b = DISTINCT_ROLES[j];
        const d = distance(spec.color.roles[a][mode], spec.color.roles[b][mode]);
        if (d < threshold) out.push({ a, b, mode, distance: d });
      }
    }
  }
  return out;
}
