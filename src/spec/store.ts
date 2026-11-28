import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { normalize } from './color.ts';
import { buildLevels, headingWeightOf, SHADOW_PRESETS } from './defaults.ts';
import type { ShadowPreset } from './defaults.ts';
import { newSpec, rebuild } from './generate.ts';
import { migrateFromStorage } from './migrate.ts';
import { presetToSpec } from './presets.ts';
import type { CommunityPreset } from '../constants/community.ts';
import type { ColorRole, ColorValue, CustomColor, DesignSpec, FontRef, Harmony, Mode, RadiusKey, Stop } from './types.ts';
import { upgradeSpec } from './upgrade.ts';
import { fixAll as fixAllSpec, fixPair as fixPairSpec } from './fix.ts';
import type { FixAllResult, FixResult, FixTarget } from './fix.ts';
import { isDesignSpec } from './validate.ts';

export const SPEC_STORAGE_KEY = 'colormind-spec-v2';
export const HISTORY_LIMIT = 50;
export const COALESCE_MS = 500;

type Snapshot = DesignSpec | null;

interface SpecState {
  /** null = start screen. */
  spec: Snapshot;
  past: Snapshot[];
  future: Snapshot[];
  lastEdit: { key: string; at: number } | null;

  edit: (recipe: (s: DesignSpec) => DesignSpec, key?: string) => void;
  replace: (next: Snapshot) => void;
  undo: () => void;
  redo: () => void;

  startFromBrand: (brand: ColorValue, harmony?: Harmony) => void;
  startFromPreset: (p: CommunityPreset) => void;
  clear: () => void;

  setName: (name: string) => void;
  setBrand: (value: ColorValue) => void;
  setBrandStop: (stop: Stop | null) => void;
  setAccent: (value: ColorValue | null) => void;
  setHarmony: (h: Harmony) => void;
  applyGenerator: (g: { harmony: Harmony; accentOffset: number; neutralTint: number }) => void;
  setNeutralTint: (n: number) => void;
  setRole: (role: ColorRole, mode: Mode, value: ColorValue) => void;
  toggleLock: (role: ColorRole) => void;
  addCustom: (value: ColorValue) => void;
  updateCustom: (id: string, patch: Partial<CustomColor>) => void;
  removeCustom: (id: string) => void;

  /** One undo step each. */
  fixPair: (t: FixTarget) => FixResult['status'];
  fixAll: (extra?: FixTarget[]) => FixAllResult | null;
  setChartPreset: (p: 'brand' | 'okabe-ito') => void;

  setFont: (slot: 'heading' | 'body' | 'mono', font: FontRef) => void;
  setBaseSize: (n: number) => void;
  setRatio: (n: number) => void;
  setHeadingWeight: (n: number) => void;
  setSpaceBase: (n: number) => void;
  setRadius: (key: RadiusKey, n: number) => void;
  setShadowPreset: (p: ShadowPreset) => void;
}

const SOURCE_USER = 'user' as const;

