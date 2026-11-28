import type { DesignSpec, Mode } from '../spec/types.ts';

export type PreviewLayer = 'style' | 'components' | 'screens';
export type ScreenId = 'landing' | 'login' | 'dashboard' | 'mobile';
export const SCREENS: ScreenId[] = ['landing', 'login', 'dashboard', 'mobile'];

export interface PreviewState {
  spec: DesignSpec;
  mode: Mode;
  layer: PreviewLayer;
  screen: ScreenId;
}

export type ToPreview = { source: 'tintwork'; type: 'state'; state: PreviewState };
export type FromPreview = { source: 'tintwork'; type: 'ready' };

export function isToPreview(x: unknown): x is ToPreview {
  return typeof x === 'object' && x !== null && (x as ToPreview).source === 'tintwork' && (x as ToPreview).type === 'state';
}
export function isFromPreview(x: unknown): x is FromPreview {
  return typeof x === 'object' && x !== null && (x as FromPreview).source === 'tintwork' && (x as FromPreview).type === 'ready';
}
