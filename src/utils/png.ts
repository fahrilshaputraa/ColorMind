import { toBlob } from 'html-to-image';
import { getPrimaryFrame } from '../components/preview/frameRegistry.ts';

const MAX_HEIGHT = 8000;

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });

/** Latin-subset @font-face rules with the font files inlined, so the PNG uses the real fonts. */
async function embeddedFontCss(doc: Document): Promise<string | undefined> {
  const href = (doc.getElementById('pv-fonts') as HTMLLinkElement | null)?.href;
  if (!href) return undefined;
  try {
    const css = await (await fetch(href)).text();
    const blocks = css.split('/* ').filter((b) => b.startsWith('latin */'));
    const out: string[] = [];
    for (const block of blocks) {
      let rule = block.replace('latin */', '').trim();
      for (const m of rule.matchAll(/url\((https:[^)]+)\)/g)) {
        const data = await toDataUrl(await (await fetch(m[1])).blob());
        rule = rule.replace(m[1], data);
      }
      out.push(rule);
    }
    return out.join('\n');
  } catch {
    return undefined;
  }
}

/** Capture the whole active preview page from inside its iframe. */
export async function capturePreviewPng(): Promise<Blob> {
  const frame = getPrimaryFrame();
  const doc = frame?.contentDocument;
  if (!frame || !doc) throw new Error('no-preview');
  const root = doc.documentElement;
  const width = Number(frame.style.width.replace('px', '')) || frame.clientWidth;
  const height = Math.min(MAX_HEIGHT, Math.max(root.scrollHeight, frame.clientHeight));
  const fontEmbedCSS = await embeddedFontCss(doc);
  const options = { width, height, pixelRatio: 1, cacheBust: true, backgroundColor: getComputedStyle(doc.body).backgroundColor };
  let blob = fontEmbedCSS !== undefined ? await toBlob(root, { ...options, fontEmbedCSS }).catch(() => null) : null;
  // Web fonts can fail to embed (offline, blocked); a capture with fallback fonts beats none.
  if (!blob) blob = await toBlob(root, { ...options, skipFonts: true });
  if (!blob) throw new Error('capture-failed');
  return blob;
}

export async function copyPng(blob: Blob): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export function downloadBlob(blob: Blob, file: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
