import { useEffect, useId, useRef, useState } from 'react';
import { toHex } from '../../spec/color.ts';
import { parseColor } from '../../spec/parseColor.ts';
import type { ColorValue } from '../../spec/types.ts';
import { useT } from '../../i18n/index.ts';

interface Props {
  label: string;
  value: ColorValue;
  onCommit: (value: ColorValue) => void;
  /** Hide the visible label (still used for assistive tech). */
  compact?: boolean;
  placeholder?: string;
}

/**
 * Colour input that takes whatever people paste (hex, rgb(), hsl(), oklch(), names, "255, 99, 71").
 * Invalid text never reaches the store; it shows a message under the field instead.
 */
export function ColorField({ label, value, onCommit, compact, placeholder }: Props) {
  const t = useT();
  const id = useId();
  const [text, setText] = useState(() => toHex(value));
  const [error, setError] = useState(false);
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) { setText(toHex(value)); setError(false); }
  }, [value]);

  const onChange = (next: string) => {
    setText(next);
    if (next.trim() === '') { setError(false); return; }
    const parsed = parseColor(next);
    if (parsed.ok) { setError(false); onCommit(parsed.value); }
    else setError(true);
  };

  return (
    <div className="min-w-0">
      <label htmlFor={id} className={compact ? 'sr-only' : 'mb-1.5 block text-xs font-medium text-muted'}>{label}</label>
      <div className={`flex h-10 items-center gap-2 rounded-field border bg-paper pr-3 pl-1.5 ${error ? 'border-danger' : 'border-line focus-within:border-ink'}`}>
        <span className="relative size-7 shrink-0 overflow-hidden rounded-full border border-line" style={{ background: value }}>
          <input
            type="color"
            aria-label={t('pickColor', { name: label })}
            value={toHex(value)}
            onChange={(e) => { const p = parseColor(e.target.value); if (p.ok) onCommit(p.value); }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
        <input
          id={id}
          value={text}
          spellCheck={false}
          autoComplete="off"
          placeholder={placeholder ?? t('colorPlaceholder')}
          aria-invalid={error || undefined}
          aria-describedby={error ? `${id}-err` : undefined}
          onFocus={() => { focused.current = true; }}
          onBlur={() => { focused.current = false; setText(toHex(value)); setError(false); }}
          onChange={(e) => onChange(e.target.value)}
          className="min-w-0 flex-1 bg-transparent font-mono text-sm outline-none"
        />
      </div>
      {error && <p id={`${id}-err`} className="mt-1.5 text-xs text-danger" role="alert">{t('colorInvalid')}</p>}
    </div>
  );
}
