import { useEffect, useRef, useState } from 'react';
import { setPrimaryFrame } from './frameRegistry.ts';
import { isFromPreview } from '../../preview/protocol.ts';
import type { PreviewState, ToPreview } from '../../preview/protocol.ts';

interface Props {
  state: PreviewState;
  /** Width the page inside is laid out at, in CSS px; the frame is scaled to fit its box. */
  width: number;
  /** Available box. */
  box: { w: number; h: number };
  title: string;
  filter?: string;
  /** PNG export captures the primary frame. */
  primary?: boolean;
}

/**
 * The preview is a separate document so that Tailwind breakpoints react to the frame width.
 * It receives the spec over postMessage and never touches app state.
 */
export function PreviewFrame({ state, width, box, title, filter, primary }: Props) {
  const ref = useRef<HTMLIFrameElement>(null);
  const latest = useRef(state);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!primary) return;
    setPrimaryFrame(ref.current);
    return () => setPrimaryFrame(null);
  }, [primary]);

  const post = () => {
    const win = ref.current?.contentWindow;
    if (!win) return;
    const msg: ToPreview = { source: 'tintwork', type: 'state', state: latest.current };
    win.postMessage(msg, window.location.origin);
  };

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow || e.origin !== window.location.origin || !isFromPreview(e.data)) return;
      setReady(true);
      post();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    latest.current = state;
    if (ready) post();
  }, [state, ready]);

  const scale = Math.min(1, box.w / width);
  const height = box.h / scale;
  return (
    <div style={{ width: width * scale, height: box.h, filter }} className="overflow-hidden rounded-field border border-line bg-paper shadow-float">
      <iframe
        ref={ref}
        src="/preview.html"
        title={title}
        style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left', border: 0, display: 'block', opacity: ready ? 1 : 0 }}
        className="transition-opacity duration-150"
      />
    </div>
  );
}
