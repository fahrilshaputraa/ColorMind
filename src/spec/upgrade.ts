import { ROLES } from './types.ts';
import type { ColorRole, RoleColor, Scale } from './types.ts';

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

/**
 * Specs saved by earlier builds may lack roles added later (`divider`). Fill them from the scales
 * the spec already carries, so stored specs and old share links keep working.
 */
export function upgradeSpec(x: unknown): unknown {
  if (!isObj(x) || x.version !== 2 || !isObj(x.color)) return x;
  const color = x.color as Record<string, unknown>;
  const roles = color.roles as Record<string, RoleColor | undefined> | undefined;
  const scales = color.scales as Scale[] | undefined;
  if (!roles || !Array.isArray(scales)) return x;
  const neutral = scales.find((s) => s.id === 'neutral');
  if (!neutral) return x;
  const patched: Record<string, RoleColor | undefined> = { ...roles };
  let changed = false;
  for (const role of ROLES) {
    if (patched[role]) continue;
    if (role === 'divider') {
      patched.divider = { light: neutral.stops[200], dark: neutral.stops[800], source: 'generated', locked: false };
      changed = true;
    }
  }
  return changed ? { ...x, color: { ...color, roles: patched as Record<ColorRole, RoleColor> } } : x;
}
