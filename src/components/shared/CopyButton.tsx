import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useT } from '../../i18n/index.ts';
import { copyText } from '../../utils/clipboard.ts';
import { ICON_STROKE } from './IconButton.tsx';

const swap = 'absolute inset-0 m-auto size-4 transition-[opacity,transform,filter] duration-300 ease-out';
const hidden = 'opacity-0 scale-[0.25] blur-[4px] motion-reduce:scale-100 motion-reduce:blur-0';
const shown = 'opacity-100 scale-100 blur-0';

interface Props {
  value: string;
  label?: string;
  className?: string;
  /** Toast text on success; defaults to a generic "Copied". */
  toastText?: string;
}

export function CopyButton({ value, label, className = '', toastText }: Props) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onClick = async () => {
    if (await copyText(value)) {
      setCopied(true);
      toast.success(toastText ?? t('copied'));
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } else {
      toast.error(t('copyFailed'));
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`press inline-flex h-8 cursor-pointer items-center gap-2 rounded-pill border border-line bg-paper px-3 text-xs font-medium text-ink hover:bg-fog ${className}`}
    >
      <span className="relative size-4" aria-hidden>
        <Copy className={`${swap} ${copied ? hidden : shown}`} strokeWidth={ICON_STROKE} />
        <Check className={`${swap} ${copied ? shown : hidden}`} strokeWidth={ICON_STROKE} />
      </span>
      <span>{label ?? (copied ? t('copied') : t('copy'))}</span>
    </button>
  );
}
