import type { DesignSpec } from './types.ts';
import { ROLES, STOPS, TYPE_LEVELS } from './types.ts';

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const OKLCH = /^oklch\(\s*[\d.]+\s+[\d.]+\s+[\d.]+\s*\)$/;

/** Structural check for anything coming from outside (localStorage, share link). */
export function isDesignSpec(x: unknown): x is DesignSpec {
  if (!isObj(x) || x.version !== 2) return false;
  const { meta, color, type, space, radius, shadow } = x as Record<string, unknown>;
  if (!isObj(meta) || typeof meta.name !== 'string') return false;
  if (!isObj(color) || !Array.isArray(color.scales) || !isObj(color.roles) || !Array.isArray(color.custom)) return false;
  if (!isObj(color.generator) || typeof color.neutralTint !== 'number' || !Array.isArray(color.chart)) return false;
  for (const r of ROLES) {
    const rc = (color.roles as Record<string, unknown>)[r];
    if (!isObj(rc) || typeof rc.light !== 'string' || typeof rc.dark !== 'string') return false;
    if (!OKLCH.test(rc.light) || !OKLCH.test(rc.dark)) return false;
  }
  for (const s of color.scales as unknown[]) {
    if (!isObj(s) || !isObj(s.stops) || !isObj(s.anchor) || !isObj(s.on)) return false;
    for (const st of STOPS) if (typeof s.stops[String(st)] !== 'string' || typeof s.on[String(st)] !== 'string') return false;
  }
  if (!isObj(type) || !isObj(type.heading) || !isObj(type.body) || !isObj(type.mono) || !isObj(type.levels)) return false;
  for (const id of TYPE_LEVELS) if (!isObj((type.levels as Record<string, unknown>)[id])) return false;
  if (!isObj(space) || typeof space.base !== 'number') return false;
  if (!isObj(radius) || !isObj(shadow)) return false;
  return true;
}
