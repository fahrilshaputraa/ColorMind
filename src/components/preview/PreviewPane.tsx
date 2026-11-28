import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Columns2, Eye, GitCompare, MousePointerClick, Moon, Monitor, ScanSearch, Smartphone, Sun, Tablet } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { SCREENS } from '../../preview/protocol.ts';
import type { AuditGroup, FromPreview, InspectInfo, PreviewLayer, ScreenId } from '../../preview/protocol.ts';
import { getPrimaryFrame } from './frameRegistry.ts';
import { AuditPanel } from './AuditPanel.tsx';
import { InspectPopover } from './InspectPopover.tsx';
import { useT } from '../../i18n/index.ts';
import type { Key } from '../../i18n/en.ts';
import { useSpecStore } from '../../spec/store.ts';
import { useUIStore, VIEWPORT_WIDTH } from '../../store/uiStore.ts';
import type { ViewMode, Viewport, Vision } from '../../store/uiStore.ts';
import { useCompareStore } from '../../store/compareStore.ts';
import type { DesignSpec, Mode } from '../../spec/types.ts';
import { PillButton, Segmented } from '../shared/Controls.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';
import { PreviewFrame } from './PreviewFrame.tsx';

const LAYERS: { id: PreviewLayer; key: Key }[] = [
  { id: 'style', key: 'layerStyle' },
  { id: 'components', key: 'layerComponents' },
  { id: 'screens', key: 'layerScreens' },
];
const SCREEN_KEYS: Record<ScreenId, Key> = { landing: 'screenLanding', login: 'screenLogin', dashboard: 'screenDashboard', mobile: 'screenMobile' };
const VISIONS: { id: Vision; key: Key }[] = [
  { id: 'normal', key: 'visionNormal' },
  { id: 'protanopia', key: 'visionProtanopia' },
  { id: 'deuteranopia', key: 'visionDeuteranopia' },
  { id: 'tritanopia', key: 'visionTritanopia' },
  { id: 'achromatopsia', key: 'visionAchromatopsia' },
];

/** Colour-vision simulation matrices applied to the frame as an SVG filter. */
function VisionFilters() {
  const m: Record<string, string> = {
    protanopia: '0.567 0.433 0 0 0 0.558 0.442 0 0 0 0 0.242 0.758 0 0 0 0 0 1 0',
    deuteranopia: '0.625 0.375 0 0 0 0.7 0.3 0 0 0 0 0.3 0.7 0 0 0 0 0 1 0',
    tritanopia: '0.95 0.05 0 0 0 0 0.433 0.567 0 0 0 0.475 0.525 0 0 0 0 0 1 0',
    achromatopsia: '0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0',
  };
  return (
    <svg width="0" height="0" className="absolute" aria-hidden focusable="false">
      <defs>
        {Object.entries(m).map(([id, values]) => (
          <filter key={id} id={`vision-${id}`}><feColorMatrix type="matrix" values={values} /></filter>
        ))}
      </defs>
    </svg>
  );
}

function useBox(ref: React.RefObject<HTMLElement | null>) {
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    read();
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return box;
}

