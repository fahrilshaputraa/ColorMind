import { contrast, fixAgainst, fmt, lch, make, WHITE } from './color.ts';
import { REQUIREMENTS } from './contrast.ts';
import { bestOn, inkFor } from './scale.ts';
import { ROLES, STOPS } from './types.ts';
import type { ColorRole, ColorValue, Mode, RoleColor, Scale, Stop } from './types.ts';

export type ScaleSet = Record<'brand' | 'accent' | 'neutral' | 'success' | 'warning' | 'error' | 'info', Scale>;
type Values = Record<ColorRole, ColorValue>;

/** Status colours: fixed hue (OKLCH), lightness picked so the three that matter for colour-blindness stay >= 0.08 apart. */
export const STATUS_HUE = { success: 150, warning: 75, error: 27, info: 245 } as const;
export const STATUS_L: Record<Mode, Record<keyof typeof STATUS_HUE, number>> = {
  light: { success: 0.66, warning: 0.88, error: 0.54, info: 0.6 },
  dark: { success: 0.72, warning: 0.9, error: 0.58, info: 0.7 },
};

const IDX = (s: Stop) => STOPS.indexOf(s);

interface Pick { primary: Stop; hover: Stop; on: ColorValue }

/** Find the brand stop closest to the anchor that works as a link/icon colour and under a button label. */
function pickPrimary(brand: Scale, canvas: ColorValue, mode: Mode): Pick {
  const ia = IDX(brand.anchor.stop);
  const ink = inkFor(lch(brand.anchor.value).h);
  const order: number[] = [];
  if (mode === 'light') {
    for (let i = ia; i < STOPS.length; i++) order.push(i);
    for (let i = ia - 1; i >= 0; i--) order.push(i);
  } else {
    const start = Math.min(ia, IDX(400));
    for (let i = start; i >= 0; i--) order.push(i);
    for (let i = start + 1; i < STOPS.length; i++) order.push(i);
  }
  const towardHover = mode === 'light' ? 1 : -1;
  if (mode === 'light') {
    // Designers expect a white label on a saturated brand: try the anchor and one stop darker first.
    for (const i of [ia, ia + 1]) {
      if (i >= STOPS.length - 1) continue;
      const p = brand.stops[STOPS[i]];
      const h = brand.stops[STOPS[i + 1]];
      if (contrast(p, canvas) >= 3 && contrast(WHITE, p) >= 4.5 && contrast(WHITE, h) >= 4.5) {
        return { primary: STOPS[i], hover: STOPS[i + 1], on: WHITE };
      }
    }
  }
  for (const i of order) {
    const p = brand.stops[STOPS[i]];
    if (contrast(p, canvas) < 3) continue;
    const on = bestOn(p, ink);
    if (contrast(on, p) < 4.5) continue;
    for (const d of [towardHover, -towardHover]) {
      const j = i + d;
      if (j < 0 || j >= STOPS.length) continue;
      if (contrast(on, brand.stops[STOPS[j]]) >= 4.5) return { primary: STOPS[i], hover: STOPS[j], on };
    }
  }
  const last = STOPS[order[order.length - 1]];
  return { primary: last, hover: last, on: bestOn(brand.stops[last], ink) };
}

/** Accent keeps its anchor stop in light; in dark it never sits darker than 400. */
function pickAccent(accent: Scale, mode: Mode): Stop {
  const ia = IDX(accent.anchor.stop);
  return STOPS[mode === 'light' ? ia : Math.min(ia, IDX(400))];
}

function ringStop(brand: Scale, canvas: ColorValue, surface: ColorValue, mode: Mode): ColorValue {
  const ia = IDX(brand.anchor.stop);
  const order: number[] = [];
  if (mode === 'light') for (let i = ia; i < STOPS.length; i++) order.push(i);
  else for (let i = Math.min(ia, IDX(400)); i >= 0; i--) order.push(i);
  for (const i of order) {
    const v = brand.stops[STOPS[i]];
    if (contrast(v, canvas) >= 3 && contrast(v, surface) >= 3) return v;
  }
  return brand.stops[STOPS[order[order.length - 1]]];
}

