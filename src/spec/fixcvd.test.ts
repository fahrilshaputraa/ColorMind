import { describe, expect, it } from 'vitest';
import { contrast, lch } from './color.ts';
import { checkRoles } from './contrast.ts';
import { cvdCheckItems, cvdReport, simulate } from './cvd.ts';
import { failingTargets, fixAll, fixPair } from './fix.ts';
import { newSpec } from './generate.ts';
import { OKABE_ITO, OKABE_ITO_CHART } from './generate.ts';
import { parseColor } from './parseColor.ts';
import { toHex } from './color.ts';
import type { DesignSpec, RoleColor } from './types.ts';

const c = (hex: string) => {
  const r = parseColor(hex);
  if (!r.ok) throw new Error(hex);
  return r.value;
};
const withRole = (spec: DesignSpec, role: 'text-muted' | 'canvas' | 'text' | 'primary', patch: Partial<RoleColor>): DesignSpec => ({
  ...spec,
  color: { ...spec.color, roles: { ...spec.color.roles, [role]: { ...spec.color.roles[role], ...patch } } },
});

describe('auto-fix', () => {
  const base = newSpec(c('#3b82f6'));
  const broken = withRole(base, 'text-muted', { light: c('#c9ccd2') });

  it('finds the failing pairs', () => {
    expect(failingTargets(broken).map((t) => `${t.fg}/${t.bg}`)).toEqual(['text-muted/canvas', 'text-muted/surface', 'text-muted/surface-alt']);
  });

  it('moves lightness only, by the smallest amount that passes', () => {
    const t = failingTargets(broken)[0];
    const r = fixPair(broken, t);
    expect(r.status).toBe('fixed');
    if (r.status !== 'fixed') return;
    const before = lch(broken.color.roles['text-muted'].light);
    const after = lch(r.spec.color.roles['text-muted'].light);
    expect(r.role).toBe('text-muted');
    expect(contrast(r.spec.color.roles['text-muted'].light, r.spec.color.roles.canvas.light)).toBeGreaterThanOrEqual(4.5);
    // hue stays, chroma never grows
    expect(Math.abs(after.h - before.h)).toBeLessThan(1);
    expect(after.c).toBeLessThanOrEqual(before.c + 1e-6);
    // one tiny step back towards the original would fail again: nothing smaller works
    const step = after.l + (before.l > after.l ? 0.004 : -0.004);
    const tooSmall = `oklch(${step} ${after.c} ${after.h})`;
    expect(contrast(tooSmall, r.spec.color.roles.canvas.light)).toBeLessThan(4.5);
    // other roles untouched
    expect(r.spec.color.roles.text).toEqual(broken.color.roles.text);
  });

  it('is a no-op for a pair that already passes', () => {
    const r = fixPair(base, { mode: 'light', fg: 'text', bg: 'canvas', min: 7 });
    expect(r.status).toBe('ok');
    expect(r.spec).toBe(base);
  });

  it('moves the unlocked side when the foreground is locked', () => {
    const lockedFg = withRole(withRole(base, 'text-muted', { light: c('#4a4f58'), locked: true }), 'canvas', { light: c('#9aa0aa') });
    const r = fixPair(lockedFg, { mode: 'light', fg: 'text-muted', bg: 'canvas', min: 4.5 });
    expect(r.status).toBe('fixed');
    if (r.status === 'fixed') {
      expect(r.role).toBe('canvas');
      expect(r.spec.color.roles['text-muted'].light).toBe(c('#4a4f58'));
      expect(lch(r.spec.color.roles.canvas.light).l).toBeGreaterThan(lch(c('#9aa0aa')).l);
    }
  });

  it('refuses a jump that would invert the colour', () => {
    const lockedFg = withRole(base, 'text-muted', { light: c('#c9ccd2'), locked: true });
    const r = fixPair(lockedFg, { mode: 'light', fg: 'text-muted', bg: 'canvas', min: 4.5 });
    expect(r.status).toBe('far');
    expect(r.spec).toBe(lockedFg);
    expect(fixAll(lockedFg).stuck.some((x) => x.fg === 'text-muted')).toBe(true);
  });

  it('says so when both sides are locked', () => {
    const both = withRole(withRole(base, 'text-muted', { light: c('#c9ccd2'), locked: true }), 'canvas', { locked: true });
    const r = fixPair(both, { mode: 'light', fg: 'text-muted', bg: 'canvas', min: 4.5 });
    expect(r.status).toBe('locked');
    expect(r.spec).toBe(both);
    const all = fixAll(both);
    expect(all.stuck.length).toBeGreaterThan(0);
    expect(all.stuck.some((x) => x.fg === 'text-muted' && x.bg === 'canvas')).toBe(true);
  });

  it('also fixes extra pairs handed over by the audit, in one result', () => {
    const odd = withRole(base, 'text-subtle' as never, { light: c('#d9dbe0') } as never);
    const r = fixAll(odd, [{ mode: 'light', fg: 'text-subtle', bg: 'surface', min: 4.5 }]);
    expect(r.fixed).toBeGreaterThan(0);
    expect(contrast(r.spec.color.roles['text-subtle'].light, r.spec.color.roles.surface.light)).toBeGreaterThanOrEqual(4.5);
  });

  it('fixes everything it can in one go', () => {
    const bad = withRole(withRole(broken, 'text', { light: c('#999999') }), 'primary', { light: c('#e8e8ff') });
    const r = fixAll(bad);
    expect(r.fixed).toBeGreaterThanOrEqual(3);
    expect(r.stuck).toEqual([]);
    for (const mode of ['light', 'dark'] as const) expect(checkRoles(r.spec, mode).filter((x) => !x.pass)).toEqual([]);
  });
});

