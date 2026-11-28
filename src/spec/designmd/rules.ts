import type { RuleSpec } from '../types.ts';
import { stripMd } from './markdown.ts';
import type { Section } from './markdown.ts';

const RULE_SECTION = /do'?s?\b|don'?ts?\b|\brules?\b|guidelines?|principles?|constraints?|accessibilit|best practices?|must|never/i;
const singular = (w: string) => w.toLowerCase().replace(/s$/, '');

const NUM_WORDS: Record<string, number> = { one: 1, a: 1, single: 1, two: 2, three: 3, four: 4 };

/** Turn one sentence or bullet into rules it states in a checkable way. */
export function rulesFromSentence(raw: string): Omit<RuleSpec, 'id'>[] {
  const source = stripMd(raw);
  const t = source.toLowerCase();
  const out: Omit<RuleSpec, 'id'>[] = [];

  // Contrast level.
  const aaa = /wcag\s*(?:2(?:\.\d)?\s*)?(aaa|aa)\b/.exec(t);
  const ratio = /contrast(?: ratio)?[^.]{0,40}?(?:at least|minimum|of|>=|≥|min\.?)\s*(\d+(?:\.\d+)?)\s*:\s*1/.exec(t) ?? /(\d+(?:\.\d+)?)\s*:\s*1[^.]{0,30}contrast/.exec(t);
  if (aaa) out.push({ kind: 'min-contrast', value: aaa[1] === 'aaa' ? 7 : 4.5, source });
  else if (ratio) out.push({ kind: 'min-contrast', value: Number(ratio[1]), source });

  // Number of chromatic colours.
  const pair = /beyond\s+the\s+[\w-]+\/[\w-]+\s+pair/.exec(t);
  const single = /\b(?:single|only one|just one|one)\s+(?:warm\s+|cool\s+|bright\s+)?(?:accent|chromatic|brand)\b/.exec(t);
  const counted = /\b(?:at most|no more than|up to|limit(?:ed)? to|only)\s+(one|two|three|four|\d+)\s+(?:chromatic|accent|brand|colou?rs?)/.exec(t);
  if (pair) out.push({ kind: 'max-chromatic', value: 2, source });
  else if (single) out.push({ kind: 'max-chromatic', value: 1, source });
  else if (counted) out.push({ kind: 'max-chromatic', value: NUM_WORDS[counted[1]] ?? Number(counted[1]), source });

  // Radius per element: "9999px on all buttons and 24px on all content cards", "below 16px on cards".
  for (const m of t.matchAll(/(\d+)px\s+on\s+(?:all\s+)?(?:content\s+|small\s+|elevated\s+)?(buttons?|cards?|inputs?|badges?|images?)/g)) {
    if (!/below\s*$/.test(t.slice(Math.max(0, m.index - 8), m.index))) out.push({ kind: 'radius', element: singular(m[2]), exact: Number(m[1]), source });
  }
  for (const m of t.matchAll(/below\s+(\d+)px\s+on\s+(?:all\s+)?(?:content\s+)?(buttons?|cards?|inputs?|badges?|images?)/g)) {
    out.push({ kind: 'radius', element: singular(m[2]), min: Number(m[1]), source });
  }
  if (!out.some((r) => r.kind === 'radius')) {
    const r = /(?:border-)?radius[^.]{0,30}?(\d+)px[^.]{0,20}?\b(?:on|for)\b[^.]{0,15}?(buttons?|cards?|inputs?|badges?|images?)/.exec(t);
    if (r) out.push({ kind: 'radius', element: singular(r[2]), exact: Number(r[1]), source });
  }

  // Heading weight.
  if (/\b(?:heading|headline|display|serif|h1|signifier)\b/.test(t) && /\bweight|\bbold\b|(?:stays?|keep|kept|fixed|remains?)\s+at\s+\d{3}/.test(t)) {
    const stays = /\b(?:stays?|keep|kept|fixed|always|remains?)\b[^.]*?\b(\d{3})\b/.exec(t)?.[1];
    const at = /\bweight\s+(\d{3})\b/.exec(t)?.[1];
    const w = Number(stays ?? at);
    if (w >= 100 && w <= 900) out.push({ kind: 'heading-weight', value: w, source });
  }

  // Shadows.
  if (/\b(?:no|without|never|don'?t\s+(?:use|apply|add))\b[^.]*?\b(?:drop\s+)?shadows?\b/.test(t) && !/\bonly\b[^.]*shadow/.test(t)) {
    const scope = /shadows?\s+(?:to|on)\s+(?:the\s+)?(?:content\s+)?(cards?|buttons?|inputs?)/.exec(t)?.[1];
    out.push({ kind: 'no-shadow', scope: scope ? singular(scope) : undefined, source });
  }

  // Spacing unit.
  const base = /(\d+(?:\.\d+)?)px\s+base\s+unit/.exec(t);
  if (base) out.push({ kind: 'space-base', value: Number(base[1]), source });

  return out;
}

function candidates(s: Section, inRules: boolean, out: { text: string; bullet: boolean }[]) {
  const here = inRules || RULE_SECTION.test(s.title);
  if (here) {
    for (const line of s.body) {
      const m = /^\s*(?:[-*+]|\d+\.)\s+(.*\S)/.exec(line);
      if (m) out.push({ text: m[1], bullet: true });
      else if (line.trim() && !line.startsWith('|') && !line.startsWith('>') && !line.startsWith('```')) {
        for (const sentence of stripMd(line).split(/(?<=[.!?])\s+/)) if (sentence.length > 8) out.push({ text: sentence, bullet: false });
      }
    }
  }
  s.children.forEach((c) => candidates(c, here, out));
}

/** Extract rules from Do/Don't lists, guideline sections and accessibility notes. */
export function extractRules(sections: Section[]): RuleSpec[] {
  const found: { text: string; bullet: boolean }[] = [];
  sections.forEach((s) => candidates(s, false, found));
  const rules: RuleSpec[] = [];
  const seen = new Set<string>();
  let notes = 0;
  for (const c of found) {
    const hits = rulesFromSentence(c.text);
    if (hits.length === 0) {
      if (c.bullet) rules.push({ id: `note-${++notes}`, kind: 'note', source: stripMd(c.text) });
      continue;
    }
    for (const h of hits) {
      const id = [h.kind, h.element ?? h.scope ?? '', h.value ?? h.exact ?? h.min ?? h.max ?? ''].join(':');
      if (seen.has(id)) continue;
      seen.add(id);
      rules.push({ id, ...h });
    }
  }
  return rules;
}
