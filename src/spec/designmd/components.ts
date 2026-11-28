import { toHex } from '../color.ts';
import { parseColor } from '../parseColor.ts';
import { ROLES } from '../types.ts';
import type { ColorRole, ComponentKind, ComponentSpec, RoleColor, TokenRef } from '../types.ts';
import { stripMd } from './markdown.ts';
import type { Section } from './markdown.ts';

const HEX = '#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\\w-])';
const FN = '(?:rgba?|hsla?|oklch|oklab)\\([^)]*\\)';
const COLOR = `(${HEX}|${FN})`;

function token(literal: string | undefined): TokenRef | undefined {
  if (!literal) return undefined;
  if (/^(transparent|none)$/i.test(literal)) return { value: 'transparent', literal };
  const p = parseColor(literal);
  if (!p.ok) return undefined;
  const q = parseColor(p.hex);
  return { value: q.ok ? q.value : p.value, literal };
}

function kindOf(name: string, purpose: string, hasLook: boolean, radius?: number): ComponentKind {
  const n = name.toLowerCase();
  if (/\bnav|navigation|menu|header\b/.test(n)) return 'nav';
  if (/\blink\b/.test(n)) return 'link';
  if (/\bbuttons?\b|\bbtn\b|\bcta\b/.test(n)) return 'button';
  if (/\binput|field|composer|textarea|select|search\b/.test(n)) return 'input';
  if (/\bavatar/.test(n)) return 'avatar';
  if (/\btag\b|\bbadge|\bchip|\blabel\b|\bpill\b/.test(n)) return 'badge';
  if (/\bcard|panel|tile|artifact|surface|stat\b/.test(n)) return 'card';
  const p = purpose.toLowerCase();
  if (/\bbutton|call-to-action|cta\b/.test(p)) return 'button';
  if (hasLook && (radius ?? 0) >= 8) return 'card';
  return 'other';
}

/** Read one `### Component` block: type, background, text, border, radius, padding, font and shadow. */
export function parseComponent(title: string, bodyLines: string[]): ComponentSpec {
  const source = [`### ${title}`, ...bodyLines].join('\n').trim();
  const body = bodyLines.join('\n');
  const purposeLine = /\*{0,2}Role:\*{0,2}\s*(.+)/i.exec(body)?.[1];
  const purpose = purposeLine ? stripMd(purposeLine) : undefined;
  const text = stripMd(body.replace(/\*{0,2}Role:\*{0,2}\s*.+/i, ''));
  const parts = title.split(/\s+[—–]\s+|\s+-\s+|:\s+/);
  const name = stripMd(title);
  const variant = parts.length > 1 ? stripMd(parts.slice(1).join(' ')).toLowerCase().split(/[\s,]+/)[0] : undefined;

  const c: ComponentSpec = { name, kind: 'other', variant, purpose, understood: false, source };

  const bg = new RegExp(`\\bbackground(?:-color)?\\s*:?\\s*(transparent|none|${COLOR.slice(1, -1)})`, 'i').exec(text)?.[1];
  if (bg) c.bg = token(bg);
  else if (/\bno background\b/i.test(text)) c.bg = { value: 'transparent', literal: 'none' };

  const fg = new RegExp(`\\btext(?:\\s+and\\s+\\w+)?(?:\\s+colou?r)?\\s*:?\\s*${COLOR}`, 'i').exec(text)?.[1];
  if (fg) c.text = token(fg);

  if (/\bno borders?\b|\bborder\s*:\s*none\b|\bno background or border\b/i.test(text)) c.border = { none: true };
  const bd = new RegExp(`\\bborder(?!-)\\s*:?\\s*(\\d+(?:\\.\\d+)?)px\\s*(?:solid|dashed|dotted)?\\s*${COLOR}?`, 'i').exec(text);
  if (bd) c.border = { width: Number(bd[1]), color: token(bd[2]) };

  const rad = /border-radius\s*:?\s*(\d+(?:\.\d+)?)px|\bradius\s*:?\s*(\d+(?:\.\d+)?)px|(\d+(?:\.\d+)?)px\s+(?:border-)?radius/i.exec(text);
  if (rad) c.radius = Number(rad[1] ?? rad[2] ?? rad[3]);
  else if (/\bno border-radius\b|\bsquare corners\b/i.test(text)) c.radius = 0;

  const pad = /\bpadding\s*:?\s*((?:\d+(?:\.\d+)?(?:px)?\s*){1,4})/i.exec(text)?.[1];
  if (pad) c.padding = pad.trim().replace(/(\d)(?!px|\d|\.)(\s|$)/g, '$1px$2').replace(/\b0px\b/g, '0');

  const font = /([A-Z][A-Za-z]+)\s+(\d+(?:\.\d+)?)px(?:\s+weight\s+(\d+))?/.exec(text);
  if (font) {
    c.fontName = font[1];
    c.fontSize = Number(font[2]);
    if (font[3]) c.fontWeight = Number(font[3]);
  } else {
    const w = /weight\s+(\d{3})/i.exec(text)?.[1];
    if (w) c.fontWeight = Number(w);
  }

  if (/\bno shadows?\b/i.test(text)) c.shadow = 'none';
  const sh = /(?:box-)?shadow\s*:\s*(.+?)(?=,\s*padding|\.\s|$)/i.exec(text.replace(/\n/g, ' '))?.[1];
  if (sh && /\d+px/.test(sh)) c.shadow = sh.trim();

  const looks = !!(c.bg || c.text || c.border || c.radius !== undefined || c.fontSize || c.shadow);
  c.kind = kindOf(name, purpose ?? '', looks, c.radius);
  c.understood = looks;
  return c;
}

