import { toHex } from '../color.ts';
import { ROLES, TYPE_LEVELS } from '../types.ts';
import type { ColorRole, DesignSpec, FontRef, Mode } from '../types.ts';
import { decodePassthrough } from './types.ts';
import type { Anchor } from './types.ts';

const ROLE_TEXT: Record<ColorRole, { name: string; use: string }> = {
  canvas: { name: 'Canvas', use: 'Page background' },
  surface: { name: 'Surface', use: 'Cards and raised panels' },
  'surface-alt': { name: 'Surface Alt', use: 'Secondary bands and hover fills' },
  border: { name: 'Border', use: 'Input and control boundaries' },
  divider: { name: 'Divider', use: 'Decorative lines and card edges' },
  text: { name: 'Text', use: 'Primary text' },
  'text-muted': { name: 'Text Muted', use: 'Secondary text and helper copy' },
  'text-subtle': { name: 'Text Subtle', use: 'Placeholder and tertiary text' },
  primary: { name: 'Primary', use: 'Primary actions and links' },
  'on-primary': { name: 'On Primary', use: 'Label on primary' },
  'primary-hover': { name: 'Primary Hover', use: 'Hover state of primary' },
  accent: { name: 'Accent', use: 'Highlights and accents' },
  'on-accent': { name: 'On Accent', use: 'Label on accent' },
  success: { name: 'Success', use: 'Success status' },
  'on-success': { name: 'On Success', use: 'Label on success' },
  warning: { name: 'Warning', use: 'Warning status' },
  'on-warning': { name: 'On Warning', use: 'Label on warning' },
  error: { name: 'Error', use: 'Error and destructive status' },
  'on-error': { name: 'On Error', use: 'Label on error' },
  info: { name: 'Info', use: 'Informational status' },
  'on-info': { name: 'On Info', use: 'Label on info' },
  'focus-ring': { name: 'Focus Ring', use: 'Keyboard focus ring' },
};

const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const num = (n: number) => String(Number(n.toFixed(3)));

function colorTable(spec: DesignSpec, mode: Mode): string[] {
  const rows = ['| Name | Value | Role |', '|------|-------|------|'];
  if (mode === 'light') {
    const brand = spec.color.scales.find((s) => s.id === 'brand')!;
    rows.push(`| Brand | \`${toHex(brand.anchor.value)}\` | \`brand\` — Colour the scales are built around *(auto)* |`);
  }
  for (const role of ROLES) {
    const rc = spec.color.roles[role];
    const auto = rc.locked ? '' : ' *(auto)*';
    rows.push(`| ${cell(rc.name ?? ROLE_TEXT[role].name)} | \`${toHex(rc[mode])}\` | \`${role}\` — ${ROLE_TEXT[role].use}${auto} |`);
  }
  if (mode === 'light') {
    for (const c of spec.color.custom) rows.push(`| ${cell(c.name)} | \`${toHex(c.value)}\` | \`custom\` — ${cell(c.role ?? 'Extra colour')} |`);
  }
  return rows;
}

function fontBlock(slot: 'heading' | 'body' | 'mono', f: FontRef, weights: string): string[] {
  const label = { heading: 'Heading font', body: 'Body font', mono: 'Mono font' }[slot];
  const out = [`### ${f.original ?? f.name} — ${label}`, '', `- **Slot:** ${slot}`, `- **Category:** ${f.category}`];
  if (f.original) out.push(`- **Substitute:** ${f.name}`);
  out.push(`- **Weights:** ${weights}`, '');
  return out;
}

const SECTION_ORDER: Anchor[] = ['colors', 'typography', 'spacing', 'elevation'];

/** Canonical DESIGN.md: Colors (Name / Value / Role), Typography, Spacing & Layout with Border Radius, Elevation. */
export function exportDesignMd(spec: DesignSpec): string {
  const t = spec.type;
  const weights = [...new Set(TYPE_LEVELS.map((id) => t.levels[id].weight))].sort((a, b) => a - b);
  const headWeight = t.levels['3xl'].weight;
  const pt = (spec.passthrough ?? []).map(decodePassthrough);
  const after = (a: Anchor): string[] => pt.filter((p) => p.anchor === a).flatMap((p) => [p.raw, '']);

  const out: string[] = [];
  out.push(`# ${spec.meta.name} — Style Reference`);
  if (spec.meta.description) out.push(`> ${spec.meta.description}`);
  out.push('', '**Theme:** light', '');
  out.push(...after('start'));

  out.push('## Colors', '', ...colorTable(spec, 'light'), '', '### Dark Mode', '', ...colorTable(spec, 'dark'), '');
  out.push(...after('colors'));

  out.push('## Typography', '');
  out.push(...fontBlock('heading', t.heading, String(headWeight)));
  out.push(...fontBlock('body', t.body, weights.filter((w) => w !== headWeight || weights.length === 1).join(', ') || '400'));
  out.push(...fontBlock('mono', t.mono, '400'));
  out.push('### Type Scale', '', `- **Base size:** ${num(t.baseSize)}px`, `- **Scale ratio:** ${num(t.ratio)}`, '');
  out.push('| Role | Size | Line Height | Letter Spacing | Weight |', '|------|------|-------------|----------------|--------|');
  for (const id of TYPE_LEVELS) {
    const l = t.levels[id];
    out.push(`| ${id} | ${num(l.size)}px | ${num(l.lineHeight)} | ${num(l.tracking)}em | ${l.weight} |`);
  }
  out.push('');
  out.push(...after('typography'));

  out.push('## Spacing & Layout', '', `**Base unit:** ${num(spec.space.base)}px`, '', '### Border Radius', '');
  for (const [k, v] of Object.entries(spec.radius)) out.push(`- **${k}:** ${v >= 999 ? 9999 : num(v)}px`);
  out.push('');
  out.push(...after('spacing'));

  out.push('## Elevation', '');
  out.push(`- **Small:** \`${spec.shadow.sm}\``, `- **Medium:** \`${spec.shadow.md}\``, `- **Large:** \`${spec.shadow.lg}\``, '');
  out.push(...after('elevation'));

  void SECTION_ORDER;
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
