import type { DesignSpec, ColorRole, Mode } from '../spec/types.ts';

export type PreviewLayer = 'style' | 'components' | 'screens';
export type ScreenId = 'landing' | 'login' | 'dashboard' | 'mobile';
export const SCREENS: ScreenId[] = ['landing', 'login', 'dashboard', 'mobile'];

export interface PreviewTools {
  audit: boolean;
  inspect: boolean;
}

export interface PreviewState {
  spec: DesignSpec;
  mode: Mode;
  layer: PreviewLayer;
  screen: ScreenId;
  tools: PreviewTools;
}

export interface AuditGroup {
  id: string;
  n: number;
  kind: 'text' | 'border' | 'ring';
  fg: ColorRole;
  bg: ColorRole;
  ratio: number;
  required: number;
  count: number;
  mode: Mode;
}

export interface InspectItem {
  kind: 'bg' | 'text' | 'border' | 'radius' | 'font' | 'shadow';
  /** A role name, a radius key, a font slot or a shadow size. */
  token: string;
  /** Font level for kind `font`, e.g. `sm`. */
  extra?: string;
}

export interface InspectInfo {
  tag: string;
  /** Click position inside the frame, in the frame's own pixels. */
  x: number;
  y: number;
  items: InspectItem[];
}

export type PreviewAction =
  | { action: 'fix'; fg: ColorRole; bg: ColorRole; mode: Mode; min: number }
  | { action: 'fixAll' };

export type ToPreview =
  | { source: 'tintwork'; type: 'state'; state: PreviewState }
  | { source: 'tintwork'; type: 'scroll'; id: string };

export type FromPreview =
  | { source: 'tintwork'; type: 'ready' }
  | { source: 'tintwork'; type: 'audit'; groups: AuditGroup[] }
  | { source: 'tintwork'; type: 'inspect'; info: InspectInfo }
  | ({ source: 'tintwork'; type: 'action' } & PreviewAction);

const isObj = (x: unknown): x is { source?: unknown; type?: unknown } => typeof x === 'object' && x !== null;
export const isToPreview = (x: unknown): x is ToPreview => isObj(x) && x.source === 'tintwork' && (x.type === 'state' || x.type === 'scroll');
export const isFromPreview = (x: unknown): x is FromPreview => isObj(x) && x.source === 'tintwork' && ['ready', 'audit', 'inspect', 'action'].includes(String(x.type));

type HostMessage = { type: 'audit'; groups: AuditGroup[] } | { type: 'inspect'; info: InspectInfo } | ({ type: 'action' } & PreviewAction);

export function sendToHost(msg: HostMessage) {
  window.parent.postMessage({ source: 'tintwork', ...msg }, window.location.origin);
}
