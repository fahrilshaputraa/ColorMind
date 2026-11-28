import type { ColorRole, ColorValue, ComponentSpec, FontRef, Mode, RadiusKey, RuleSpec, TypeLevel, TypeLevelId } from '../types.ts';
import type { Confidence } from './roleGuess.ts';

export interface ImportColor {
  id: string;
  /** Name as written in the source. */
  name: string;
  /** Colour as written in the source. */
  raw: string;
  value: ColorValue;
  hex: string;
  mode: Mode;
  /** null = no role recognised (kept as a custom colour). */
  role: ColorRole | null;
  confidence: Confidence;
  score: number;
  /** Another colour already holds this role; this one is kept as a custom colour. */
  duplicate?: boolean;
  /** The source marks it as generated, so importing it would only freeze a value the generator can recompute. */
  auto?: boolean;
  /** The colour the scale was built around (`brand` row in files written by Tintwork). */
  brand?: boolean;
  /** Source text used for the guess. */
  hint?: string;
}

export interface ImportFont {
  slot: 'heading' | 'body' | 'mono';
  font: FontRef;
  confidence: Confidence;
  weights?: number[];
}

export interface ImportRadius { key: RadiusKey; value: number; name: string; confidence: Confidence }

export type SectionKind = 'color' | 'typography' | 'spacing' | 'radius' | 'shadow';

export interface ImportResult {
  name?: string;
  description?: string;
  theme: Mode;
  /** The text talks about hairline / barely-there lines, so a faint surface can serve as the divider. */
  hairline?: boolean;
  colors: ImportColor[];
  fonts: ImportFont[];
  radius: ImportRadius[];
  spacing?: { base: number; confidence: Confidence };
  baseSize?: number;
  ratio?: number;
  levels?: Partial<Record<TypeLevelId, TypeLevel>>;
  headingWeight?: number;
  shadows: string[];
  components: ComponentSpec[];
  rules: RuleSpec[];
  /** Unrecognised sections, in source order, each tagged with the recognised section it followed. */
  passthrough: string[];
  /** Headings that were read, for the review summary. */
  recognized: { title: string; kinds: SectionKind[] }[];
}

export const hasContent = (r: ImportResult): boolean =>
  r.colors.length > 0 || r.fonts.length > 0 || r.radius.length > 0 || !!r.spacing || r.shadows.length > 0 || !!r.levels || r.components.length > 0;

/** Passthrough strings carry their position as a first-line marker: `<!--tw:after=colors-->`. */
export type Anchor = 'start' | 'colors' | 'typography' | 'spacing' | 'elevation';
const MARK = /^<!--tw:after=(start|colors|typography|spacing|elevation)-->\n/;
export const encodePassthrough = (anchor: Anchor, raw: string): string => `<!--tw:after=${anchor}-->\n${raw}`;
export function decodePassthrough(s: string): { anchor: Anchor; raw: string } {
  const m = MARK.exec(s);
  return m ? { anchor: m[1] as Anchor, raw: s.slice(m[0].length) } : { anchor: 'start', raw: s };
}
