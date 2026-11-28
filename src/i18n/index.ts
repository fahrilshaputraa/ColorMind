import { create } from 'zustand';
import { useEffect } from 'react';
import { en } from './en.ts';
import type { Key } from './en.ts';
import { id } from './id.ts';

export type Lang = 'en' | 'id';
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'id', label: 'Bahasa Indonesia' },
];
const STORAGE_KEY = 'tintwork-lang';
const dictionaries: Record<Lang, Partial<Record<Key, string>>> = { en, id };

export function detectLang(languages: readonly string[] = typeof navigator === 'undefined' ? [] : navigator.languages): Lang {
  const first = languages[0] ?? (typeof navigator === 'undefined' ? '' : navigator.language) ?? '';
  return first.toLowerCase().startsWith('id') ? 'id' : 'en';
}

function initial(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'id') return saved;
  } catch { /* storage blocked */ }
  return detectLang();
}

export const useLangStore = create<{ lang: Lang; setLang: (l: Lang) => void }>((set) => ({
  lang: initial(),
  setLang: (lang) => {
    try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* ignore */ }
    set({ lang });
  },
}));

export type Translate = (key: Key, vars?: Record<string, string | number>) => string;

export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  const raw = dictionaries[lang][key] ?? en[key];
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

export function useT(): Translate {
  const lang = useLangStore((s) => s.lang);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  return (key, vars) => translate(lang, key, vars);
}
