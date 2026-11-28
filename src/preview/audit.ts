import { contrast } from '../spec/color.ts';
import { REQUIREMENTS } from '../spec/contrast.ts';
import type { ColorRole, DesignSpec, Mode } from '../spec/types.ts';
import type { AuditGroup, InspectInfo, InspectItem } from './protocol.ts';
import { decodeRoles, effective } from './roles.ts';

export interface Mark {
  n: number;
  groupId: string;
  el: HTMLElement;
}

const TEXT_LIKE = new Set<string>(['text', 'text-muted', 'on-primary', 'on-accent', 'on-success', 'on-warning', 'on-error', 'on-info']);
const COLORED_TEXT = new Set<string>(['primary', 'accent', 'success', 'warning', 'error', 'info']);

/** The contrast a text pair must reach: the PRD table first, then sensible defaults for pairs it does not list. */
export function requiredFor(fg: ColorRole, bg: ColorRole): number | undefined {
  const hit = REQUIREMENTS.find((r) => r.fg === fg && r.bg === bg);
  if (hit) return hit.min;
  if (TEXT_LIKE.has(fg)) return 4.5;
  if (fg === 'text-subtle') return 3;
  if (COLORED_TEXT.has(fg)) return 3;
  return undefined;
}

const hasOwnText = (el: Element) => Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim().length > 0);

function visible(el: HTMLElement): boolean {
  if (el.closest('[aria-hidden="true"], [inert]')) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  return getComputedStyle(el).visibility !== 'hidden';
}

export function runAudit(root: HTMLElement, spec: DesignSpec, mode: Mode): { groups: AuditGroup[]; marks: Mark[] } {
  const roles = spec.color.roles;
  const groups = new Map<string, AuditGroup>();
  const marks: Mark[] = [];
  const note = (kind: AuditGroup['kind'], fg: ColorRole, bg: ColorRole, required: number, el: HTMLElement) => {
    const ratio = contrast(roles[fg][mode], roles[bg][mode]);
    if (ratio >= required - 1e-9) return;
    const id = `${kind}|${fg}|${bg}`;
    let g = groups.get(id);
    if (!g) { g = { id, n: groups.size + 1, kind, fg, bg, ratio, required, count: 0, mode }; groups.set(id, g); }
    g.count++;
    marks.push({ n: g.n, groupId: id, el });
  };

  root.querySelectorAll<HTMLElement>('*').forEach((el) => {
    if (el.matches('script, style, svg *, [data-state="disabled"], :disabled') || !visible(el)) return;
    const own = decodeRoles(el.getAttribute('data-roles'));
    if (hasOwnText(el)) {
      const fg = effective(el, 'text');
      const bg = effective(el, 'bg');
      if (fg && fg !== 'unknown' && bg && bg !== 'unknown' && fg !== bg) {
        const need = requiredFor(fg, bg);
        if (need !== undefined) note('text', fg, bg, need, el);
      }
    }
    // Non-text: control boundaries and focus rings need 3:1 against what they sit on.
    if (own.border === 'border' && parseFloat(getComputedStyle(el).borderTopWidth) > 0) {
      const bg = el.parentElement ? effective(el.parentElement, 'bg') : 'canvas';
      if (bg && bg !== 'unknown') note('border', 'border', bg, 3, el);
    }
    if (el.getAttribute('data-state') === 'focus') {
      const bg = el.parentElement ? effective(el.parentElement, 'bg') : 'canvas';
      if (bg && bg !== 'unknown') note('ring', 'focus-ring', bg, 3, el);
    }
  });
  return { groups: [...groups.values()], marks };
}

/** What the clicked element is made of, read from `data-roles` on it and its ancestors. */
export function inspectElement(el: Element, x: number, y: number): InspectInfo {
  const items: InspectItem[] = [];
  const nearest = (slot: keyof ReturnType<typeof decodeRoles>) => {
    for (let n: Element | null = el; n; n = n.parentElement) {
      const v = decodeRoles(n.getAttribute('data-roles'))[slot];
      if (v && v !== 'unknown') return v as string;
    }
    return undefined;
  };
  const bg = nearest('bg');
  const text = nearest('text') ?? 'text';
  const own = decodeRoles(el.getAttribute('data-roles'));
  const border = own.border;
  const radius = nearest('radius');
  const font = nearest('font') ?? 'body';
  const size = nearest('size');
  const shadow = nearest('shadow');
  items.push({ kind: 'bg', token: bg ?? 'canvas' }, { kind: 'text', token: text });
  if (border) items.push({ kind: 'border', token: border });
  if (radius) items.push({ kind: 'radius', token: radius });
  items.push({ kind: 'font', token: font, extra: size ?? 'base' });
  if (shadow) items.push({ kind: 'shadow', token: shadow });
  return { tag: el.tagName.toLowerCase(), x, y, items };
}
