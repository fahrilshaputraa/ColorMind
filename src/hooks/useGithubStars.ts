import { useEffect, useState } from 'react';
import { REPO_API } from '../config.ts';

const KEY = 'colormind-github-stars';
const KEY_TIME = 'colormind-github-stars-time';
const MAX_AGE = 60 * 60 * 1000; // an hour

function read(): { count: number; age: number } | null {
  try {
    const count = Number(localStorage.getItem(KEY));
    const at = Number(localStorage.getItem(KEY_TIME));
    return count > 0 || at > 0 ? { count, age: Date.now() - at } : null;
  } catch {
    return null;
  }
}

/** GitHub star count, cached for an hour; a failed refresh falls back to the cached number. */
export function useGithubStars(): number | null {
  const [stars, setStars] = useState<number | null>(() => read()?.count ?? null);
  useEffect(() => {
    const cached = read();
    if (cached && cached.age < MAX_AGE) return;
    const ctrl = new AbortController();
    fetch(REPO_API, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: { stargazers_count?: unknown }) => {
        if (typeof data.stargazers_count !== 'number') return;
        setStars(data.stargazers_count);
        try {
          localStorage.setItem(KEY, String(data.stargazers_count));
          localStorage.setItem(KEY_TIME, String(Date.now()));
        } catch { /* ignore */ }
      })
      .catch(() => { /* keep the cached value */ });
    return () => ctrl.abort();
  }, []);
  return stars;
}