export const useSpecStore = create<SpecState>()(
  persist(
    (set, get) => {
      const commit = (next: Snapshot, key?: string) => {
        const { spec, past, lastEdit } = get();
        const now = Date.now();
        const coalesce = !!key && lastEdit?.key === key && now - lastEdit.at < COALESCE_MS && past.length > 0;
        set({
          spec: next,
          past: coalesce ? past : [...past, spec].slice(-HISTORY_LIMIT),
          future: [],
          lastEdit: key ? { key, at: now } : null,
        });
      };
      const edit = (recipe: (s: DesignSpec) => DesignSpec, key?: string) => {
        const cur = get().spec;
        if (cur) commit(recipe(cur), key);
      };

      return {
        spec: null,
        past: [],
        future: [],
        lastEdit: null,

        edit,
        replace: (next) => commit(next),
        undo: () => {
          const { past, spec, future } = get();
          if (past.length === 0) return;
          set({ spec: past[past.length - 1], past: past.slice(0, -1), future: [spec, ...future], lastEdit: null });
        },
        redo: () => {
          const { past, spec, future } = get();
          if (future.length === 0) return;
          set({ spec: future[0], past: [...past, spec], future: future.slice(1), lastEdit: null });
        },

        startFromBrand: (brand, harmony) => commit(newSpec(brand, undefined, harmony)),
        startFromPreset: (p) => commit(presetToSpec(p)),
        clear: () => commit(null),

        setName: (name) => edit((s) => ({ ...s, meta: { ...s.meta, name } }), 'name'),
        setBrand: (value) => edit((s) => rebuild(s, { brand: normalize(value) }), 'brand'),
        setBrandStop: (stop) => edit((s) => rebuild(s, { brandStop: stop })),
        setAccent: (value) =>
          edit((s) => (value === null ? rebuild(s, { accentLinked: true }) : rebuild(s, { accent: normalize(value), accentLinked: false })), 'accent'),
        setHarmony: (harmony) => edit((s) => rebuild(s, { harmony, accentLinked: true, accentOffset: 0 })),
        applyGenerator: (g) => edit((s) => rebuild(s, { ...g, accentLinked: true })),
        setNeutralTint: (neutralTint) => edit((s) => rebuild(s, { neutralTint }), 'tint'),
        setRole: (role, mode, value) =>
          edit(
            (s) => ({
              ...s,
              color: {
                ...s.color,
                roles: { ...s.color.roles, [role]: { ...s.color.roles[role], [mode]: normalize(value), source: SOURCE_USER, locked: true } },
              },
            }),
            `role-${role}-${mode}`,
          ),
        toggleLock: (role) =>
          edit((s) => {
            const cur = s.color.roles[role];
            const next = { ...s, color: { ...s.color, roles: { ...s.color.roles, [role]: { ...cur, locked: !cur.locked } } } };
            return cur.locked ? rebuild(next, {}) : next;
          }),
        addCustom: (value) =>
          edit((s) => ({
            ...s,
            color: {
              ...s.color,
              custom: [...s.color.custom, { id: `c-${Date.now().toString(36)}-${s.color.custom.length}`, name: `Color ${s.color.custom.length + 1}`, value: normalize(value) }],
            },
          })),
        updateCustom: (id, patch) =>
          edit(
            (s) => ({
              ...s,
              color: { ...s.color, custom: s.color.custom.map((c) => (c.id === id ? { ...c, ...patch, value: patch.value ? normalize(patch.value) : c.value } : c)) },
            }),
            `custom-${id}`,
          ),
        removeCustom: (id) => edit((s) => ({ ...s, color: { ...s.color, custom: s.color.custom.filter((c) => c.id !== id) } })),

        fixPair: (t) => {
          const cur = get().spec;
          if (!cur) return 'ok';
          const r = fixPairSpec(cur, t);
          if (r.status === 'fixed') commit(r.spec);
          return r.status;
        },
        fixAll: (extra) => {
          const cur = get().spec;
          if (!cur) return null;
          const r = fixAllSpec(cur, extra);
          if (r.fixed > 0) commit(r.spec);
          return r;
        },
        setChartPreset: (p) => edit((s) => rebuild({ ...s, color: { ...s.color, chartPreset: p } }, {})),
        setFont: (slot, font) => edit((s) => ({ ...s, type: { ...s.type, [slot]: font } })),
        setBaseSize: (n) =>
          edit((s) => ({ ...s, type: { ...s.type, baseSize: n, levels: buildLevels(n, s.type.ratio, headingWeightOf(s.type.levels)) } }), 'base-size'),
        setRatio: (n) =>
          edit((s) => ({ ...s, type: { ...s.type, ratio: n, levels: buildLevels(s.type.baseSize, n, headingWeightOf(s.type.levels)) } }), 'ratio'),
        setHeadingWeight: (n) =>
          edit((s) => ({ ...s, type: { ...s.type, levels: buildLevels(s.type.baseSize, s.type.ratio, n) } })),
        setSpaceBase: (n) => edit((s) => ({ ...s, space: { base: n } }), 'space'),
        setRadius: (key, n) => edit((s) => ({ ...s, radius: { ...s.radius, [key]: n } }), `radius-${key}`),
        setShadowPreset: (p) => edit((s) => ({ ...s, shadow: { ...SHADOW_PRESETS[p] } })),
      };
    },
    {
      name: SPEC_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ spec: state.spec }),
      merge: (persisted, current) => {
        const saved = upgradeSpec((persisted as { spec?: unknown } | undefined)?.spec);
        if (isDesignSpec(saved)) return { ...current, spec: saved };
        // First run on this key: carry over anything the v1 app left behind.
        try {
          const migrated = migrateFromStorage(localStorage);
          if (migrated) return { ...current, spec: migrated };
        } catch { /* storage unavailable */ }
        return current;
      },
    },
  ),
);

export const selectCanUndo = (s: SpecState) => s.past.length > 0;
export const selectCanRedo = (s: SpecState) => s.future.length > 0;
