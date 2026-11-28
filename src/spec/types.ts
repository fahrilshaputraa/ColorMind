/** Canonical OKLCH string, e.g. `oklch(0.62 0.19 259)`. Hex only exists in exports and display. */
export type ColorValue = string;

export const STOPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type Stop = (typeof STOPS)[number];

export const ROLES = [
  'canvas', 'surface', 'surface-alt', 'border', 'divider',
  'text', 'text-muted', 'text-subtle',
  'primary', 'on-primary', 'primary-hover',
  'accent', 'on-accent',
  'success', 'on-success', 'warning', 'on-warning',
  'error', 'on-error', 'info', 'on-info',
  'focus-ring',
] as const;
export type ColorRole = (typeof ROLES)[number];

export type Mode = 'light' | 'dark';
export type Harmony = 'analogous' | 'complementary' | 'split' | 'triadic' | 'mono';
export const HARMONIES: Harmony[] = ['analogous', 'complementary', 'split', 'triadic', 'mono'];

export type ScaleId = 'brand' | 'accent' | 'neutral' | 'success' | 'warning' | 'error' | 'info';

export interface RoleColor {
  light: ColorValue;
  dark: ColorValue;
  name?: string;
  source: 'generated' | 'user' | 'imported';
  locked: boolean;
}

export interface Scale {
  id: ScaleId | string;
  name: string;
  /** The user's input colour stays exactly at this stop. */
  anchor: { stop: Stop; value: ColorValue };
  stops: Record<Stop, ColorValue>;
  /** Readable foreground (white or ink) for each stop, >= 4.5:1. */
  on: Record<Stop, ColorValue>;
}

export type FontCategory = 'sans-serif' | 'serif' | 'monospace' | 'display' | 'handwriting';
export interface FontRef {
  name: string;
  category: FontCategory;
  /** Name used in an imported file when it is not on Google Fonts and `name` is its substitute. */
  original?: string;
}

export type TypeLevelId = 'xs' | 'sm' | 'base' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl';
export const TYPE_LEVELS: TypeLevelId[] = ['xs', 'sm', 'base', 'lg', 'xl', '2xl', '3xl', '4xl'];
export interface TypeLevel {
  size: number;
  lineHeight: number;
  tracking: number;
  weight: number;
}

export type RadiusKey = 'card' | 'button' | 'input' | 'badge' | 'image';
export const RADIUS_KEYS: RadiusKey[] = ['card', 'button', 'input', 'badge', 'image'];

export interface CustomColor {
  id: string;
  name: string;
  value: ColorValue;
  role?: string;
}

/** A colour in a component: the role it matches (so it follows role edits) or a literal. */
export interface TokenRef {
  role?: ColorRole;
  value: ColorValue | 'transparent';
  /** As written in the source. */
  literal: string;
}

export type ComponentKind = 'button' | 'card' | 'input' | 'badge' | 'nav' | 'link' | 'avatar' | 'other';

/** A component read from a `### <Component>` block of a DESIGN.md. */
export interface ComponentSpec {
  name: string;
  kind: ComponentKind;
  variant?: string;
  /** The **Role:** line, if any. */
  purpose?: string;
  bg?: TokenRef;
  text?: TokenRef;
  border?: { width?: number; color?: TokenRef; none?: boolean };
  radius?: number;
  padding?: string;
  fontSize?: number;
  fontWeight?: number;
  fontName?: string;
  shadow?: string;
  /** False when nothing usable could be read; the source is shown instead. */
  understood: boolean;
  source: string;
}

export type RuleKind =
  | 'min-contrast'
  | 'max-chromatic'
  | 'radius'
  | 'heading-weight'
  | 'no-shadow'
  | 'space-base'
  | 'note';

/** A machine-checkable rule taken from prose, with the sentence it came from. */
export interface RuleSpec {
  id: string;
  kind: RuleKind;
  source: string;
  /** min-contrast: ratio. max-chromatic: count. heading-weight: weight. space-base: px. */
  value?: number;
  /** radius: the element the rule is about, with an exact value or bounds. */
  element?: string;
  exact?: number;
  min?: number;
  max?: number;
  /** no-shadow: limit to one element kind (cards). */
  scope?: string;
}

export interface DesignSpec {
  version: 2;
  meta: {
    name: string;
    description?: string;
    source?: 'generator' | 'preset' | 'designmd';
  };
  color: {
    scales: Scale[];
    roles: Record<ColorRole, RoleColor>;
    custom: CustomColor[];
    /** 0..1, how much brand hue leaks into the neutrals. */
    neutralTint: number;
    /** Categorical palette for charts. */
    chart: ColorValue[];
    /** Where the chart palette comes from. Absent means it follows the brand. */
    chartPreset?: 'brand' | 'okabe-ito';
    generator: {
      harmony: Harmony;
      /** When true the accent hue follows brand + harmony; otherwise it was set by hand. */
      accentLinked: boolean;
      /** Hue nudge (degrees) used by variants. */
      accentOffset: number;
      /** null = anchor the brand at the stop closest in lightness. */
      brandStop: Stop | null;
    };
  };
  type: {
    heading: FontRef;
    body: FontRef;
    mono: FontRef;
    baseSize: number;
    ratio: number;
    levels: Record<TypeLevelId, TypeLevel>;
  };
  space: { base: number };
  radius: Record<RadiusKey, number>;
  shadow: { sm: string; md: string; lg: string };
  components?: ComponentSpec[];
  rules?: RuleSpec[];
  passthrough?: string[];
}
