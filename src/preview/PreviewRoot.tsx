import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { googleFontsUrl, previewVars } from '../spec/cssVars.ts';
import { inspectElement, runAudit } from './audit.ts';
import type { Mark } from './audit.ts';
import { isToPreview, sendToHost } from './protocol.ts';
import type { PreviewState } from './protocol.ts';
import { annotate } from './roles.ts';
import { Components } from './layers/Components.tsx';
import { StyleGuide } from './layers/StyleGuide.tsx';
import { Dashboard } from './screens/Dashboard.tsx';
import { Landing } from './screens/Landing.tsx';
import { Login } from './screens/Login.tsx';
import { MobileApp } from './screens/MobileApp.tsx';

export function ScreenView({ screen, name }: { screen: PreviewState['screen']; name: string }) {
  switch (screen) {
    case 'landing': return <Landing name={name} />;
    case 'login': return <Login name={name} />;
    case 'dashboard': return <Dashboard name={name} />;
    case 'mobile': return <MobileApp name={name} />;
  }
}

interface Box { l: number; t: number; w: number; h: number }
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { l: r.left + window.scrollX, t: r.top + window.scrollY, w: r.width, h: r.height };
};

const AUDIT = 'oklch(0.62 0.26 20)';
const FLASH = 'oklch(0.75 0.17 85)';

/** Outlines and numbered badges for the audit, drawn above the page without touching its layout. */
function Overlay({ marks, hover, flash }: { marks: { n: number; box: Box; id: string }[]; hover: Box | null; flash: string | null }) {
  return (
    <div aria-hidden style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, zIndex: 2147483000, pointerEvents: 'none' }}>
      {marks.map((m, i) => (
        <div key={i} style={{ position: 'absolute', left: m.box.l - 2, top: m.box.t - 2, width: m.box.w + 4, height: m.box.h + 4, outline: `2px solid ${m.id === flash ? FLASH : AUDIT}`, outlineOffset: 0, borderRadius: 4 }}>
          <span style={{ position: 'absolute', top: -11, left: -11, minWidth: 20, height: 20, padding: '0 5px', borderRadius: 10, background: m.id === flash ? FLASH : AUDIT, color: 'oklch(1 0 0)', font: '600 11px/20px system-ui, sans-serif', textAlign: 'center', boxShadow: '0 0 0 2px oklch(1 0 0)' }}>{m.n}</span>
        </div>
      ))}
      {hover && <div style={{ position: 'absolute', left: hover.l, top: hover.t, width: hover.w, height: hover.h, outline: '2px solid oklch(0.62 0.2 260)', outlineOffset: -1, background: 'oklch(0.62 0.2 260 / 0.12)' }} />}
    </div>
  );
}

export function PreviewRoot() {
  const [state, setState] = useState<PreviewState | null>(null);
  const applied = useRef<string[]>([]);
  const [marks, setMarks] = useState<{ n: number; box: Box; id: string }[]>([]);
  const [hover, setHover] = useState<Box | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const markRefs = useRef<Mark[]>([]);
  const lastSig = useRef('');

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !isToPreview(e.data)) return;
      if (e.data.type === 'state') setState(e.data.state);
      else {
        const id = e.data.id;
        const m = markRefs.current.find((x) => x.groupId === id);
        if (m) {
          const r = m.el.getBoundingClientRect();
          window.scrollTo({ top: Math.max(0, r.top + window.scrollY - window.innerHeight / 2 + r.height / 2), behavior: 'smooth' });
          setFlash(id);
          window.setTimeout(() => setFlash(null), 1600);
        }
      }
    };
    window.addEventListener('message', onMessage);
    window.parent.postMessage({ source: 'tintwork', type: 'ready' }, window.location.origin);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useLayoutEffect(() => {
    if (!state) return;
    const root = document.documentElement;
    const vars = previewVars(state.spec, state.mode);
    for (const stale of applied.current) if (!(stale in vars)) root.style.removeProperty(stale);
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    applied.current = Object.keys(vars);
    root.dataset.mode = state.mode;
    root.style.colorScheme = state.mode;
  }, [state]);

  const fontsUrl = state ? googleFontsUrl(state.spec) : null;
  useEffect(() => {
    if (!fontsUrl) return;
    let link = document.getElementById('pv-fonts') as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement('link');
      link.id = 'pv-fonts';
      link.rel = 'stylesheet';
      link.crossOrigin = 'anonymous';
      document.head.appendChild(link);
    }
    link.href = fontsUrl;
  }, [fontsUrl]);

  // Annotate elements with data-roles, then audit when asked. Re-run when the page changes size or content.
  const spec = state?.spec;
  const mode = state?.mode;
  const audit = state?.tools.audit ?? false;
  const layerKey = state ? `${state.layer}:${state.screen}` : '';
  const refresh = useCallback(() => {
    if (!spec || !mode) return;
    annotate(document.body);
    if (!audit) { markRefs.current = []; lastSig.current = ''; setMarks((m) => (m.length ? [] : m)); return; }
    const res = runAudit(document.body, spec, mode);
    markRefs.current = res.marks;
    const next = res.marks.slice(0, 160).map((m) => ({ n: m.n, id: m.groupId, box: boxOf(m.el) }));
    const sig = JSON.stringify([next, res.groups]);
    if (sig === lastSig.current) return;
    lastSig.current = sig;
    setMarks(next);
    sendToHost({ type: 'audit', groups: res.groups });
  }, [spec, mode, audit]);

  useEffect(() => {
    if (!state) return;
    let raf = 0;
    const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(refresh); };
    schedule();
    const t = window.setTimeout(schedule, 350); // fonts and images settle after first paint
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    window.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(t); mo.disconnect(); window.removeEventListener('resize', schedule); };
  }, [state, refresh, layerKey]);

  // Click to inspect.
  const inspect = state?.tools.inspect ?? false;
  useEffect(() => {
    if (!inspect) { setHover(null); return; }
    const pick = (t: EventTarget | null) => (t instanceof Element ? t.closest('[data-roles]') ?? t : null);
    const onMove = (e: MouseEvent) => { const el = pick(e.target); setHover(el && el !== document.body && el !== document.documentElement ? boxOf(el) : null); };
    const onClick = (e: MouseEvent) => {
      const el = pick(e.target);
      if (!el) return;
      e.preventDefault();
      e.stopPropagation();
      sendToHost({ type: 'inspect', info: inspectElement(el, e.clientX, e.clientY) });
    };
    document.addEventListener('mousemove', onMove, true);
    document.addEventListener('click', onClick, true);
    document.documentElement.style.cursor = 'crosshair';
    return () => {
      document.removeEventListener('mousemove', onMove, true);
      document.removeEventListener('click', onClick, true);
      document.documentElement.style.cursor = '';
      setHover(null);
    };
  }, [inspect]);

  if (!state) return null;
  const name = state.spec.meta.name || 'Northwind';
  return (
    <>
      {state.layer === 'style' && <StyleGuide spec={state.spec} mode={state.mode} screen={state.screen} />}
      {state.layer === 'components' && <Components spec={state.spec} />}
      {state.layer === 'screens' && <ScreenView screen={state.screen} name={name} />}
      <Overlay marks={marks} hover={hover} flash={flash} />
    </>
  );
}
