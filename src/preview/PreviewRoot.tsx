import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { googleFontsUrl, previewVars } from '../spec/cssVars.ts';
import { isToPreview } from './protocol.ts';
import type { PreviewState } from './protocol.ts';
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

export function PreviewRoot() {
  const [state, setState] = useState<PreviewState | null>(null);
  const applied = useRef<string[]>([]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || !isToPreview(e.data)) return;
      setState(e.data.state);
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

  if (!state) return null;
  const name = state.spec.meta.name || 'Northwind';
  return (
    <>
      {state.layer === 'style' && <StyleGuide spec={state.spec} mode={state.mode} screen={state.screen} />}
      {state.layer === 'components' && <Components />}
      {state.layer === 'screens' && <ScreenView screen={state.screen} name={name} />}
    </>
  );
}
