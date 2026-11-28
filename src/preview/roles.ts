import { ROLES } from '../spec/types.ts';
import type { ColorRole, Mode, RadiusKey } from '../spec/types.ts';

/**
 * Role annotations for preview elements. Each element gets a `data-roles` attribute such as
 * `bg:surface text:text-muted border:divider radius:card font:body size:sm`. They are read from the
 * classes the templates use (never from computed colours) or set explicitly in JSX.
 */

export interface ElementRoles {
  bg?: ColorRole | 'unknown';
  text?: ColorRole;
  border?: ColorRole;
  ring?: ColorRole;
  radius?: RadiusKey;
  font?: 'heading' | 'body' | 'mono';
  size?: string;
  shadow?: 'sm' | 'md' | 'lg';
  /** Set when the element draws a decorative line only (divider). */
  label?: string;
}

const ROLE_SET = new Set<string>(ROLES);
const SIZES = new Set(['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl', '5xl']);
const RADII = new Set(['card', 'button', 'input', 'badge', 'image']);

/** Component classes from preview.css and what they paint. */
const COMPONENT: Record<string, ElementRoles> = {
  'pv-btn': { radius: 'button', font: 'body', size: 'sm' },
  'pv-btn-primary': { bg: 'primary', text: 'on-primary' },
  'pv-btn-secondary': { bg: 'surface', text: 'text', border: 'border' },
  'pv-btn-ghost': { text: 'text' },
  'pv-btn-inverse': { bg: 'surface', text: 'text' },
  'pv-btn-destructive': { bg: 'error', text: 'on-error' },
  'pv-input': { bg: 'surface', text: 'text', border: 'border', radius: 'input', size: 'sm' },
  'pv-card': { bg: 'surface', border: 'divider', radius: 'card' },
  'pv-badge': { bg: 'surface-alt', text: 'text', radius: 'badge', size: 'xs' },
  'pv-badge-primary': { bg: 'primary', text: 'on-primary' },
  'pv-badge-accent': { bg: 'accent', text: 'on-accent' },
  'pv-badge-success': { bg: 'success', text: 'on-success' },
  'pv-badge-warning': { bg: 'warning', text: 'on-warning' },
  'pv-badge-error': { bg: 'error', text: 'on-error' },
  'pv-badge-info': { bg: 'info', text: 'on-info' },
  'pv-alert': { bg: 'unknown', text: 'text', radius: 'card' },
  'pv-check': { bg: 'surface', border: 'border', text: 'on-primary' },
  'pv-switch': { bg: 'surface-alt', border: 'border' },
  'pv-tabs': { bg: 'surface-alt', radius: 'button' },
  'pv-tab': { text: 'text-muted', radius: 'button' },
  'pv-link': { text: 'primary' },
  'pv-help': { text: 'text-muted', size: 'xs' },
  'pv-label': { text: 'text', size: 'sm' },
  'pv-section-label': { text: 'text-muted', size: 'xs' },
};

export function rolesFromClasses(className: string): ElementRoles {
  const out: ElementRoles = {};
  for (const cls of className.split(/\s+/).filter(Boolean)) {
    if (cls.includes(':')) continue; // variants (md:, hover:, dark:) are conditional; only plain classes are annotated
    if (COMPONENT[cls]) Object.assign(out, COMPONENT[cls]);
    let m: RegExpExecArray | null;
    if ((m = /^bg-([a-z-]+?)(\/\d+)?$/.exec(cls)) && ROLE_SET.has(m[1])) out.bg = m[2] ? 'unknown' : (m[1] as ColorRole);
    else if ((m = /^text-([a-z-]+?)(\/\d+)?$/.exec(cls))) {
      if (ROLE_SET.has(m[1]) && !m[2]) out.text = m[1] as ColorRole;
      else if (SIZES.has(m[1])) out.size = m[1];
    } else if ((m = /^(?:border|border-[trbl]|divide)-([a-z-]+?)(\/\d+)?$/.exec(cls)) && ROLE_SET.has(m[1]) && !m[2]) out.border = m[1] as ColorRole;
    else if ((m = /^rounded(?:-[a-z]+)?-([a-z]+)$/.exec(cls)) && RADII.has(m[1])) out.radius = m[1] as RadiusKey;
    else if ((m = /^font-(heading|body|mono)$/.exec(cls))) out.font = m[1] as ElementRoles['font'];
    else if ((m = /^elev-(sm|md|lg)$/.exec(cls))) out.shadow = m[1] as ElementRoles['shadow'];
  }
  return out;
}

const STYLE_ROLE = /(background(?:-color)?|color|border(?:-color)?)\s*:\s*var\(--color-([a-z-]+)\)/g;

export function rolesFromStyle(style: string): ElementRoles {
  const out: ElementRoles = {};
  if (/background(?:-color)?\s*:/.test(style) && !/var\(--color-/.test(style)) out.bg = 'unknown';
  for (const m of style.matchAll(STYLE_ROLE)) {
    if (!ROLE_SET.has(m[2])) continue;
    if (m[1].startsWith('background')) out.bg = m[2] as ColorRole;
    else if (m[1].startsWith('border')) out.border = m[2] as ColorRole;
    else out.text = m[2] as ColorRole;
  }
  return out;
}

export function encodeRoles(r: ElementRoles): string {
  return Object.entries(r).filter(([, v]) => v).map(([k, v]) => `${k}:${v}`).join(' ');
}

export function decodeRoles(s: string | null): ElementRoles {
  const out: Record<string, string> = {};
  for (const part of (s ?? '').split(/\s+/).filter(Boolean)) {
    const i = part.indexOf(':');
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out as ElementRoles;
}

/** Annotate every element under `root` (explicit data-roles written in JSX win over what is inferred). */
export function annotate(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const explicit = el.getAttribute('data-roles-set');
    const inferred = { ...rolesFromClasses(el.getAttribute('class') ?? ''), ...rolesFromStyle(el.getAttribute('style') ?? '') };
    const merged = explicit ? { ...inferred, ...decodeRoles(explicit) } : inferred;
    const enc = encodeRoles(merged);
    if (enc) { if (el.getAttribute('data-roles') !== enc) el.setAttribute('data-roles', enc); }
    else if (el.hasAttribute('data-roles')) el.removeAttribute('data-roles');
  });
}

/** Nearest value of a role slot on the element or its ancestors; stops at an `unknown` background. */
export function effective(el: Element, slot: 'bg' | 'text'): ColorRole | 'unknown' | undefined {
  for (let n: Element | null = el; n; n = n.parentElement) {
    const v = decodeRoles(n.getAttribute('data-roles'))[slot];
    if (v) return v as ColorRole | 'unknown';
  }
  return slot === 'bg' ? 'canvas' : 'text';
}

export type { Mode };
