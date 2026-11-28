import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, Lock, LockOpen, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { useT } from '../../i18n/index.ts';
import type { Key } from '../../i18n/en.ts';
import { toHex } from '../../spec/color.ts';
import { similarRoles, violations } from '../../spec/contrast.ts';
import { generateVariants } from '../../spec/generate.ts';
import { useSpecStore } from '../../spec/store.ts';
import { HARMONIES, ROLES, STOPS } from '../../spec/types.ts';
import type { ColorRole, DesignSpec, Harmony, Stop } from '../../spec/types.ts';
import { ColorField } from '../shared/ColorField.tsx';
import { PillButton, Section, SelectField, Slider } from '../shared/Controls.tsx';
import { useUIStore } from '../../store/uiStore.ts';
import { IconButton, ICON_STROKE } from '../shared/IconButton.tsx';

const HARMONY_KEYS: Record<Harmony, Key> = {
  analogous: 'harmonyAnalogous', complementary: 'harmonyComplementary', split: 'harmonySplit', triadic: 'harmonyTriadic', mono: 'harmonyMono',
};

const HARMONY_SHORT: Record<Harmony, Key> = {
  analogous: 'harmonyShortAnalogous', complementary: 'harmonyShortComplementary', split: 'harmonyShortSplit', triadic: 'harmonyShortTriadic', mono: 'harmonyShortMono',
};

const ROLE_GROUPS: { key: Key; roles: ColorRole[] }[] = [
  { key: 'groupSurfaces', roles: ['canvas', 'surface', 'surface-alt', 'border', 'divider'] },
  { key: 'groupText', roles: ['text', 'text-muted', 'text-subtle'] },
  { key: 'groupActions', roles: ['primary', 'on-primary', 'primary-hover', 'accent', 'on-accent', 'focus-ring'] },
  { key: 'groupStatus', roles: ['success', 'on-success', 'warning', 'on-warning', 'error', 'on-error', 'info', 'on-info'] },
];

const scaleOf = (spec: DesignSpec, id: string) => spec.color.scales.find((s) => s.id === id)!;

