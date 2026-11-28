import { useMemo, useState } from 'react';
import { Download, ImageDown, Link2, Loader2 } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useT } from '../../i18n/index.ts';
import { EXPORTERS } from '../../spec/exports.ts';
import type { ExportFormat } from '../../spec/exports.ts';
import { shareUrl } from '../../spec/share.ts';
import { useSpecStore } from '../../spec/store.ts';
import { copyText } from '../../utils/clipboard.ts';
import { capturePreviewPng, copyPng, downloadBlob } from '../../utils/png.ts';
import { CopyButton } from '../shared/CopyButton.tsx';
import { PillButton, Section } from '../shared/Controls.tsx';
import { ICON_STROKE } from '../shared/IconButton.tsx';

const FORMATS: { id: ExportFormat; label: string }[] = [
  { id: 'designmd', label: 'DESIGN.md' },
  { id: 'tailwind', label: 'Tailwind v4' },
  { id: 'css', label: 'CSS' },
  { id: 'shadcn', label: 'shadcn' },
  { id: 'json', label: 'JSON' },
  { id: 'figma', label: 'Figma Tokens' },
];

function PngExport() {
  const t = useT();
  const [busy, setBusy] = useState<'copy' | 'download' | null>(null);
  const run = async (mode: 'copy' | 'download') => {
    setBusy(mode);
    try {
      const blob = await capturePreviewPng();
      if (mode === 'download') {
        downloadBlob(blob, 'tintwork-preview.png');
        toast.success(t('pngDownloaded'));
      } else if (await copyPng(blob)) toast.success(t('pngCopied'));
      else toast.error(t('copyFailed'));
    } catch {
      toast.error(t('pngFailed'));
    } finally {
      setBusy(null);
    }
  };
  const icon = (m: 'copy' | 'download', Idle: typeof Download) =>
    busy === m ? <Loader2 className="size-3.5 motion-safe:animate-spin" strokeWidth={ICON_STROKE} aria-hidden /> : <Idle className="size-3.5" strokeWidth={ICON_STROKE} aria-hidden />;
  return (
    <Section title={t('pngTitle')} hint={t('pngHint')}>
      <div className="flex flex-wrap gap-2">
        <PillButton disabled={busy !== null} onClick={() => run('copy')}>{icon('copy', ImageDown)}{busy === 'copy' ? t('capturing') : t('copyImage')}</PillButton>
        <PillButton disabled={busy !== null} onClick={() => run('download')}>{icon('download', Download)}{busy === 'download' ? t('capturing') : t('downloadPng')}</PillButton>
      </div>
    </Section>
  );
}

export function ExportTab() {
  const t = useT();
  const spec = useSpecStore((s) => s.spec)!;
  const [format, setFormat] = useState<ExportFormat>('designmd');
  const code = useMemo(() => EXPORTERS[format].run(spec), [spec, format]);
  const url = useMemo(() => shareUrl(spec), [spec]);

  const download = () => {
    const blob = new Blob([code], { type: EXPORTERS[format].mime });
    downloadBlob(blob, EXPORTERS[format].file);
    toast.success(t('downloaded', { file: EXPORTERS[format].file }));
  };

  return (
    <>
      <Section title={t('exportCode')} hint={t('exportHint')}>
        <div role="radiogroup" aria-label={t('exportFormat')} className="flex flex-wrap gap-1.5">
          {FORMATS.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={format === f.id} onClick={() => setFormat(f.id)}
              className={`press h-8 cursor-pointer rounded-pill border px-3 text-xs font-medium ${format === f.id ? 'border-ink bg-ink text-paper' : 'border-line bg-paper text-muted hover:text-ink'}`}>
              {f.label}
            </button>
          ))}
        </div>
        <pre tabIndex={0} aria-label={t('exportPreview')} className="custom-scrollbar max-h-[46vh] overflow-auto rounded-field bg-ink p-4 font-mono text-xs leading-relaxed text-paper">{code}</pre>
        <div className="flex flex-wrap gap-2">
          <CopyButton value={code} label={t('copyCode')} />
          <PillButton onClick={download}><Download className="size-3.5" strokeWidth={ICON_STROKE} />{t('download')}</PillButton>
        </div>
      </Section>

      <PngExport />

      <Section title={t('shareLink')} hint={t('shareLinkHint')}>
        <PillButton variant="solid" onClick={async () => {
          if (await copyText(url)) toast.success(t('shareCopied'));
          else toast.error(t('copyFailed'));
        }}>
          <Link2 className="size-3.5" strokeWidth={ICON_STROKE} />{t('copyShare')}
        </PillButton>
        <p className="text-xs text-muted">{t('shareSize', { kb: (url.length / 1024).toFixed(1) })}</p>
      </Section>
    </>
  );
}
