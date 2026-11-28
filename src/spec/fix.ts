import { contrast, fixAgainst, fmt, lch } from './color.ts';
import { checkRoles } from './contrast.ts';
import type { ColorRole, DesignSpec, Mode } from './types.ts';

export interface FixTarget {
  mode: Mode;
  fg: ColorRole;
  bg: ColorRole;
  min: number;
}

export type FixResult =
  | { status: 'ok'; spec: DesignSpec }
  | { status: 'fixed'; spec: DesignSpec; role: ColorRole; mode: Mode; deltaL: number }
  | { status: 'locked'; spec: DesignSpec }
  /** Passing would need a lightness jump larger than MAX_SHIFT (it would invert the colour); nothing is changed. */
  | { status: 'far'; spec: DesignSpec; role: ColorRole; deltaL: number };

export const MAX_SHIFT = 0.35;

/**
 * Make one pair pass by moving lightness of the side that is not locked (the foreground first),
 * keeping hue and chroma and gamut-mapping. The smallest lightness change that passes is used.
 */
export function fixPair(spec: DesignSpec, t: FixTarget): FixResult {
  const roles = spec.color.roles;
  if (contrast(roles[t.fg][t.mode], roles[t.bg][t.mode]) >= t.min - 1e-9) return { status: 'ok', spec };
  // Try each unlocked side; keep the one that passes with the smallest lightness change (foreground wins ties).
  const options = ([[t.fg, t.bg], [t.bg, t.fg]] as [ColorRole, ColorRole][])
    .filter(([m]) => !roles[m].locked)
    .map(([m, o]) => {
      const before = roles[m][t.mode];
      const after = fmt(fixAgainst(lch(before), roles[o][t.mode], t.min));
      const ratio = contrast(after, roles[o][t.mode]);
      return { move: m, after, ratio, pass: ratio >= t.min - 1e-9, deltaL: Math.abs(lch(after).l - lch(before).l) };
    });
  if (options.length === 0) return { status: 'locked', spec };
  const best = [...options].sort((a, b) => Number(b.pass) - Number(a.pass) || (a.pass ? a.deltaL - b.deltaL : b.ratio - a.ratio))[0];
  const { move, after, deltaL } = best;
  if (deltaL > MAX_SHIFT) return { status: 'far', spec, role: move, deltaL };
  const next: DesignSpec = {
    ...spec,
    color: { ...spec.color, roles: { ...roles, [move]: { ...roles[move], [t.mode]: after } } },
  };
  return { status: 'fixed', spec: next, role: move, mode: t.mode, deltaL };
}

export interface FixAllResult {
  spec: DesignSpec;
  fixed: number;
  /** Pairs that stay failing because both colours are locked. */
  stuck: FixTarget[];
}

export const failingTargets = (spec: DesignSpec, extra: FixTarget[] = []): FixTarget[] => {
  const listed = (['light', 'dark'] as Mode[]).flatMap((mode) => checkRoles(spec, mode).filter((c) => !c.pass).map((c) => ({ mode, fg: c.fg, bg: c.bg, min: c.min })));
  // Extra pairs (found by the audit on a page) count when they still fail.
  const more = extra.filter((t) => !listed.some((l) => l.mode === t.mode && l.fg === t.fg && l.bg === t.bg) && contrast(spec.color.roles[t.fg][t.mode], spec.color.roles[t.bg][t.mode]) < t.min - 1e-9);
  return [...listed, ...more];
};

/** Fix every failing pair; a few passes because moving one colour can disturb another pair. */
export function fixAll(spec: DesignSpec, extra: FixTarget[] = []): FixAllResult {
  let cur = spec;
  let fixed = 0;
  for (let pass = 0; pass < 6; pass++) {
    const failing = failingTargets(cur, extra);
    let progressed = false;
    for (const t of failing) {
      const r = fixPair(cur, t);
      if (r.status === 'fixed') { cur = r.spec; fixed++; progressed = true; }
    }
    if (!progressed) break;
  }
  const stuck = failingTargets(cur, extra);
  return { spec: cur, fixed, stuck };
}
