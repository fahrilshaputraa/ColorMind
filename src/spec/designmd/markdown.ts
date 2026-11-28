/** Minimal markdown structure reader: headings, tables, fences. No dependencies, no LLM. */

export interface Section {
  level: number;
  title: string;
  /** Lines between this heading and the next heading of any level (fences kept intact). */
  body: string[];
  children: Section[];
  /** Original text from the heading through the end of the last child. */
  raw: string;
}

export interface Document {
  title?: string;
  /** Blockquote lines directly under the title, without the `>`. */
  description?: string;
  /** Everything before the first section that is not the title or description. */
  preamble: string[];
  sections: Section[];
}

export interface Table {
  headers: string[];
  rows: string[][];
}

const HEADING = /^(#{1,6})\s+(.+?)\s*#*\s*$/;
const FENCE = /^\s*(```|~~~)/;

export const stripMd = (s: string): string =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

interface Flat { level: number; title: string; line: number }

export function parseDocument(md: string): Document {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const heads: Flat[] = [];
  let fence = false;
  lines.forEach((ln, i) => {
    if (FENCE.test(ln)) { fence = !fence; return; }
    if (fence) return;
    const m = HEADING.exec(ln);
    if (m) heads.push({ level: m[1].length, title: m[2], line: i });
  });

  const h1s = heads.filter((h) => h.level === 1);
  const first = heads[0];
  const titled = !!first && first.level === 1 && h1s.length === 1;
  const rest = titled ? heads.slice(1) : heads;
  const top = rest.length ? Math.min(...rest.map((h) => h.level)) : 2;

  const doc: Document = { preamble: [], sections: [] };
  const firstTop = rest.find((h) => h.level === top);
  const preEnd = firstTop ? firstTop.line : lines.length;
  let pre = lines.slice(titled ? first.line + 1 : 0, preEnd);
  if (titled) doc.title = stripMd(first.title);

  // Blockquote description right under the title.
  const quote: string[] = [];
  let i = 0;
  while (i < pre.length && pre[i].trim() === '') i++;
  while (i < pre.length && /^\s*>/.test(pre[i])) { quote.push(pre[i].replace(/^\s*>\s?/, '')); i++; }
  if (quote.length) { doc.description = stripMd(quote.join(' ')); pre = pre.slice(i); }
  doc.preamble = pre;

  // Build the section tree for headings at or below the top level.
  const all = rest;
  const sections: Section[] = [];
  const stack: Section[] = [];
  all.forEach((h, idx) => {
    const end = idx + 1 < all.length ? all[idx + 1].line : lines.length;
    const sec: Section = { level: h.level, title: stripMd(h.title), body: lines.slice(h.line + 1, end), children: [], raw: '' };
    while (stack.length && stack[stack.length - 1].level >= h.level) stack.pop();
    if (stack.length) stack[stack.length - 1].children.push(sec);
    else sections.push(sec);
    stack.push(sec);
  });
  // raw text: heading line through the end of the subtree.
  const lineOf = new Map<Section, number>();
  let k = 0;
  const walk = (s: Section) => { lineOf.set(s, all[k++].line); s.children.forEach(walk); };
  sections.forEach(walk);
  const endOf = (s: Section): number => {
    let last = s;
    while (last.children.length) last = last.children[last.children.length - 1];
    const idx = all.findIndex((h) => h.line === lineOf.get(last));
    return idx + 1 < all.length ? all[idx + 1].line : lines.length;
  };
  const fill = (s: Section) => {
    s.raw = lines.slice(lineOf.get(s)!, endOf(s)).join('\n').replace(/\s+$/, '');
    s.children.forEach(fill);
  };
  sections.forEach(fill);
  doc.sections = sections;
  return doc;
}

/** Split a table row into cells; ignores pipes inside backticks. */
function cells(line: string): string[] {
  const s = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const out: string[] = [];
  let cur = '';
  let tick = false;
  for (const ch of s) {
    if (ch === '`') tick = !tick;
    if (ch === '|' && !tick) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;

/** Returns every table in `lines` and the line indexes they occupy. */
export function readTables(lines: string[]): { tables: Table[]; used: Set<number> } {
  const tables: Table[] = [];
  const used = new Set<number>();
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (FENCE.test(lines[i])) { fence = !fence; continue; }
    if (fence) continue;
    if (lines[i].includes('|') && i + 1 < lines.length && SEP.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      const headers = cells(lines[i]).map(stripMd);
      const rows: string[][] = [];
      used.add(i); used.add(i + 1);
      let j = i + 2;
      while (j < lines.length && lines[j].includes('|') && lines[j].trim() !== '') {
        rows.push(cells(lines[j]));
        used.add(j);
        j++;
      }
      tables.push({ headers, rows });
      i = j - 1;
    }
  }
  return { tables, used };
}

export interface Fence { info: string; lines: string[] }

/** Split lines into prose lines and fenced code blocks. */
export function splitFences(lines: string[]): { prose: { text: string; index: number }[]; fences: Fence[] } {
  const prose: { text: string; index: number }[] = [];
  const fences: Fence[] = [];
  let cur: Fence | null = null;
  lines.forEach((ln, index) => {
    const m = FENCE.exec(ln);
    if (m) {
      if (cur) { fences.push(cur); cur = null; } else cur = { info: ln.replace(FENCE, '').trim(), lines: [] };
      return;
    }
    if (cur) cur.lines.push(ln); else prose.push({ text: ln, index });
  });
  if (cur) fences.push(cur);
  return { prose, fences };
}
