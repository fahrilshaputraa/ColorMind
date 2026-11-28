import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PreviewLayer, ScreenId } from '../preview/protocol.ts';
import type { ColorRole } from '../spec/types.ts';

export type PanelTab = 'color' | 'type' | 'shape' | 'rules' | 'export';
/** `both` shows light and dark side by side. */
export type ViewMode = 'light' | 'dark' | 'both';
export type Viewport = 'desktop' | 'tablet' | 'mobile';
export type Vision = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia' | 'achromatopsia';

export const VIEWPORT_WIDTH: Record<Viewport, number> = { desktop: 1280, tablet: 768, mobile: 390 };

interface UIState {
  tab: PanelTab;
  layer: PreviewLayer;
  screen: ScreenId;
  viewport: Viewport;
  mode: ViewMode;
  vision: Vision;
  /** Mobile bottom sheet. */
  sheetOpen: boolean;
  presetsOpen: boolean;
  /** Preview tools. */
  audit: boolean;
  inspect: boolean;
  /** Set by the inspect popover to open a role row in the Color tab. */
  focusRole: { role: ColorRole; nonce: number } | null;
  importOpen: boolean;
  /** Text handed to the import dialog by a dropped file. */
  importSeed: string | null;
  set: (patch: Partial<Omit<UIState, 'set'>>) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      tab: 'color',
      layer: 'screens',
      screen: 'landing',
      viewport: 'desktop',
      mode: 'light',
      vision: 'normal',
      sheetOpen: false,
      presetsOpen: false,
      audit: false,
      inspect: false,
      focusRole: null,
      importOpen: false,
      importSeed: null,
      set: (patch) => set(patch),
    }),
    {
      name: 'tintwork-ui',
      partialize: (s) => ({ tab: s.tab, layer: s.layer, screen: s.screen, viewport: s.viewport, mode: s.mode }),
    },
  ),
);