/**
 * Derive every role for one mode from the scales. Locked roles are taken as given;
 * everything else is generated and then pushed through the contrast pairs of PRD section 4.
 */
export function deriveMode(mode: Mode, S: ScaleSet, locked: Partial<Record<ColorRole, ColorValue>> = {}): Values {
  const N = S.neutral.stops;
  const dark = mode === 'dark';
  const ink = inkFor(lch(S.brand.anchor.value).h);
  const v = {} as Values;
  const set = (role: ColorRole, ideal: ColorValue) => { v[role] = locked[role] ?? ideal; };

  set('canvas', dark ? N[950] : N[50]);
  set('surface', dark ? N[900] : WHITE);
  set('surface-alt', dark ? N[800] : N[100]);
  set('text', dark ? N[50] : N[950]);
  set('text-muted', dark ? N[400] : N[600]);
  set('text-subtle', dark ? N[500] : N[500]);
  set('border', dark ? N[700] : N[300]);
  // Decorative lines: no contrast requirement, so they stay as faint as the neutral scale allows.
  set('divider', dark ? N[800] : N[200]);

  const pick = pickPrimary(S.brand, v.canvas, mode);
  set('primary', S.brand.stops[pick.primary]);
  set('primary-hover', locked.primary && !locked['primary-hover']
    ? make(lch(v.primary).l + (dark ? 0.06 : -0.06), lch(v.primary).c, lch(v.primary).h)
    : S.brand.stops[pick.hover]);
  set('on-primary', !locked.primary && v.primary === S.brand.stops[pick.primary] ? pick.on : bestOn(v.primary, ink));

  const accStop = pickAccent(S.accent, mode);
  set('accent', S.accent.stops[accStop]);
  set('on-accent', bestOn(v.accent, ink));

  const baseC = Math.min(0.19, Math.max(0.1, lch(S.brand.anchor.value).c));
  for (const k of ['success', 'warning', 'error', 'info'] as const) {
    set(k, make(STATUS_L[mode][k], k === 'error' ? Math.max(baseC, 0.16) : baseC, STATUS_HUE[k]));
    set(`on-${k}` as ColorRole, bestOn(v[k], ink));
  }
  set('focus-ring', ringStop(S.brand, v.canvas, v.surface, mode));

  return enforce(v, locked);
}

/** Push unlocked roles until each PRD pair passes; locked roles are never touched. */
export function enforce(values: Values, locked: Partial<Record<ColorRole, ColorValue>>): Values {
  const v = { ...values };
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const r of REQUIREMENTS) {
      if (contrast(v[r.fg], v[r.bg]) >= r.min) continue;
      if (!(r.fg in locked)) {
        v[r.fg] = fmt(fixAgainst(lch(v[r.fg]), v[r.bg], r.min));
        changed = true;
      } else if (!(r.bg in locked)) {
        v[r.bg] = fmt(fixAgainst(lch(v[r.bg]), v[r.fg], r.min));
        changed = true;
      }
    }
    if (!changed) break;
  }
  return v;
}

export function deriveRoles(S: ScaleSet, previous?: Record<ColorRole, RoleColor>): Record<ColorRole, RoleColor> {
  const lockedLight: Partial<Record<ColorRole, ColorValue>> = {};
  const lockedDark: Partial<Record<ColorRole, ColorValue>> = {};
  if (previous) {
    for (const role of ROLES) {
      const p = previous[role];
      if (p?.locked) { lockedLight[role] = p.light; lockedDark[role] = p.dark; }
    }
  }
  const light = deriveMode('light', S, lockedLight);
  const dark = deriveMode('dark', S, lockedDark);
  const out = {} as Record<ColorRole, RoleColor>;
  for (const role of ROLES) {
    const p = previous?.[role];
    out[role] = p?.locked
      ? p
      : { light: light[role], dark: dark[role], name: p?.name, source: 'generated', locked: false };
  }
  return out;
}
