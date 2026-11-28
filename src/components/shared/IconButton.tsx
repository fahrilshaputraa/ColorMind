import type { ButtonHTMLAttributes, ComponentType } from 'react';
import { Tooltip } from './Tooltip.tsx';

export const ICON_STROKE = 1.75;

interface Props extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  label: string;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  tooltipAlign?: 'center' | 'end';
}

export function IconButton({ label, icon: Icon, className = '', tooltipAlign, ...rest }: Props) {
  return (
    <Tooltip label={label} align={tooltipAlign}>
      <button
        type="button"
        aria-label={label}
        className={`press inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-pill border border-line bg-paper text-ink hover:bg-fog disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
        {...rest}
      >
        <Icon className="size-4" strokeWidth={ICON_STROKE} />
      </button>
    </Tooltip>
  );
}
