import { converter } from './culori.ts';
import { distance, lch } from './color.ts';
import type { ColorValue, DesignSpec, Mode } from './types.ts';

export type Cvd = 'protan' | 'deutan' | 'tritan';
export const CVD_TYPES: Cvd[] = ['protan', 'deutan', 'tritan'];
export const MIN_CVD_DISTANCE = 0.1;

/** Machado, Oliveira and Fernandes (2009), severity 1.0, applied in linear sRGB. */
const MATRIX: Record<Cvd, number[][]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.303900]],
};

const toRgb = converter('rgb');
const toLinear = (u: number) => (u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4);
const toGamma = (u: number) => (u <= 0.0031308 ? u * 12.92 : 1.055 * u ** (1 / 2.4) - 0.055);
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** The colour as someone with the given deficiency sees it, as an OKLCH string. */
export function simulate(value: ColorValue, type: Cvd): ColorValue {
  const { l, c, h } = lch(value);
  const rgb = toRgb({ mode: 'oklch', l, c, h });
  const lin = [rgb.r, rgb.g, rgb.b].map((x) => toLinear(clamp(x)));
  const m = MATRIX[type];
  const out = m.map((row) => clamp(row[0] * lin[0] + row[1] * lin[1] + row[2] * lin[2]));
  const back = converter('oklch')({ mode: 'rgb', r: toGamma(out[0]), g: toGamma(out[1]), b: toGamma(out[2]) });
  return `oklch(${back.l.toFixed(5)} ${(back.c || 0).toFixed(5)} ${(back.h ?? 0).toFixed(3)})`;
}

export interface CvdItem { label: string; value: ColorValue }
export interface CvdPair { a: string; b: string; distance: number }
export interface CvdTypeResult {
  type: Cvd;
  pass: boolean;
  min: number;
  failing: CvdPair[];
  simulated: { label: string; value: ColorValue }[];
}
export interface CvdReport {
  pass: boolean;
  groups: { name: 'chart' | 'status'; results: CvdTypeResult[] }[];
}

export function cvdCheckItems(items: CvdItem[], threshold = MIN_CVD_DISTANCE): CvdTypeResult[] {
  return CVD_TYPES.map((type) => {
    const sim = items.map((i) => ({ label: i.label, value: simulate(i.value, type) }));
    const failing: CvdPair[] = [];
    let min = Infinity;
    for (let i = 0; i < sim.length; i++) {
      for (let j = i + 1; j < sim.length; j++) {
        const d = distance(sim[i].value, sim[j].value);
        min = Math.min(min, d);
        if (d < threshold) failing.push({ a: sim[i].label, b: sim[j].label, distance: d });
      }
    }
    return { type, pass: failing.length === 0, min, failing, simulated: sim };
  });
}

/** Chart colours, and success / warning / error, must stay distinguishable under protan, deutan and tritan. */
export function cvdReport(spec: DesignSpec, mode: Mode = 'light'): CvdReport {
  const chart = spec.color.chart.map((value, i) => ({ label: `chart ${i + 1}`, value }));
  const r = spec.color.roles;
  const status = (['success', 'warning', 'error'] as const).map((k) => ({ label: k, value: r[k][mode] }));
  const groups = [
    { name: 'chart' as const, results: cvdCheckItems(chart) },
    { name: 'status' as const, results: cvdCheckItems(status) },
  ];
  return { pass: groups.every((g) => g.results.every((x) => x.pass)), groups };
}
