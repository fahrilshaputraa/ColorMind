import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

interface Props {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'start' | 'end';
  className?: string;
}

/** Click-to-open menu panel, closes on outside click and Escape. */
export function Popover({ trigger, children, align = 'end', className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div className={`absolute top-full z-40 mt-2 min-w-48 animate-rise-in rounded-field border border-line bg-paper p-1.5 shadow-float ${align === 'end' ? 'right-0' : 'left-0'} ${className}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
