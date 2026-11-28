import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/** The first tooltip waits; one opened right after another appears immediately. */
let lastHiddenAt = 0;
const FIRST_DELAY = 450;
const CHAIN_WINDOW = 400;

interface Props {
  label: string;
  children: ReactNode;
  side?: 'top' | 'bottom';
  align?: 'center' | 'end';
}

export function Tooltip({ label, children, side = 'bottom', align = 'center' }: Props) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const id = useId();

  const show = (immediate: boolean) => {
    window.clearTimeout(timer.current);
    const wait = immediate || Date.now() - lastHiddenAt < CHAIN_WINDOW ? 0 : FIRST_DELAY;
    timer.current = window.setTimeout(() => setOpen(true), wait);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen((was) => {
      if (was) lastHiddenAt = Date.now();
      return false;
    });
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <span
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType === 'mouse' && show(false)}
      onPointerLeave={hide}
      onFocus={(e) => (e.target as HTMLElement).matches(':focus-visible') && show(true)}
      onBlur={hide}
      onKeyDown={(e) => e.key === 'Escape' && hide()}
      aria-describedby={open ? id : undefined}
    >
      {children}
      {open && (
        <span
          id={id}
          role="tooltip"
          className={`pointer-events-none absolute z-50 rounded-pill bg-ink px-2.5 py-1 text-xs font-medium whitespace-nowrap text-paper animate-fade-in ${
            side === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2'
          } ${align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'}`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