export function PreviewPane() {
  const t = useT();
  const spec = useSpecStore((s) => s.spec)!;
  const { layer, screen, viewport, mode, vision, audit, inspect, set } = useUIStore();
  const [groups, setGroups] = useState<AuditGroup[]>([]);
  const [inspected, setInspected] = useState<{ info: InspectInfo; left: number; top: number } | null>(null);
  const { fixPair, fixAll } = useSpecStore();
  const stageRef = useRef<HTMLDivElement>(null);
  const box = useBox(stageRef);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 639px)').matches);
  useLayoutEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const compareA = useCompareStore((c) => c.a);
  const { start, swap, keepA, keepB } = useCompareStore();
  const vp: Viewport = narrow ? 'mobile' : viewport;
  const pad = narrow ? 12 : 24;

  const frames = useMemo(() => {
    const flat: Mode = mode === 'dark' ? 'dark' : 'light';
    const list: { id: string; label?: string; spec: DesignSpec; mode: Mode }[] = compareA
      ? [{ id: 'a', label: 'A', spec: compareA, mode: flat }, { id: 'b', label: 'B', spec, mode: flat }]
      : mode === 'both'
        ? [{ id: 'light', label: t('light'), spec, mode: 'light' }, { id: 'dark', label: t('dark'), spec, mode: 'dark' }]
        : [{ id: 'one', spec, mode: flat }];
    return list;
  }, [compareA, mode, spec, t]);

  const onEvent = (msg: FromPreview, frame: { rect: DOMRect; scale: number }) => {
    if (msg.type === 'audit') setGroups(msg.groups);
    else if (msg.type === 'inspect') {
      const pane = stageRef.current?.getBoundingClientRect();
      if (pane) setInspected({ info: msg.info, left: frame.rect.left - pane.left + msg.info.x * frame.scale, top: frame.rect.top - pane.top + msg.info.y * frame.scale });
    } else if (msg.type === 'action') {
      if (msg.action === 'fixAll') {
        const r = fixAll();
        if (r) toast[r.stuck.length ? 'error' : 'success'](r.stuck.length ? t('fixAllStuck', { fixed: r.fixed, stuck: r.stuck.length }) : t('fixAllDone', { fixed: r.fixed }));
      } else {
        const status = fixPair({ mode: msg.mode, fg: msg.fg, bg: msg.bg, min: msg.min });
        if (status === 'locked') toast.error(t('fixLocked', { fg: msg.fg, bg: msg.bg }));
        else if (status === 'far') toast.error(t('fixFar', { fg: msg.fg, bg: msg.bg }));
        else if (status === 'fixed') toast.success(t('fixed'));
      }
    }
  };
  const pickAudit = (id: string) => getPrimaryFrame()?.contentWindow?.postMessage({ source: 'tintwork', type: 'scroll', id }, window.location.origin);
  const tools = { audit, inspect };
  const many = frames.length > 1;
  const stack = many && narrow;
  const gap = 12;
  const labelH = many ? 26 : 0;
  const stage = { w: Math.max(0, box.w - pad * 2), h: Math.max(0, box.h - pad * 2) };
  const cell = {
    w: stack ? stage.w : many ? (stage.w - gap * (frames.length - 1)) / frames.length : stage.w,
    h: (stack ? (stage.h - gap * (frames.length - 1)) / frames.length : stage.h) - labelH,
  };
  const width = many && !narrow && vp === 'desktop' ? 1024 : VIEWPORT_WIDTH[vp];

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col bg-fog" aria-label={t('preview')}>
      <VisionFilters />
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-paper px-3 py-2 sm:px-4">
        <Segmented<PreviewLayer> label={t('previewLayer')} value={layer} onChange={(v) => set({ layer: v })} options={LAYERS.map((l) => ({ id: l.id, label: t(l.key) }))} />
        {layer === 'screens' && (
          <Segmented<ScreenId> label={t('previewScreen')} value={screen} onChange={(v) => set({ screen: v })} options={SCREENS.map((s) => ({ id: s, label: t(SCREEN_KEYS[s]) }))} />
        )}
        <div className="ml-auto flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
          <label className="flex h-9 items-center gap-2 rounded-pill border border-line bg-paper pr-2 pl-3 text-xs">
            <Eye className="size-4 text-muted" strokeWidth={ICON_STROKE} aria-hidden />
            <span className="sr-only">{t('vision')}</span>
            <select value={vision} onChange={(e) => set({ vision: e.target.value as Vision })} className="cursor-pointer bg-transparent font-medium focus-visible:outline-offset-4">
              {VISIONS.map((v) => <option key={v.id} value={v.id}>{t(v.key)}</option>)}
            </select>
          </label>
          <Segmented<Viewport>
            className="max-sm:hidden"
            label={t('viewport')}
            value={viewport}
            onChange={(v) => set({ viewport: v })}
            options={[
              { id: 'desktop', title: t('vpDesktop'), label: <Monitor className="size-4" strokeWidth={ICON_STROKE} aria-label={t('vpDesktop')} /> },
              { id: 'tablet', title: t('vpTablet'), label: <Tablet className="size-4" strokeWidth={ICON_STROKE} aria-label={t('vpTablet')} /> },
              { id: 'mobile', title: t('vpMobile'), label: <Smartphone className="size-4" strokeWidth={ICON_STROKE} aria-label={t('vpMobile')} /> },
            ]}
          />
          <Segmented<ViewMode>
            label={t('colorMode')}
            value={compareA && mode === 'both' ? 'light' : mode}
            onChange={(v) => set({ mode: v })}
            options={[
              { id: 'light', title: t('light'), label: <Sun className="size-4" strokeWidth={ICON_STROKE} aria-label={t('light')} /> },
              { id: 'dark', title: t('dark'), label: <Moon className="size-4" strokeWidth={ICON_STROKE} aria-label={t('dark')} /> },
              { id: 'both', title: compareA ? t('bothDisabled') : t('sideBySide'), label: <Columns2 className={`size-4 ${compareA ? 'opacity-40' : ''}`} strokeWidth={ICON_STROKE} aria-label={t('sideBySide')} /> },
            ]}
          />
          <PillButton aria-pressed={audit} onClick={() => { set({ audit: !audit }); setGroups([]); }} title={t('auditHint')} aria-label={t('audit')} className="max-md:w-9 max-md:px-0 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:hover:bg-ink/90">
            <ScanSearch className="size-4" strokeWidth={ICON_STROKE} aria-hidden />
            <span className="max-md:sr-only">{t('audit')}</span>
          </PillButton>
          <PillButton aria-pressed={inspect} onClick={() => { set({ inspect: !inspect }); setInspected(null); }} title={t('inspectHint')} aria-label={t('inspect')} className="max-md:w-9 max-md:px-0 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:hover:bg-ink/90">
            <MousePointerClick className="size-4" strokeWidth={ICON_STROKE} aria-hidden />
            <span className="max-md:sr-only">{t('inspect')}</span>
          </PillButton>
          <PillButton aria-pressed={!!compareA} onClick={() => (compareA ? keepB() : start())} title={t('compareHint')} aria-label={t('compare')} className="max-md:w-9 max-md:px-0 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper aria-pressed:hover:bg-ink/90">
            <GitCompare className="size-4" strokeWidth={ICON_STROKE} aria-hidden />
            <span className="max-md:sr-only">{t('compareShort')}</span>
          </PillButton>
        </div>
      </div>

      {compareA && (
        <div role="region" aria-label={t('compare')} className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-peach px-3 py-2 text-sienna animate-fade-in sm:px-4">
          <p className="mr-auto text-xs font-medium">{t('compareActive')}</p>
          <PillButton onClick={swap}><ArrowLeftRight className="size-3.5" strokeWidth={ICON_STROKE} aria-hidden />{t('swap')}</PillButton>
          <PillButton onClick={keepA}>{t('keepA')}</PillButton>
          <PillButton variant="solid" onClick={keepB}>{t('keepB')}</PillButton>
        </div>
      )}

      <div className={`flex min-h-0 flex-1 ${audit ? 'flex-col lg:flex-row' : ''}`}>
        <div ref={stageRef} className="relative min-h-0 min-w-0 flex-1 bg-dots" style={{ padding: pad }} onPointerDown={(e) => { if (inspected && !(e.target as HTMLElement).closest('[role=dialog]')) setInspected(null); }}>
          <div className={`flex size-full justify-center ${stack ? 'flex-col items-center' : 'items-start'}`} style={{ gap }}>
            {cell.w > 0 && cell.h > 0 && frames.map((f, i) => (
              <div key={f.id} className="flex min-w-0 flex-col items-center" style={{ gap: 4 }}>
                {f.label && <span className="inline-flex h-[22px] items-center rounded-pill bg-ink px-3 text-xs font-medium text-paper">{f.label}</span>}
                <PreviewFrame
                  primary={i === frames.length - 1 && !!compareA ? true : i === 0 && !compareA}
                  state={{ spec: f.spec, mode: f.mode, layer, screen, tools }}
                  onEvent={onEvent}
                  width={width}
                  box={{ w: cell.w, h: cell.h }}
                  title={f.label ? `${t('previewTitle')} ${f.label}` : t('previewTitle')}
                  filter={vision === 'normal' ? undefined : `url(#vision-${vision})`}
                />
              </div>
            ))}
          </div>
          {inspect && inspected && (
            <InspectPopover info={inspected.info} mode={frames[frames.length - 1].mode} anchor={{ left: inspected.left, top: inspected.top }} bounds={{ w: box.w, h: box.h }} onClose={() => setInspected(null)} />
          )}
          {inspect && !inspected && <p className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 rounded-pill bg-ink px-3 py-1 text-xs font-medium text-paper animate-fade-in">{t('inspectPrompt')}</p>}
        </div>
        {audit && <AuditPanel groups={groups} onPick={pickAudit} className="max-h-[38%] border-t lg:max-h-none lg:w-72 lg:shrink-0 lg:border-t-0 lg:border-l" />}
      </div>
    </section>
  );
}
