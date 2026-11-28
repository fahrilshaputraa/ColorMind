import { ROLES } from '../types.ts';
import type { ColorRole } from '../types.ts';

export type Confidence = 'high' | 'guess' | 'unknown';

interface Rule { re: RegExp; role: ColorRole; weight: number }

/** Keyword map from PRD section 7. Earlier rules consume their text so later, looser rules do not double count. */
const RULES: Rule[] = [
  { re: /\bon[- ](primary|accent|success|warning|error|info)\b/g, role: 'on-primary', weight: 8 }, // role fixed up below
  { re: /\b(primary|accent|success|warning|error|info|destructive)[- ]foreground\b/g, role: 'on-primary', weight: 8 },
  { re: /\b(?:button|cta)\s+(?:text|label)s?\b/g, role: 'on-primary', weight: 3 },
  { re: /\b(?:placeholder|disabled|tertiary|subtle|faint)\b(?:\s+(?:text|copy|labels?))?/g, role: 'text-subtle', weight: 4 },
  { re: /\b(?:muted|helper|supporting|subdued|footer|secondary text|secondary copy|captions?)\b(?:\s+(?:helper|body|footer))?(?:\s+(?:text|copy|labels?))?/g, role: 'text-muted', weight: 5 },
  { re: /\b(?:hairlines?|dividers?|separators?|barely[- ]there|faint lines?|rules? between)\b/g, role: 'divider', weight: 5 },
  { re: /\b(?:borders?|outlines?|strokes? on (?:inputs?|controls?))\b/g, role: 'border', weight: 4 },
  { re: /\b(?:focus|ring)\b/g, role: 'focus-ring', weight: 4 },
  { re: /\b(?:success|positive|confirmation|valid)\b/g, role: 'success', weight: 4 },
  { re: /\b(?:warning|caution|alert)\b/g, role: 'warning', weight: 4 },
  { re: /\b(?:error|danger|destructive|negative|invalid|critical)\b/g, role: 'error', weight: 4 },
  { re: /\b(?:informational|info|information)\b/g, role: 'info', weight: 4 },
  { re: /\b(?:secondary|alternat\w*|nested|subtle|quiet)\s+(?:page\s+)?(?:backgrounds?|sections?|bands?|surfaces?|fills?)\b/g, role: 'surface-alt', weight: 4 },
  { re: /\balternating\s+(?:sections?|bands?)\b/g, role: 'surface-alt', weight: 4 },
  { re: /\bhover\s+(?:states?|fills?|backgrounds?)\b/g, role: 'surface-alt', weight: 3 },
  { re: /\bprimary\s+(?:text|copy|ink)\b/g, role: 'text', weight: 5 },
  { re: /\bcanvas\b/g, role: 'canvas', weight: 5 },
  { re: /\bpage\b(?:\s+(?:background|bg))?/g, role: 'canvas', weight: 2 },
  { re: /\b(?:body\s+)?background\b/g, role: 'canvas', weight: 3 },
  { re: /\b(?:cards?|surfaces?|panels?|containers?|sheets?|modals?|elevated|input fills?|inputs?)\b/g, role: 'surface', weight: 3 },
  { re: /\b(?:text|ink|body copy|foreground|headlines?|headings?|copy|typography)\b/g, role: 'text', weight: 3 },
  { re: /\b(?:accents?|highlights?|callouts?|secondary colou?r)\b/g, role: 'accent', weight: 4 },
  { re: /\b(?:primary|brand|cta|call[- ]to[- ]action|buttons?|actions?)\b/g, role: 'primary', weight: 3 },
  { re: /\blinks?\b/g, role: 'primary', weight: 2 },
];