const SECTION = /\bcomponents?\b/i;

export function parseComponents(sections: Section[]): ComponentSpec[] {
  const out: ComponentSpec[] = [];
  const walk = (s: Section) => {
    if (SECTION.test(s.title)) {
      for (const child of s.children) out.push(parseComponent(child.title, [...child.body, ...child.children.flatMap((g) => g.body)]));
      return;
    }
    s.children.forEach(walk);
  };
  sections.forEach(walk);
  return out;
}

/* ---- resolving literals to roles ---- */

type Slot = 'bg' | 'text' | 'border';
const PREFS: Record<ComponentKind, Record<Slot, ColorRole[]>> = {
  button: { bg: ['primary', 'accent', 'error', 'success', 'surface', 'surface-alt', 'canvas', 'text'], text: ['on-primary', 'on-accent', 'text', 'text-muted'], border: ['border', 'divider', 'primary', 'on-primary', 'text'] },
  card: { bg: ['surface', 'surface-alt', 'accent', 'canvas', 'primary'], text: ['text', 'on-accent', 'text-muted'], border: ['divider', 'border'] },
  input: { bg: ['surface', 'canvas', 'surface-alt'], text: ['text', 'text-subtle', 'text-muted'], border: ['border', 'divider'] },
  badge: { bg: ['surface-alt', 'accent', 'surface', 'primary'], text: ['text', 'text-subtle', 'text-muted', 'on-accent'], border: ['divider', 'border'] },
  nav: { bg: ['canvas', 'surface'], text: ['text', 'text-muted'], border: ['divider', 'border'] },
  link: { bg: ['canvas'], text: ['text', 'primary', 'text-muted'], border: ['divider'] },
  avatar: { bg: ['accent', 'surface-alt'], text: ['on-accent', 'text'], border: ['divider'] },
  other: { bg: ['surface', 'canvas', 'surface-alt', 'primary', 'accent'], text: ['text', 'text-muted'], border: ['divider', 'border'] },
};

/** Attach the role whose light value equals each colour, preferring the roles that make sense for the slot. */
export function resolveComponents(list: ComponentSpec[], roles: Record<ColorRole, RoleColor>): ComponentSpec[] {
  const hexOf = (r: ColorRole) => toHex(roles[r].light);
  const resolve = (t: TokenRef | undefined, kind: ComponentKind, slot: Slot): TokenRef | undefined => {
    if (!t || t.value === 'transparent') return t;
    const hex = toHex(t.value);
    const role = [...PREFS[kind][slot], ...ROLES].find((r) => hexOf(r) === hex);
    return role ? { ...t, role } : t;
  };
  return list.map((c) => ({
    ...c,
    bg: resolve(c.bg, c.kind, 'bg'),
    text: resolve(c.text, c.kind, 'text'),
    border: c.border ? { ...c.border, color: resolve(c.border.color, c.kind, 'border') } : undefined,
  }));
}