describe('colour-vision check', () => {
  it('leaves greys alone and collapses red and green for deutan', () => {
    const grey = simulate(c('#808080'), 'deutan');
    expect(lch(grey).c).toBeLessThan(0.01);
    expect(Math.abs(lch(grey).l - lch(c('#808080')).l)).toBeLessThan(0.01);
    const items = [{ label: 'red', value: c('#d62728') }, { label: 'green', value: c('#2ca02c') }];
    const [protan, deutan, tritan] = cvdCheckItems(items);
    expect(deutan.min).toBeLessThan(protan.min + 0.2);
    expect(deutan.min).toBeLessThan(0.2);
    expect(tritan.min).toBeGreaterThan(deutan.min);
  });

  it('flags indistinguishable pairs and lists them', () => {
    const items = [{ label: 'a', value: c('#cc4444') }, { label: 'b', value: c('#44aa44') }, { label: 'c', value: c('#3355ff') }];
    const r = cvdCheckItems(items, 0.1);
    expect(r.some((x) => !x.pass)).toBe(true);
    const failing = r.flatMap((x) => x.failing);
    expect(failing.every((f) => f.distance < 0.1)).toBe(true);
  });

  it('passes the Okabe-Ito chart palette under all three simulations', () => {
    expect(OKABE_ITO).toHaveLength(8);
    const items = OKABE_ITO_CHART.map((v, i) => ({ label: `chart ${i + 1}`, value: v }));
    for (const r of cvdCheckItems(items)) expect(r.pass, `${r.type} min ${r.min.toFixed(3)} ${JSON.stringify(r.failing)}`).toBe(true);
  });

  it('reports chart and status groups for a spec', () => {
    const spec = newSpec(c('#3b82f6'));
    const rep = cvdReport(spec);
    expect(rep.groups.map((g) => g.name)).toEqual(['chart', 'status']);
    expect(rep.groups[0].results.map((r) => r.type)).toEqual(['protan', 'deutan', 'tritan']);
    const okabe: DesignSpec = { ...spec, color: { ...spec.color, chart: OKABE_ITO_CHART, chartPreset: 'okabe-ito' } };
    expect(cvdReport(okabe).groups[0].results.every((r) => r.pass)).toBe(true);
    expect(toHex(OKABE_ITO[0])).toBe('#0072b2');
  });

  it.each(['#3b82f6', '#e11d48', '#16a34a', '#facc15', '#7c3aed', '#0b1020'])('keeps success, warning and error apart for %s in light and dark', (hex) => {
    const spec = newSpec(c(hex));
    for (const mode of ['light', 'dark'] as const) {
      const status = cvdReport(spec, mode).groups.find((g) => g.name === 'status')!;
      for (const r of status.results) expect(r.pass, `${hex} ${mode} ${r.type} ${r.min.toFixed(3)}`).toBe(true);
    }
  });
});
