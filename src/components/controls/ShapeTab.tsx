import { useT } from '../../i18n/index.ts';
import type { Key } from '../../i18n/en.ts';
import { SHADOW_PRESETS } from '../../spec/defaults.ts';
import type { ShadowPreset } from '../../spec/defaults.ts';
import { useSpecStore } from '../../spec/store.ts';
import { RADIUS_KEYS } from '../../spec/types.ts';
import { Section, Segmented, Slider } from '../shared/Controls.tsx';

const RADIUS_LABEL: Record<(typeof RADIUS_KEYS)[number], Key> = {
  card: 'radiusCard', button: 'radiusButton', input: 'radiusInput', badge: 'radiusBadge', image: 'radiusImage',
};
const SHADOW_KEYS: Record<ShadowPreset, Key> = { none: 'shadowNone', soft: 'shadowSoft', medium: 'shadowMedium', strong: 'shadowStrong' };

function currentShadow(sm: string): ShadowPreset | null {
  return (Object.keys(SHADOW_PRESETS) as ShadowPreset[]).find((k) => SHADOW_PRESETS[k].sm === sm) ?? null;
}

export function ShapeTab() {
  const t = useT();
  const spec = useSpecStore((s) => s.spec)!;
  const { setSpaceBase, setRadius, setShadowPreset } = useSpecStore();
  const active = currentShadow(spec.shadow.sm);
  return (
    <>
      <Section title={t('spacing')} hint={t('spacingHint')}>
        <Slider label={t('spaceUnit')} value={spec.space.base} min={2} max={8} step={0.5} display={`${spec.space.base}px`} onChange={setSpaceBase} />
        <ul className="flex items-end gap-2 rounded-field border border-line p-3" aria-hidden>
          {[1, 2, 3, 4, 6, 8].map((n) => (
            <li key={n} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="block w-full rounded-sm bg-ink" style={{ height: n * spec.space.base }} />
              <span className="font-mono text-[11px] text-muted">{n}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('radius')} hint={t('radiusHint')}>
        {RADIUS_KEYS.map((k) => {
          const v = spec.radius[k];
          const pill = v >= 999;
          return (
            <div key={k} className="flex items-end gap-3">
              <div className="min-w-0 flex-1">
                <Slider label={t(RADIUS_LABEL[k])} value={pill ? 32 : v} min={0} max={32} display={pill ? t('pill') : `${v}px`} onChange={(n) => setRadius(k, n)} />
              </div>
              <button
                type="button"
                aria-pressed={pill}
                onClick={() => setRadius(k, pill ? 12 : 999)}
                className={`press mb-0.5 h-7 cursor-pointer rounded-pill border px-3 text-xs font-medium ${pill ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-muted hover:text-ink'}`}
              >
                {t('pill')}
              </button>
            </div>
          );
        })}
        <div className="flex items-center gap-3 rounded-field border border-line p-3" aria-hidden>
          <span className="h-10 flex-1 border border-line bg-fog" style={{ borderRadius: Math.min(spec.radius.card, 24) }} />
          <span className="h-10 w-24 bg-ink" style={{ borderRadius: Math.min(spec.radius.button, 20) }} />
        </div>
      </Section>

      <Section title={t('shadow')} hint={t('shadowHint')}>
        <Segmented<ShadowPreset> label={t('shadow')} value={active ?? 'soft'} onChange={setShadowPreset} options={(Object.keys(SHADOW_PRESETS) as ShadowPreset[]).map((k) => ({ id: k, label: t(SHADOW_KEYS[k]) }))} />
        <ul className="grid grid-cols-3 gap-3 rounded-field bg-fog p-4" aria-hidden>
          {(['sm', 'md', 'lg'] as const).map((k) => (
            <li key={k} className="flex h-14 items-center justify-center bg-paper text-xs font-medium text-muted" style={{ boxShadow: spec.shadow[k], borderRadius: Math.min(spec.radius.card, 16) }}>{k}</li>
          ))}
        </ul>
      </Section>
    </>
  );
}