/** Whole-name matches, used for `primary: #hex` style lists and CSS variables. */
const EXACT: Record<string, ColorRole> = {
  canvas: 'canvas', background: 'canvas', bg: 'canvas', page: 'canvas', 'page-background': 'canvas', 'on-background': 'text',
  surface: 'surface', card: 'surface', popover: 'surface', 'surface-container': 'surface', 'surface-variant': 'surface-alt',
  'surface-alt': 'surface-alt', 'surface-2': 'surface-alt', muted: 'surface-alt', secondary: 'surface-alt', 'secondary-background': 'surface-alt',
  border: 'border', outline: 'border', input: 'border', 'input-border': 'border',
  divider: 'divider', separator: 'divider', hairline: 'divider', 'outline-variant': 'divider',
  text: 'text', foreground: 'text', 'on-surface': 'text', 'card-foreground': 'text', 'popover-foreground': 'text', 'secondary-foreground': 'text', 'text-primary': 'text', ink: 'text',
  'text-muted': 'text-muted', 'muted-foreground': 'text-muted', 'on-surface-variant': 'text-muted', 'text-secondary': 'text-muted', 'text-tertiary': 'text-subtle', 'text-subtle': 'text-subtle', placeholder: 'text-subtle',
  primary: 'primary', brand: 'primary', 'primary-hover': 'primary-hover', 'primary-dark': 'primary-hover', 'primary-container': 'primary-hover',
  'on-primary': 'on-primary', 'primary-foreground': 'on-primary', 'on-brand': 'on-primary',
  accent: 'accent', tertiary: 'accent', 'accent-foreground': 'on-accent', 'on-accent': 'on-accent', 'on-secondary': 'on-accent', 'on-tertiary': 'on-accent',
  success: 'success', 'on-success': 'on-success', warning: 'warning', 'on-warning': 'on-warning',
  error: 'error', danger: 'error', destructive: 'error', 'on-error': 'on-error', 'destructive-foreground': 'on-error', info: 'info', 'on-info': 'on-info',
  ring: 'focus-ring', 'focus-ring': 'focus-ring', focus: 'focus-ring',
};

export interface Guess {
  role: ColorRole | null;
  score: number;
  /** Set when the text says "text on <something>": the something is resolved after all colours are known. */
  onTarget?: string;
}

const kebab = (s: string) => s.toLowerCase().replace(/^--(color-)?/, '').replace(/[\s_.]+/g, '-').replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');

export function exactRole(name: string): ColorRole | null {
  const k = kebab(name.replace(/([a-z])([A-Z])/g, '$1-$2'));
  if ((ROLES as readonly string[]).includes(k)) return k as ColorRole;
  return EXACT[k] ?? null;
}

function scoreText(text: string, weightScale: number, firstClauseBonus: boolean): Map<ColorRole, number> {
  const scores = new Map<ColorRole, number>();
  let work = ` ${text.toLowerCase()} `;
  const firstClause = work.split(/[,;.—–]|\s-\s/)[0];
  for (const rule of RULES) {
    const hits = [...work.matchAll(rule.re)];
    if (hits.length === 0) continue;
    let role = rule.role;
    if (role === 'on-primary' && hits[0][1]) role = `on-${hits[0][1] === 'destructive' ? 'error' : hits[0][1]}` as ColorRole;
    const base = rule.weight + Math.min(hits.length - 1, 2) * 0.5;
    let s = base * weightScale;
    if (firstClauseBonus && hits.some((h) => firstClause.includes(h[0].trim()))) s += 2 * weightScale;
    scores.set(role, (scores.get(role) ?? 0) + s);
    work = work.replace(rule.re, (m) => ' '.repeat(m.length));
  }
  return scores;
}

const ON_TARGET = /\b(?:text|ink|labels?|strokes?|icons?|copy)\b(?:\s+and\s+\w+)?\s+on\s+(?:the\s+)?([a-z][a-z-]*)\b/i;

/** Guess a role from a colour's name and description. Description carries most weight. */
export function guessRole(name: string, desc: string): Guess {
  const exact = exactRole(name);
  if (exact) return { role: exact, score: 10 };

  const total = new Map<ColorRole, number>();
  const add = (m: Map<ColorRole, number>) => m.forEach((v, k) => total.set(k, (total.get(k) ?? 0) + v));
  add(scoreText(desc, 1, true));
  add(scoreText(name, 0.6, false));

  const target = ON_TARGET.exec(desc)?.[1];
  const ranked = [...total.entries()].sort((a, b) => b[1] - a[1]);
  if (target && !/^(top|dark|light|white|black|it|them|this|that)$/i.test(target)) {
    // A phrase like "text on peach surfaces": decided once the colour called "peach" has a role.
    const onScore = 8;
    if (!ranked.length || onScore > ranked[0][1]) return { role: null, score: onScore, onTarget: target.toLowerCase() };
  }
  if (!ranked.length) return { role: null, score: 0 };
  return { role: ranked[0][0], score: ranked[0][1] - (ranked[1] && ranked[0][1] - ranked[1][1] < 1 ? 1.5 : 0) };
}

export function confidenceOf(score: number): Confidence {
  return score >= 5 ? 'high' : score >= 1.5 ? 'guess' : 'unknown';
}
