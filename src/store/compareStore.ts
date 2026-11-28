import { create } from 'zustand';
import { useSpecStore } from '../spec/store.ts';
import type { DesignSpec } from '../spec/types.ts';

interface CompareState {
  /** Snapshot taken when comparing started; the live spec is "B". */
  a: DesignSpec | null;
  start: () => void;
  /** Exchange A and B: the snapshot becomes the live spec and the live spec becomes the snapshot. */
  swap: () => void;
  keepA: () => void;
  keepB: () => void;
}

export const useCompareStore = create<CompareState>((set, get) => ({
  a: null,
  start: () => {
    const cur = useSpecStore.getState().spec;
    if (cur) set({ a: cur });
  },
  swap: () => {
    const { a } = get();
    const cur = useSpecStore.getState().spec;
    if (!a || !cur) return;
    useSpecStore.getState().replace(a);
    set({ a: cur });
  },
  keepA: () => {
    const { a } = get();
    if (a) useSpecStore.getState().replace(a);
    set({ a: null });
  },
  keepB: () => set({ a: null }),
}));
