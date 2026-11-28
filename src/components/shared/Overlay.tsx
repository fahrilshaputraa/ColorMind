import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
const EASE = [0.2, 0, 0, 1] as const;

interface Props {
  open: boolean;
  onClose: () => void;
  label: string;
  /** center = modal dialog, bottom = bottom sheet. */
  variant?: 'center' | 'bottom';
  children: ReactNode;
  className?: string;
}

/**
 * Modal surface. Enters with opacity + 4px blur + 12px rise over 300ms, leaves in 150ms.
 * Traps focus, closes on Escape and backdrop click, restores focus to the opener.
 */
export function Overlay({ open, onClose, label, variant = 'center', children, className = '' }: Props) {
  const reduce = useReducedMotion();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const node = panel.current;
    window.setTimeout(() => (node?.querySelector<HTMLElement>('[data-autofocus]') ?? node?.querySelector<HTMLElement>(FOCUSABLE) ?? node)?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
      if (e.key !== 'Tab' || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus?.();
    };
  }, [open, onClose]);

  const offset = reduce ? 0 : 12;
  const blur = reduce ? 'blur(0px)' : 'blur(4px)';
  return (
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 z-50 flex ${variant === 'bottom' ? 'items-end' : 'items-center justify-center p-4'}`}>
          <motion.div
            className="absolute inset-0 bg-ink/30"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.3, ease: EASE } }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
            onClick={onClose}
            aria-hidden
          />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            className={`relative overscroll-contain bg-paper shadow-float outline-none ${className}`}
            initial={{ opacity: 0, y: offset, filter: blur }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.3, ease: EASE } }}
            exit={{ opacity: 0, y: offset / 2, filter: blur, transition: { duration: 0.15 } }}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