function ScaleStrip({ spec, id }: { spec: DesignSpec; id: string }) {
  const s = scaleOf(spec, id);
  return (
    <ol className="flex h-8 overflow-hidden rounded-field border border-line" aria-label={`${s.name} scale`}>
      {STOPS.map((st) => (
        <li key={st} className="relative flex-1" style={{ background: s.stops[st] }} title={`${st} ${toHex(s.stops[st])}`}>
          {st === s.anchor.stop && <span className="absolute inset-0 m-auto size-1.5 rounded-full" style={{ background: s.on[st] }} aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

function Brand({ spec }: { spec: DesignSpec }) {
  const t = useT();
  const { setBrand, setBrandStop, setName } = useSpecStore();
  const brand = scaleOf(spec, 'brand');
  const [name, setLocalName] = useState(spec.meta.name);
  useEffect(() => setLocalName(spec.meta.name), [spec.meta.name]);
  return (
    <Section title={t('brand')} hint={t('brandHint')}>
      <div>
        <label htmlFor="project-name" className="mb-1.5 block text-xs font-medium text-muted">{t('projectName')}</label>
        <input
          id="project-name"
          value={name}
          maxLength={32}
          onChange={(e) => { setLocalName(e.target.value); setName(e.target.value); }}
          className="h-10 w-full rounded-field border border-line bg-paper px-3 text-sm focus-visible:border-ink"
        />
      </div>
      <ColorField label={t('brandColor')} value={brand.anchor.value} onCommit={setBrand} />
      <SelectField
        label={t('anchorStop')}
        value={spec.color.generator.brandStop === null ? 'auto' : String(spec.color.generator.brandStop)}
        onChange={(v) => setBrandStop(v === 'auto' ? null : (Number(v) as Stop))}
        options={[{ id: 'auto', label: t('anchorAuto', { stop: brand.anchor.stop }) }, ...STOPS.map((s) => ({ id: String(s), label: String(s) }))]}
      />
      <ScaleStrip spec={spec} id="brand" />
    </Section>
  );
}

function Accent({ spec }: { spec: DesignSpec }) {
  const t = useT();
  const { setAccent, setHarmony } = useSpecStore();
  const g = spec.color.generator;
  return (
    <Section title={t('accent')} hint={t('accentHint')}>
      <SelectField label={t('harmony')} value={g.harmony} onChange={(v) => setHarmony(v as Harmony)} options={HARMONIES.map((h) => ({ id: h, label: t(HARMONY_KEYS[h]) }))} />
      <ColorField label={t('accentColor')} value={scaleOf(spec, 'accent').anchor.value} onCommit={setAccent} />
      {!g.accentLinked && <PillButton onClick={() => setAccent(null)}><RefreshCw className="size-3.5" strokeWidth={ICON_STROKE} />{t('followHarmony')}</PillButton>}
      <ScaleStrip spec={spec} id="accent" />
    </Section>
  );
}

function Variants({ spec }: { spec: DesignSpec }) {
  const t = useT();
  const apply = useSpecStore((s) => s.applyGenerator);
  const brandValue = scaleOf(spec, 'brand').anchor.value;
  const [seed, setSeed] = useState(0);
  const variants = useMemo(() => generateVariants(spec), [brandValue, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const shuffle = () => setSeed((n) => n + 1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.target !== document.body || e.repeat) return;
      e.preventDefault();
      shuffle();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Section
      title={t('variants')}
      hint={t('variantsHint')}
      action={<PillButton onClick={shuffle}><RefreshCw className="size-3.5" strokeWidth={ICON_STROKE} />{t('shuffle')}<kbd className="hidden rounded-sm lg:inline bg-mist px-1.5 font-sans text-[11px] text-muted">{t('space')}</kbd></PillButton>}
    >
      <ul className="grid grid-cols-3 gap-2">
        {variants.map((v, i) => {
          const r = v.color.roles;
          const g = v.color.generator;
          return (
            <li key={`${seed}-${i}`}>
              <button
                type="button"
                onClick={() => apply({ harmony: g.harmony, accentOffset: g.accentOffset, neutralTint: v.color.neutralTint })}
                aria-label={t('applyVariant', { name: t(HARMONY_KEYS[g.harmony]) })}
                title={t(HARMONY_KEYS[g.harmony])}
                className="press group w-full cursor-pointer rounded-field border border-line p-1.5 text-left hover:border-ink"
              >
                <span className="flex h-20 flex-col justify-between rounded-[10px] p-2" style={{ background: r.canvas.light, color: r.text.light }}>
                  <span className="block h-1.5 w-8 rounded-full" style={{ background: r.text.light }} />
                  <span className="flex items-end gap-1.5">
                    <span className="block h-5 flex-1 rounded-md" style={{ background: r.primary.light }} />
                    <span className="block size-5 rounded-full" style={{ background: r.accent.light }} />
                  </span>
                </span>
                <span className="mt-1.5 block truncate px-0.5 text-[11px] font-medium text-muted">{t(HARMONY_SHORT[g.harmony])}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Neutrals({ spec }: { spec: DesignSpec }) {
  const t = useT();
  const set = useSpecStore((s) => s.setNeutralTint);
  return (
    <Section title={t('neutrals')} hint={t('neutralsHint')}>
      <Slider label={t('tint')} value={Math.round(spec.color.neutralTint * 100)} min={0} max={100} display={`${Math.round(spec.color.neutralTint * 100)}%`} onChange={(n) => set(n / 100)} />
      <ScaleStrip spec={spec} id="neutral" />
    </Section>
  );
}

function ChartPalette({ spec }: { spec: DesignSpec }) {
  const t = useT();
  const set = useSpecStore((s) => s.setChartPreset);
  return (
    <Section title={t('chartPalette')} hint={t('chartPaletteHint')}>
      <SelectField
        label={t('chartSource')}
        value={spec.color.chartPreset ?? 'brand'}
        onChange={(v) => set(v as 'brand' | 'okabe-ito')}
        options={[{ id: 'brand', label: t('chartBrand') }, { id: 'okabe-ito', label: t('chartOkabe') }]}
      />
      <ul className="flex h-8 overflow-hidden rounded-field border border-line" aria-label={t('chartPalette')}>
        {spec.color.chart.map((c, i) => <li key={i} className="flex-1" style={{ background: c }} title={toHex(c)} />)}
      </ul>
    </Section>
  );
}

function Status({ spec }: { spec: DesignSpec }) {
  const t = useT();
  return (
    <Section title={t('status')} hint={t('statusHint')}>
      <ul className="grid grid-cols-2 gap-2">
        {(['success', 'warning', 'error', 'info'] as const).map((k) => {
          const r = spec.color.roles[k];
          const o = spec.color.roles[`on-${k}` as ColorRole];
          return (
            <li key={k} className="flex items-center gap-2 rounded-field border border-line p-1.5">
              <span className="flex size-8 items-center justify-center rounded-full text-[11px] font-semibold" style={{ background: r.light, color: o.light }}>Aa</span>
              <span className="flex size-8 items-center justify-center rounded-full text-[11px] font-semibold" style={{ background: r.dark, color: o.dark }}>Aa</span>
              <span className="min-w-0 truncate text-xs font-medium capitalize">{k}</span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function RoleRow({ spec, role, flagged }: { spec: DesignSpec; role: ColorRole; flagged: boolean }) {
  const t = useT();
  const { setRole, toggleLock } = useSpecStore();
  const [open, setOpen] = useState(false);
  const focus = useUIStore((s) => s.focusRole);
  const li = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focus?.role !== role) return;
    setOpen(true);
    li.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focus, role]);
  const rc = spec.color.roles[role];
  return (
    <li ref={li} className="rounded-field border border-line">
      <div className="flex items-center gap-2 p-1.5">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="press flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-field px-1 py-0.5 text-left">
          <span className="flex shrink-0">
            {(['light', 'dark'] as const).map((m) => (
              <span key={m} className="-mr-2 size-7 rounded-full border-2 border-paper outline outline-1 outline-line" style={{ background: rc[m] }} aria-hidden />
            ))}
          </span>
          <span className="ml-3 min-w-0 flex-1">
            <span className="flex items-center gap-1.5 truncate text-xs font-medium">{role}{!rc.locked && <span className="rounded-pill bg-mist px-1.5 text-[10px] font-medium text-muted">{t('autoTag')}</span>}{rc.source === 'imported' && <span className="rounded-pill bg-peach px-1.5 text-[10px] font-medium text-sienna">{t('importedTag')}</span>}</span>
            <span className="block truncate font-mono text-[11px] text-muted">{toHex(rc.light)} / {toHex(rc.dark)}</span>
          </span>
          {flagged && <AlertTriangle className="size-4 shrink-0 text-danger" strokeWidth={ICON_STROKE} aria-label={t('hasIssue')} />}
          <ChevronDown className={`size-4 shrink-0 text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`} strokeWidth={ICON_STROKE} aria-hidden />
        </button>
        <IconButton
          label={rc.locked ? t('unlockRole', { role }) : t('lockRole', { role })}
          icon={rc.locked ? Lock : LockOpen}
          onClick={() => toggleLock(role)}
          aria-pressed={rc.locked}
          className="size-8"
        />
      </div>
      {open && (
        <div className="grid gap-3 border-t border-line p-3 animate-fade-in">
          <ColorField label={`${role} - ${t('light')}`} value={rc.light} onCommit={(v) => setRole(role, 'light', v)} />
          <ColorField label={`${role} - ${t('dark')}`} value={rc.dark} onCommit={(v) => setRole(role, 'dark', v)} />
          <p className="text-xs text-muted">{rc.locked ? t('lockedNote') : t('autoNote')}</p>
        </div>
      )}
    </li>
  );
}

function Roles({ spec }: { spec: DesignSpec }) {
  const t = useT();
  const issues = useMemo(() => violations(spec), [spec]);
  const similar = useMemo(() => similarRoles(spec), [spec]);
  const flagged = new Set<ColorRole>(issues.flatMap((v) => [v.fg, v.bg]));
  const seen = new Set<string>();
  const similarUnique = similar.filter((s) => (seen.has(`${s.a}|${s.b}`) ? false : (seen.add(`${s.a}|${s.b}`), true)));
  return (
    <Section title={t('roles')} hint={issues.length ? t('issuesCount', { n: issues.length }) : t('rolesHint')}>
      {similarUnique.length > 0 && (
        <p className="flex items-start gap-2 rounded-field bg-peach px-3 py-2 text-xs text-sienna" role="status">
          <AlertTriangle className="mt-0.5 size-3.5 shrink-0" strokeWidth={ICON_STROKE} aria-hidden />
          {t('similarWarning', { pairs: similarUnique.map((s) => `${s.a} / ${s.b}`).join(', ') })}
        </p>
      )}
      {issues.length > 0 && (
        <ul className="space-y-1 text-xs text-danger" aria-label={t('issues')}>
          {issues.slice(0, 5).map((v, i) => (
            <li key={i}>{v.mode}: {v.fg} / {v.bg} {v.kind === 'contrast' ? `${v.ratio.toFixed(2)}:1 (${v.min}:1)` : `dL ${v.ratio.toFixed(2)} (${v.min})`}</li>
          ))}
          {issues.length > 5 && <li>+{issues.length - 5}</li>}
        </ul>
      )}
      {ROLE_GROUPS.map((g) => (
        <div key={g.key}>
          <h4 className="mb-1.5 text-xs font-medium text-muted">{t(g.key)}</h4>
          <ul className="space-y-1.5">{g.roles.filter((r) => ROLES.includes(r)).map((r) => <RoleRow key={r} spec={spec} role={r} flagged={flagged.has(r)} />)}</ul>
        </div>
      ))}
    </Section>
  );
}

function Custom({ spec }: { spec: DesignSpec }) {
  const t = useT();
  const { addCustom, updateCustom, removeCustom } = useSpecStore();
  return (
    <Section title={t('custom')} hint={t('customHint')} action={<PillButton onClick={() => addCustom(scaleOf(spec, 'accent').anchor.value)}><Plus className="size-3.5" strokeWidth={ICON_STROKE} />{t('add')}</PillButton>}>
      {spec.color.custom.length === 0 ? (
        <p className="rounded-field border border-dashed border-line p-4 text-center text-xs text-muted">{t('customEmpty')}</p>
      ) : (
        <ul className="space-y-2">
          {spec.color.custom.map((c) => (
            <li key={c.id} className="space-y-2 rounded-field border border-line p-2">
              <div className="flex items-center gap-2">
                <input
                  aria-label={t('colorName')}
                  value={c.name}
                  maxLength={32}
                  onChange={(e) => updateCustom(c.id, { name: e.target.value })}
                  className="h-8 min-w-0 flex-1 rounded-field border border-transparent bg-fog px-2.5 text-xs font-medium focus-visible:border-ink"
                />
                <IconButton label={t('remove', { name: c.name })} icon={Trash2} onClick={() => removeCustom(c.id)} className="size-8" />
              </div>
              <ColorField compact label={c.name} value={c.value} onCommit={(v) => updateCustom(c.id, { value: v })} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function ColorTab() {
  const spec = useSpecStore((s) => s.spec);
  if (!spec) return null;
  return (
    <>
      <Brand spec={spec} />
      <Variants spec={spec} />
      <Accent spec={spec} />
      <Neutrals spec={spec} />
      <ChartPalette spec={spec} />
      <Status spec={spec} />
      <Roles spec={spec} />
      <Custom spec={spec} />
    </>
  );
}
