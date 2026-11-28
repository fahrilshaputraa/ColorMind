export type Share = { base: number; primary: number; accent: number; other: number };

const TRANSPARENT = /^(rgba?\(0, 0, 0, 0\)|transparent)$/;

/** Resolve a CSS colour exactly as the browser will report it for element backgrounds. */
function resolve(probe: HTMLElement, cssVar: string): string {
  probe.style.backgroundColor = `var(${cssVar})`;
  return getComputedStyle(probe).backgroundColor;
}

/**
 * How much painted area each role group covers inside `root`.
 * An element counts only for the part its coloured children do not cover.
 */
export function measureShares(root: HTMLElement): Share {
  const probe = document.createElement('div');
  root.appendChild(probe);
  const groups = new Map<string, keyof Share>();
  for (const v of ['--color-canvas', '--color-surface', '--color-surface-alt']) groups.set(resolve(probe, v), 'base');
  for (const v of ['--color-primary', '--color-primary-hover']) groups.set(resolve(probe, v), 'primary');
  groups.set(resolve(probe, '--color-accent'), 'accent');
  probe.remove();

  const totals: Share = { base: 0, primary: 0, accent: 0, other: 0 };
  const walk = (el: Element, nearest: keyof Share | null) => {
    const bg = getComputedStyle(el).backgroundColor;
    let here = nearest;
    if (!TRANSPARENT.test(bg)) {
      const r = el.getBoundingClientRect();
      const area = r.width * r.height;
      const g = groups.get(bg) ?? 'other';
      totals[g] += area;
      if (nearest) totals[nearest] -= area;
      here = g;
    }
    for (const child of Array.from(el.children)) walk(child, here);
  };
  walk(root, null);
  const sum = Object.values(totals).reduce((a, b) => a + Math.max(0, b), 0) || 1;
  return {
    base: Math.max(0, totals.base) / sum,
    primary: Math.max(0, totals.primary) / sum,
    accent: Math.max(0, totals.accent) / sum,
    other: Math.max(0, totals.other) / sum,
  };
}
