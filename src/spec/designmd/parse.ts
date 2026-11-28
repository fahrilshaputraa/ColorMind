import { BUNDLED_FONT_LIST } from '../../constants/fontList.ts';
import { parseColor } from '../parseColor.ts';
import type { ColorRole, FontCategory, FontRef, Mode, RadiusKey, TypeLevel, TypeLevelId } from '../types.ts';
import { TYPE_LEVELS } from '../types.ts';
import { parseComponents } from './components.ts';
import { parseDocument, readTables, splitFences, stripMd } from './markdown.ts';
import { extractRules } from './rules.ts';
import type { Section, Table } from './markdown.ts';
import { confidenceOf, exactRole, guessRole } from './roleGuess.ts';
import type { Confidence } from './roleGuess.ts';
import { encodePassthrough, hasContent } from './types.ts';
import type { Anchor, ImportColor, ImportFont, ImportRadius, ImportResult, SectionKind } from './types.ts';

/* ---------- colour literals ---------- */

export const COLOR_LITERAL =
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])|\b(?:rgba?|hsla?|oklch|oklab)\(\s*[^)]*\)/g;
const HSL_TRIPLET = /^\s*(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%\s*$/;

interface Literal { raw: string; start: number; end: number }

export function findLiterals(text: string): Literal[] {
  return [...text.matchAll(COLOR_LITERAL)].map((m) => ({ raw: m[0], start: m.index!, end: m.index! + m[0].length }));
}

const clean = (s: string) =>
  stripMd(s.replace(/^[\s>*+-]+/, '').replace(/[()[\]:=|]+/g, ' ').replace(/[—–]/g, ' '))
    .replace(/^[\s,;.-]+|[\s,;.-]+$/g, '');

/* ---------- section classification ---------- */

const KIND_RULES: { kind: SectionKind; re: RegExp }[] = [
  { kind: 'radius', re: /radius|radii|corner|rounding|rounded|\bshapes?\b/i },
  { kind: 'shadow', re: /shadow|elevation/i },
  { kind: 'typography', re: /typograph|fonts?\b|typefaces?|type (?:scale|system)|\btype\b/i },
  { kind: 'color', re: /colou?rs?\b|palette|surfaces?\b|swatch/i },
  { kind: 'spacing', re: /spacing|layout|\bgrid\b|\bspace\b|density|rhythm/i },
];
const ALL_KINDS: SectionKind[] = ['color', 'typography', 'spacing', 'radius', 'shadow'];

export function classify(title: string): SectionKind[] {
  if (/tokens?|variables|\bcss\b|theme\b|design system$/i.test(title) && !/do'?s|don'?t/i.test(title)) {
    const direct = KIND_RULES.filter((r) => r.re.test(title)).map((r) => r.kind);
    return direct.length ? direct : ALL_KINDS;
  }
  return KIND_RULES.filter((r) => r.re.test(title)).map((r) => r.kind);
}

/* ---------- accumulator ---------- */

interface Raw {
  name: string;
  literal: string;
  desc: string;
  mode: Mode;
  exact?: boolean;
}

interface Acc {
  colors: Raw[];
  seen: Set<string>;
  fonts: ImportFont[];
  radius: ImportRadius[];
  spacing?: { base: number; confidence: Confidence };
  baseSize?: number;
  ratio?: number;
  levels: Partial<Record<TypeLevelId, TypeLevel>>;
  headingWeight?: number;
  shadows: string[];
  theme: Mode;
}

const px = (s: string): number | null => {
  const m = /(-?\d+(?:\.\d+)?)\s*(px|rem|em)?/i.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  return m[2] && m[2].toLowerCase() !== 'px' ? n * 16 : n;
};

/* ---------- colours ---------- */

function toValue(raw: string): string | null {
  const t = HSL_TRIPLET.exec(raw);
  const r = parseColor(t ? `hsl(${t[1]}, ${t[2]}%, ${t[3]}%)` : raw);
  if (!r.ok) return null;
  // Colours live on screens as 8-bit sRGB; quantising here keeps import -> export -> import exact.
  const q = parseColor(r.hex);
  return q.ok ? q.value : r.value;
}

function declSelectorMode(selector: string, inherited: Mode): Mode {
  if (/\.dark|dark|prefers-color-scheme:\s*dark/i.test(selector)) return 'dark';
  if (/:root|\.light|light/i.test(selector)) return 'light';
  return inherited;
}

function fenceColors(lines: string[], mode: Mode, out: Raw[]) {
  const text = lines.join('\n');
  const blocks = [...text.matchAll(/([^{}]*)\{([^{}]*)\}/g)];
  const scan = (body: string, m: Mode) => {
    for (const d of body.matchAll(/(--?[\w-]+|[A-Za-z][\w-]*)\s*:\s*([^;\n]+);?/g)) {
      const name = d[1].replace(/^--(color-)?/, '');
      const value = d[2].trim().replace(/!important$/, '').trim();
      if (/^--(font|radius|spacing|shadow|text|leading|tracking|ease)/.test(name)) continue;
      const lit = findLiterals(value)[0]?.raw ?? (HSL_TRIPLET.test(value) ? value : /^[a-z]+$/i.test(value) && parseColor(value).ok ? value : null);
      if (lit) out.push({ name, literal: lit, desc: '', mode: m, exact: true });
    }
  };
  if (blocks.length) blocks.forEach((b) => scan(b[2], declSelectorMode(b[1], mode)));
  else scan(text, mode);
}

function tableColors(t: Table, mode: Mode, out: Raw[]) {
  const h = t.headers.map((x) => x.toLowerCase());
  const idx = (re: RegExp) => h.findIndex((x) => re.test(x));
  const nameCol = idx(/^(name|color|colour|token|swatch|label)$/) >= 0 ? idx(/^(name|color|colour|token|swatch|label)$/) : 0;
  const roleCol = idx(/role|usage|use|purpose|description|used for|notes?/);
  const lightCol = idx(/^light/);
  const darkCol = idx(/^dark/);
  for (const row of t.rows) {
    const name = clean(row[nameCol] ?? '');
    const desc = roleCol >= 0 ? stripMd(row[roleCol] ?? '') : row.filter((_, i) => i !== nameCol).map(stripMd).join(' ');
    const roleCell = roleCol >= 0 ? row[roleCol] ?? '' : '';
    const push = (cell: string | undefined, m: Mode) => {
      const lit = cell ? findLiterals(cell)[0]?.raw ?? (HSL_TRIPLET.test(cell.replace(/`/g, '')) ? cell.replace(/`/g, '') : null) : null;
      if (lit) out.push({ name, literal: lit, desc: roleCell || desc, mode: m });
    };
    if (lightCol >= 0 || darkCol >= 0) {
      if (lightCol >= 0) push(row[lightCol], 'light');
      if (darkCol >= 0) push(row[darkCol], 'dark');
      continue;
    }
    const valueCol = idx(/^(value|hex|code|colou?r value|rgb)$/);
    const cell = valueCol >= 0 ? row[valueCol] : row.find((c, i) => i !== nameCol && findLiterals(c).length > 0) ?? row[nameCol];
    push(cell, mode);
  }
}

function lineColors(text: string, mode: Mode, out: Raw[]) {
  const lits = findLiterals(text);
  if (lits.length === 0) return;
  lits.forEach((lit, i) => {
    const prevEnd = i > 0 ? lits[i - 1].end : 0;
    const nextStart = i + 1 < lits.length ? lits[i + 1].start : text.length;
    const pre = text.slice(prevEnd, lit.start);
    const post = text.slice(lit.end, nextStart);
    let name = clean(pre);
    let desc = post;
    if (lits.length > 1) {
      const words = name.split(' ');
      name = words.slice(-3).join(' ');
      desc = words.slice(0, -3).join(' ') + ' ' + post;
    } else if (!name) {
      const parts = clean(post).split(/\s+[—–-]\s+|,\s+/);
      name = parts[0];
      desc = parts.slice(1).join(', ');
    } else if (/^\s*[:=]?\s*$/.test(post)) {
      desc = '';
    }
    out.push({ name: clean(name), literal: lit.raw, desc: clean(desc), mode });
  });
}

function sectionText(s: Section): { own: string[]; kids: Section[] } {
  return { own: s.body, kids: s.children };
}

function collectColors(sec: Section, mode: Mode, out: Raw[]) {
  const m: Mode = /\bdark\b/i.test(sec.title) ? 'dark' : /\blight\b/i.test(sec.title) ? 'light' : mode;
  const { own, kids } = sectionText(sec);
  const { tables, used } = readTables(own);
  tables.forEach((t) => tableColors(t, m, out));
  const rest = own.filter((_, i) => !used.has(i));
  const { prose, fences } = splitFences(rest);
  fences.forEach((f) => fenceColors(f.lines, m, out));
  prose.forEach((p) => lineColors(p.text, m, out));
  kids.forEach((k) => collectColors(k, m, out));
}

/* ---------- fonts ---------- */

const BUNDLED = new Map(BUNDLED_FONT_LIST.map((f) => [f.name.toLowerCase(), f]));
const GENERIC = /^(serif|sans-serif|monospace|ui-serif|ui-sans-serif|ui-monospace|system-ui|cursive|fantasy|inherit|initial)$/i;

function categoryGuess(text: string, fallback: FontCategory = 'sans-serif'): FontCategory {
  if (/mono|code/i.test(text)) return 'monospace';
  if (/\bserif\b/i.test(text) && !/sans/i.test(text)) return 'serif';
  if (/script|handwrit/i.test(text)) return 'handwriting';
  if (/display/i.test(text) && !/body/i.test(text)) return 'display';
  return fallback;
}

function slotOf(text: string): ImportFont['slot'] | null {
  if (/\b(mono|monospace|code|terminal)\b/i.test(text)) return 'mono';
  if (/\b(body|text|ui|paragraph|copy|navigation|interface|labels?)\b/i.test(text)) return 'body';
  if (/\b(head(?:ing|ings|line|lines|s)?|display|titles?|h1|h2)\b/i.test(text)) return 'heading';
  if (/\bsans\b/i.test(text)) return 'body';
  if (/\bserif\b/i.test(text)) return 'heading';
  return null;
}

function fontFromName(name: string, slot: ImportFont['slot'], extra: string, substitutes: string[]): ImportFont | null {
  const n = name.replace(/["'`]/g, '').replace(/\s+\d+(?:\.\d+)?\s*(px|rem|pt)$/i, '').trim();
  if (!n || GENERIC.test(n) || n.length > 40 || /^(none|n\/a|tbd)$/i.test(n)) return null;
  const direct = BUNDLED.get(n.toLowerCase());
  if (direct) return { slot, font: { name: direct.name, category: direct.category as FontCategory }, confidence: 'high' };
  for (const s of substitutes) {
    const sub = BUNDLED.get(s.toLowerCase());
    if (sub) return { slot, font: { name: sub.name, category: sub.category as FontCategory, original: n }, confidence: 'high' };
  }
  return { slot, font: { name: n, category: categoryGuess(`${n} ${extra}`, slot === 'mono' ? 'monospace' : slot === 'heading' ? 'serif' : 'sans-serif') }, confidence: 'guess' };
}

const NOT_FONT_HEAD = /scale|hierarchy|sizes?|tokens?|weights?|line height|letter|usage|pairing/i;

function setFont(acc: Acc, f: ImportFont | null) {
  if (f && !acc.fonts.some((x) => x.slot === f.slot)) acc.fonts.push(f);
}

function collectTypography(sec: Section, acc: Acc) {
  const text = [sec.title, ...sec.body].join('\n');
  const { tables, used } = readTables(sec.body);
  const rest = sec.body.filter((_, i) => !used.has(i));
  const { prose, fences } = splitFences(rest);

  // Font blocks: "### Signifier - Display and headline serif - ..." with bullets underneath.
  if (sec.level >= 3 || /font|typeface/i.test(sec.title)) {
    const parts = sec.title.split(/\s+[—–-]\s+|:\s+/);
    if (parts.length >= 1 && !NOT_FONT_HEAD.test(parts[0]) && sec.level >= 3) {
      const info = prose.map((p) => p.text).join('\n');
      const slot = slotOf(parts[1] ?? '') ?? slotOf(info) ?? (acc.fonts.some((f) => f.slot === 'heading') ? 'body' : 'heading');
      const sub = /substitutes?\s*:?\*{0,2}\s*:?\s*(.+)/i.exec(info.replace(/\*\*/g, ''))?.[1] ?? '';
      const subs = sub.split(/,|\bor\b/).map((x) => x.replace(/\(.*?\)/g, '').replace(/[`*]/g, '').trim()).filter(Boolean);
      const f = fontFromName(stripMd(parts[0]), slot, `${parts.slice(1).join(' ')} ${info}`, subs);
      if (f) {
        const w = /weights?\s*:?\*{0,2}\s*:?\s*([\d,\s/]+)/i.exec(info.replace(/\*\*/g, ''));
        if (w) f.weights = w[1].split(/[,\s/]+/).map(Number).filter((n) => n >= 100 && n <= 900);
        setFont(acc, f);
        if (f.slot === 'heading' && f.weights?.length) {
          const ok = f.weights.filter((n) => n <= 700);
          acc.headingWeight = ok.length ? Math.max(...ok) : f.weights[0];
        }
      }
    }
  }

  // key: value lines such as "- heading font: Playfair Display" or "**Base size:** 16px".
  for (const p of prose) {
    const line = p.text.replace(/^[\s>*+-]+/, '');
    const kv = /^\**([\w\s/-]+?)\**\s*:\**\s*(.+)$/.exec(line);
    if (!kv) continue;
    const key = kv[1].trim().toLowerCase();
    const val = stripMd(kv[2]);
    if (/base[\s-](font[\s-])?size|root[\s-]size/.test(key)) { const n = px(val); if (n && n >= 10 && n <= 28) acc.baseSize = n; continue; }
    if (/(scale )?ratio/.test(key)) { const n = Number(/\d+(?:\.\d+)?/.exec(val)?.[0]); if (n > 1 && n < 2) acc.ratio = n; continue; }
    if (/heading weight/.test(key)) { const n = Number(/\d+/.exec(val)?.[0]); if (n >= 100 && n <= 900) acc.headingWeight = n; continue; }
    if (/font|typeface|family|^(heading|headline|display|title|body|text|mono|code|sans|serif)$/.test(key) || /^(headline|heading|body|display|mono|code)[ -]?(font|family)?$/.test(key)) {
      const slot = slotOf(key);
      if (!slot || /\b(weights?|sizes?|line[- ]height|letter|substitute)\b/.test(key)) continue;
      const name = val.split(/[,(]/)[0];
      setFont(acc, fontFromName(name, slot, `${key} ${val}`, []));
    }
  }
  // CSS variables in code fences.
  for (const f of fences) {
    for (const d of f.lines.join('\n').matchAll(/--font-([\w-]+)\s*:\s*([^;\n]+)/g)) {
      const slot = slotOf(d[1]);
      if (slot) setFont(acc, fontFromName(d[2].split(',')[0], slot, d[1], []));
    }
    for (const d of f.lines.join('\n').matchAll(/--(text|font-size)-?(xs|sm|base|lg|xl|2xl|3xl|4xl)\s*:\s*([^;\n]+)/g)) {
      const n = px(d[3]);
      if (n && d[2] === 'base') acc.baseSize = n;
    }
  }
  // Tables: type scale (our own level ids) or font/usage tables.
  for (const t of tables) {
    const h = t.headers.map((x) => x.toLowerCase());
    const col = (re: RegExp) => h.findIndex((x) => re.test(x));
    const roleCol = col(/^(role|level|name|style)$/);
    const sizeCol = col(/size/);
    if (roleCol >= 0 && sizeCol >= 0) {
      const lh = col(/line/);
      const ls = col(/letter|track/);
      const wt = col(/weight/);
      for (const row of t.rows) {
        const id = stripMd(row[roleCol] ?? '').toLowerCase();
        const size = px(row[sizeCol] ?? '');
        if ((TYPE_LEVELS as string[]).includes(id) && size) {
          acc.levels[id as TypeLevelId] = {
            size,
            lineHeight: lh >= 0 ? Number(/-?\d+(?:\.\d+)?/.exec(row[lh] ?? '')?.[0] ?? 1.5) : 1.5,
            tracking: ls >= 0 ? Number(/-?\d+(?:\.\d+)?/.exec(row[ls] ?? '')?.[0] ?? 0) : 0,
            weight: wt >= 0 ? Number(/\d+/.exec(row[wt] ?? '')?.[0] ?? 400) : 400,
          };
        } else if (/^(body|base|paragraph)$/.test(id) && size && size >= 10 && size <= 28 && !acc.baseSize) {
          acc.baseSize = size;
        }
      }
      continue;
    }
    const fontCol = col(/font|family|typeface/);
    const useCol = col(/usage|use|role|purpose|used/);
    if (fontCol >= 0) {
      for (const row of t.rows) {
        const slot = slotOf(`${row[useCol] ?? ''} ${row[0] ?? ''}`);
        if (slot) setFont(acc, fontFromName(stripMd(row[fontCol] ?? '').split(',')[0], slot, row.join(' '), []));
      }
    }
  }
  if (!acc.fonts.length && text) {
    // Prose such as "Headlines use Playfair Display; body copy is set in Inter."
    scanProseFonts(text, acc);
  }
  sec.children.forEach((c) => collectTypography(c, acc));
}

/** The slot keyword closest before the font name wins: "Headlines are set in X, and body copy in Y". */
function slotBefore(pre: string): ImportFont['slot'] | null {
  const find = (re: RegExp) => { let last = -1; for (const m of pre.matchAll(re)) last = m.index!; return last; };
  const hits: [ImportFont['slot'], number][] = [
    ['heading', find(/\b(headings?|headlines?|titles?|display|h1|h2)\b/gi)],
    ['body', find(/\b(body|text|paragraphs?|copy|ui|interface)\b/gi)],
    ['mono', find(/\b(mono|monospace|code|terminal)\b/gi)],
  ];
  const best = hits.sort((a, b) => b[1] - a[1])[0];
  return best[1] >= 0 ? best[0] : null;
}

function scanProseFonts(text: string, acc: Acc) {
  const sentences = text.split(/(?<=[.!?\n])\s+/);
  for (const s of sentences) {
    for (const f of BUNDLED_FONT_LIST) {
      const at = s.toLowerCase().indexOf(f.name.toLowerCase());
      if (at < 0) continue;
      const slot = slotBefore(s.slice(Math.max(0, at - 60), at)) ?? slotOf(s.slice(at + f.name.length, at + f.name.length + 30)) ?? (f.category === 'monospace' ? 'mono' : null);
      if (slot) setFont(acc, { slot, font: { name: f.name, category: f.category as FontCategory }, confidence: 'guess' });
    }
  }
}

/* ---------- radius, spacing, shadow ---------- */

function radiusKey(name: string): RadiusKey | null {
  const n = name.toLowerCase();
  if (/^cards?$|^card[- ]?radius$/.test(n)) return 'card';
  if (/button|btn|cta/.test(n)) return 'button';
  if (/input|field|form|select/.test(n)) return 'input';
  if (/badge|tag|chip|pill/.test(n)) return 'badge';
  if (/image|media|photo|avatar|thumbnail/.test(n)) return 'image';
  if (/card|panel|container|modal|dialog/.test(n)) return 'card';
  return null;
}

function setRadius(acc: Acc, name: string, valueText: string, confidence: Confidence) {
  const key = radiusKey(name);
  let v = /full|pill|round(ed)?$|infinity/i.test(valueText) && !/\d/.test(valueText) ? 9999 : px(valueText);
  if (!key || v === null || v < 0) return;
  if (v >= 999) v = 999;
  const existing = acc.radius.find((r) => r.key === key);
  const exactName = /^(cards?|buttons?|inputs?|badges?|images?)$/i.test(name.trim());
  if (existing) {
    if (existing.confidence === 'high' || !exactName) return;
    acc.radius.splice(acc.radius.indexOf(existing), 1);
  }
  acc.radius.push({ key, value: v, name, confidence: exactName ? 'high' : confidence });
}

function collectRadius(sec: Section, acc: Acc) {
  const { tables, used } = readTables(sec.body);
  tables.forEach((t) => t.rows.forEach((r) => { if (r.length >= 2) setRadius(acc, stripMd(r[0]), r[1], 'guess'); }));
  const rest = sec.body.filter((_, i) => !used.has(i));
  const { prose, fences } = splitFences(rest);
  for (const p of prose) {
    const line = p.text.replace(/^[\s>*+-]+/, '');
    const kv = /^\**([\w\s/-]+?)\**\s*[:=]\**\s*(.+)$/.exec(line);
    if (kv) setRadius(acc, stripMd(kv[1]), stripMd(kv[2]), 'guess');
  }
  for (const f of fences) for (const d of f.lines.join('\n').matchAll(/--radius-?([\w-]*)\s*:\s*([^;\n]+)/g)) setRadius(acc, d[1] || 'card', d[2], 'guess');
  sec.children.forEach((c) => collectRadius(c, acc));
}

function collectSpacing(sec: Section, acc: Acc) {
  const text = sec.body.join('\n');
  const patterns = [
    /base\s*(?:spacing\s*)?unit\**\s*[:=]?\**\s*(\d+(?:\.\d+)?)\s*px/i,
    /--spacing\s*:\s*(\d+(?:\.\d+)?)\s*px/i,
    /spacing\s*(?:base|unit)\**\s*[:=]?\**\s*(\d+(?:\.\d+)?)\s*px/i,
    /(\d+(?:\.\d+)?)\s*px\s*(?:base\s*)?(?:grid|unit|baseline)/i,
  ];
  for (const re of patterns) {
    const m = re.exec(text);
    if (m) {
      const n = Number(m[1]);
      if (n >= 2 && n <= 16 && !acc.spacing) acc.spacing = { base: n, confidence: 'high' };
      break;
    }
  }
  sec.children.filter((c) => !classify(c.title).includes('radius') && !classify(c.title).includes('shadow')).forEach((c) => collectSpacing(c, acc));
}

function blurOf(s: string): number {
  return Math.max(0, ...s.split(/,(?![^()]*\))/).map((layer) => {
    const head = layer.split(/rgba?\(|oklab\(|oklch\(|hsla?\(|#/i)[0].trim() || layer.replace(/(rgba?|oklab|oklch|hsla?)\([^)]*\)|#\w+/gi, '');
    const nums = [...head.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    return nums[2] ?? 0;
  }));
}

function collectShadows(sec: Section, acc: Acc) {
  const { prose, fences } = splitFences(sec.body);
  const found: string[] = [];
  for (const p of prose) {
    for (const m of p.text.matchAll(/`([^`]+)`/g)) {
      if (/\d+px/.test(m[1]) && /(rgba?|oklab|oklch|hsla?|#)/i.test(m[1]) || m[1].trim() === 'none') found.push(m[1].trim());
    }
    const bs = /box-shadow\s*:\s*([^;]+)/i.exec(p.text);
    if (bs) found.push(bs[1].trim());
  }
  for (const f of fences) for (const d of f.lines.join('\n').matchAll(/--shadow-?[\w-]*\s*:\s*([^;\n]+)/g)) found.push(d[1].trim());
  for (const s of found) if (!acc.shadows.includes(s)) acc.shadows.push(s);
  sec.children.forEach((c) => collectShadows(c, acc));
}

/* ---------- prose fallback ---------- */

function scanProse(text: string, acc: Acc, rawColors: Raw[]) {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/);
  for (const s of sentences) lineColors(s, acc.theme, rawColors);
  scanProseFonts(text, acc);
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    const v = /(\d+(?:\.\d+)?)\s*px\s*(?:corner\s*)?(?:border[- ])?radius|(?:rounded|round)\s*(?:corners?)?\s*(?:of\s*)?(\d+(?:\.\d+)?)\s*px/i.exec(sentence);
    if (!v) continue;
    for (const subj of sentence.matchAll(/\b(cards?|buttons?|inputs?|badges?|images?)\b/gi)) setRadius(acc, subj[1], `${v[1] ?? v[2]}px`, 'guess');
  }
  const sp = /(\d+(?:\.\d+)?)\s*px\s*(?:base\s*)?(?:grid|spacing unit|base unit)|base\s*(?:spacing\s*)?unit[^\d]{0,12}(\d+(?:\.\d+)?)\s*px/i.exec(text);
  if (sp && !acc.spacing) acc.spacing = { base: Number(sp[1] ?? sp[2]), confidence: 'guess' };
}

/* ---------- main ---------- */

let counter = 0;

function finishColors(raws: Raw[], proseOnly: boolean): ImportColor[] {
  const items: ImportColor[] = [];
  for (const r of raws) {
    const value = toValue(r.literal);
    if (!value) continue;
    const g = guessRole(r.name, r.desc);
    const auto = /\(auto\)|\*auto\*|\bauto-generated\b/i.test(r.desc);
    const explicit = /`([a-z-]+)`/.exec(r.desc)?.[1];
    let role = g.role;
    let score = g.score;
    if (explicit === 'custom') { role = null; score = 10; }
    else if (explicit === 'brand') { role = null; score = 10; }
    else if (explicit && exactRole(explicit)) { role = exactRole(explicit); score = 100; }
    if (proseOnly) score = Math.min(score, 4.5);
    items.push({
      id: `c${++counter}`,
      name: r.name || r.literal,
      raw: r.literal,
      value,
      hex: '',
      mode: r.mode,
      role,
      confidence: confidenceOf(score),
      score,
      auto,
      brand: explicit === 'brand' || undefined,
      hint: r.desc || undefined,
    });
    if (g.onTarget && !explicit) (items[items.length - 1] as ImportColor & { _on?: string })._on = g.onTarget;
  }
  // "text on peach": resolve against the colour whose name contains that word.
  for (const it of items as (ImportColor & { _on?: string })[]) {
    if (!it._on) continue;
    const target = items.find((o) => o !== it && o.mode === it.mode && new RegExp(`\\b${it._on}\\b`, 'i').test(o.name));
    const tr = target?.role;
    if (tr && !tr.startsWith('on-') && (tr === 'primary' || tr === 'accent' || tr === 'success' || tr === 'warning' || tr === 'error' || tr === 'info')) {
      it.role = `on-${tr}` as ColorRole;
      it.confidence = 'high';
      it.score = 8;
    } else {
      it.score = 2;
      it.confidence = 'guess';
    }
    delete it._on;
  }
  // One colour per role and mode: the strongest keeps it, the others stay as custom colours.
  const best = new Map<string, ImportColor>();
  for (const it of items) {
    if (!it.role) continue;
    const k = `${it.mode}|${it.role}`;
    const cur = best.get(k);
    if (!cur || it.score > cur.score) best.set(k, it);
  }
  for (const it of items) if (it.role && best.get(`${it.mode}|${it.role}`) !== it) it.duplicate = true;
  for (const it of items) it.hex = it.value;
  return items;
}

const THEME_RE = /\*{0,2}theme\*{0,2}\s*:\s*\**\s*(light|dark)/i;

export function parseDesignMd(md: string): ImportResult {
  counter = 0;
  const doc = parseDocument(md);
  const acc: Acc = { colors: [], seen: new Set(), fonts: [], radius: [], levels: {}, shadows: [], theme: 'light' };
  const theme = THEME_RE.exec(md)?.[1]?.toLowerCase();
  if (theme === 'dark') acc.theme = 'dark';

  const passthrough: string[] = [];
  const recognized: ImportResult['recognized'] = [];
  const seenValues = new Set<string>();
  let anchor: Anchor = 'start';

  // Preamble: anything that is not the theme line travels with the file.
  const pre = doc.preamble.filter((l) => !THEME_RE.test(l)).join('\n').trim();
  if (pre) passthrough.push(encodePassthrough('start', pre));

  const ANCHOR_OF: Record<SectionKind, Anchor> = { color: 'colors', typography: 'typography', spacing: 'spacing', radius: 'spacing', shadow: 'elevation' };

  for (const sec of doc.sections) {
    const kinds = classify(sec.title);
    let used = false;
    const before = { c: acc.colors.length, f: acc.fonts.length, r: acc.radius.length, s: !!acc.spacing, sh: acc.shadows.length, l: Object.keys(acc.levels).length, bs: acc.baseSize };
    if (kinds.includes('color')) {
      const raws: Raw[] = [];
      collectColors(sec, acc.theme, raws);
      const fresh = raws.filter((r) => {
        const v = toValue(r.literal);
        return v && !seenValues.has(`${r.mode}|${v}`);
      });
      if (fresh.length) {
        used = true;
        acc.colors.push(...fresh);
        fresh.forEach((r) => seenValues.add(`${r.mode}|${toValue(r.literal)}`));
      }
    }
    if (kinds.includes('typography')) collectTypography(sec, acc);
    if (kinds.includes('spacing')) collectSpacing(sec, acc);
    if (kinds.includes('radius') || kinds.includes('spacing')) {
      // Radius can live in a child of "Spacing & Layout".
      const radSecs = kinds.includes('radius') ? [sec] : sec.children.filter((c) => classify(c.title).includes('radius'));
      radSecs.forEach((r) => collectRadius(r, acc));
    }
    if (kinds.includes('shadow')) collectShadows(sec, acc);
    // Children that carry their own kind inside an unclassified parent.
    if (!kinds.length) {
      for (const c of sec.children) {
        const ck = classify(c.title);
        if (ck.includes('radius')) collectRadius(c, acc);
      }
    }
    used = used || acc.fonts.length > before.f || acc.radius.length > before.r || (!!acc.spacing && !before.s) || acc.shadows.length > before.sh || Object.keys(acc.levels).length > before.l || acc.baseSize !== before.bs;

    if (used && kinds.length) {
      recognized.push({ title: sec.title, kinds });
      anchor = ANCHOR_OF[kinds[0]];
    } else {
      passthrough.push(encodePassthrough(anchor, sec.raw));
    }
  }

  // Nothing structured found: read the whole text as prose.
  let proseOnly = false;
  if (acc.colors.length === 0 && acc.fonts.length === 0 && acc.radius.length === 0 && !acc.spacing && acc.shadows.length === 0) {
    scanProse(md, acc, acc.colors);
    if (acc.colors.length || acc.fonts.length || acc.radius.length || acc.spacing) {
      proseOnly = true;
      passthrough.length = 0;
    }
  }

  // Three shadows: sort by blur and assign sm / md / lg.
  const shadows = [...acc.shadows].sort((a, b) => blurOf(a) - blurOf(b));
  const sh = shadows.length === 0 ? [] : shadows.length === 1 ? [shadows[0], shadows[0], shadows[0]] : shadows.length === 2 ? [shadows[0], shadows[0], shadows[1]] : [shadows[0], shadows[Math.floor(shadows.length / 2)], shadows[shadows.length - 1]];

  const name = doc.title?.replace(/\s*[—–-]\s*(style reference|design system|design|design\.md|tokens)\s*$/i, '').replace(/\s+(style reference|design system)$/i, '').trim();
  const result: ImportResult = {
    name: name || undefined,
    description: doc.description,
    theme: acc.theme,
    hairline: /hairline|barely[- ]there|hair-thin/i.test(md) || undefined,
    colors: finishColors(acc.colors, proseOnly),
    fonts: acc.fonts,
    radius: acc.radius,
    spacing: acc.spacing,
    baseSize: acc.baseSize,
    ratio: acc.ratio,
    levels: Object.keys(acc.levels).length ? acc.levels : undefined,
    headingWeight: acc.headingWeight,
    shadows: sh,
    components: proseOnly ? [] : parseComponents(doc.sections),
    rules: proseOnly ? [] : extractRules(doc.sections),
    passthrough,
    recognized,
  };
  if (!hasContent(result)) result.passthrough = [];
  return result;
}

export type { FontRef };
