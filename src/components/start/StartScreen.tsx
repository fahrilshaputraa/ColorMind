import { useState } from 'react';
import { ArrowRight, Compass, FileText, Shuffle, Wand2 } from 'lucide-react';
import { COMMUNITY_PRESETS } from '../../constants/community.ts';
import { useT } from '../../i18n/index.ts';
import { randomBrand } from '../../spec/generate.ts';
import { QUICK_BRANDS as QUICK } from '../../spec/presets.ts';
import { parseColor } from '../../spec/parseColor.ts';
import { useSpecStore } from '../../spec/store.ts';
import { useUIStore } from '../../store/uiStore.ts';
import { ColorField } from '../shared/ColorField.tsx';
import { PillButton } from '../shared/Controls.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';

const card = 'flex flex-col rounded-card border border-line bg-paper p-6';

function Door({ icon: Icon, title, text, children }: { icon: typeof Compass; title: string; text: string; children: React.ReactNode }) {
  return (
    <article className={`${card} animate-rise-in`}>
      <div className="flex items-center justify-between">
        <span className="inline-flex size-11 items-center justify-center rounded-full bg-peach text-sienna"><Icon className="size-5" strokeWidth={ICON_STROKE} aria-hidden /></span>
      </div>
      <h2 className="mt-5 mb-1.5 font-serif text-2xl leading-tight">{title}</h2>
      <p className="mb-5 text-sm text-muted">{text}</p>
      <div className="mt-auto space-y-3">{children}</div>
    </article>
  );
}

export function StartScreen() {
  const t = useT();
  const startFromBrand = useSpecStore((s) => s.startFromBrand);
  const setUi = useUIStore((s) => s.set);
  const [color, setColor] = useState(() => (parseColor(QUICK[0]) as { value: string }).value);
  const samples = COMMUNITY_PRESETS.slice(0, 3);

  return (
    <main className="custom-scrollbar min-h-0 flex-1 overflow-y-auto bg-fog bg-dots px-4 py-10 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <h2 className="mb-3 max-w-[18ch] font-serif text-4xl leading-[1.1] tracking-tight sm:text-5xl">{t('startTitle')}</h2>
        <p className="mb-10 max-w-[56ch] text-base text-muted">{t('startText')}</p>

        <div className="grid gap-4 lg:grid-cols-3">
          <Door icon={FileText} title={t('doorImport')} text={t('doorImportText')}>
            <PillButton variant="solid" className="w-full" onClick={() => setUi({ importOpen: true })}>{t('chooseFile')} / {t('load')}<ArrowRight className="size-3.5" strokeWidth={ICON_STROKE} /></PillButton>
          </Door>

          <Door icon={Compass} title={t('doorPreset')} text={t('doorPresetText')}>
            <ul className="flex flex-col gap-2" aria-hidden>
              {samples.map((p) => (
                <li key={p.id} className="flex h-8 overflow-hidden rounded-[10px] border border-line">{p.colors.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</li>
              ))}
            </ul>
            <PillButton variant="solid" className="w-full" onClick={() => setUi({ presetsOpen: true })}>{t('browsePresets')}<ArrowRight className="size-3.5" strokeWidth={ICON_STROKE} /></PillButton>
          </Door>

          <Door icon={Wand2} title={t('doorGenerate')} text={t('doorGenerateText')}>
            <ColorField label={t('brandColor')} value={color} onCommit={setColor} />
            <ul className="flex gap-2" aria-label={t('quickColors')}>
              {QUICK.map((hex) => (
                <li key={hex}>
                  <button type="button" aria-label={hex} onClick={() => { const p = parseColor(hex); if (p.ok) setColor(p.value); }}
                    className="press size-7 cursor-pointer rounded-full border border-line" style={{ background: hex }} />
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <PillButton variant="solid" className="flex-1" onClick={() => startFromBrand(color)}>{t('generate')}<ArrowRight className="size-3.5" strokeWidth={ICON_STROKE} /></PillButton>
              <PillButton onClick={() => startFromBrand(randomBrand())}><Shuffle className="size-3.5" strokeWidth={ICON_STROKE} />{t('surprise')}</PillButton>
            </div>
          </Door>
        </div>
      </div>
    </main>
  );
}
