import { Crosshair, ExternalLink, X } from 'lucide-react';
import { useT } from '../../i18n/index.ts';
import type { InspectInfo, InspectItem } from '../../preview/protocol.ts';
import { toHex } from '../../spec/color.ts';
import { useSpecStore } from '../../spec/store.ts';
import { ROLES } from '../../spec/types.ts';
import type { ColorRole, Mode } from '../../spec/types.ts';
import { useUIStore } from '../../store/uiStore.ts';
import { ColorField } from '../shared/ColorField.tsx';
import { PillButton } from '../shared/Controls.tsx';
import { IconButton, ICON_STROKE } from '../shared/IconButton.tsx';

const isRole = (t: string): t is ColorRole => (ROLES as readonly string[]).includes(t);

interface Props {
  info: InspectInfo;
  mode: Mode;
  /** Where to place it, in pane pixels. */
  anchor: { left: number; top: number };
  bounds: { w: number; h: number };
  onClose: () => void;
}

/** Roles and tokens behind a clicked element, each with a quick way to change it or jump to its control. */
export function InspectPopover({ info, mode, anchor, bounds, onClose }: Props) {
  const t = useT();
  const spec = useSpecStore((s) => s.spec)!;
  const setRole = useSpecStore((s) => s.setRole);
  const setUi = useUIStore((s) => s.set);

  const jump = (item: InspectItem) => {
    if (item.kind === 'bg' || item.kind === 'text' || item.kind === 'border') {
      if (isRole(item.token)) setUi({ tab: 'color', sheetOpen: true, focusRole: { role: item.token, nonce: Date.now() } });
    } else if (item.kind === 'radius' || item.kind === 'shadow') setUi({ tab: 'shape', sheetOpen: true });
    else setUi({ tab: 'type', sheetOpen: true });
  };

  const width = Math.min(300, bounds.w - 16);
  const left = Math.max(8, Math.min(anchor.left + 12, bounds.w - width - 8));
  const top = Math.max(8, Math.min(anchor.top + 12, bounds.h - Math.min(440, bounds.h - 16)));

  const title = (i: InspectItem) => ({ bg: t('inspectBg'), text: t('inspectText'), border: t('inspectBorder'), radius: t('inspectRadius'), font: t('inspectFont'), shadow: t('inspectShadow') })[i.kind];

  return (
    <div role="dialog" aria-label={t('inspectTitle')} style={{ left, top, width, maxHeight: bounds.h - top - 8 }} className="custom-scrollbar absolute z-30 overflow-y-auto rounded-field border border-line bg-paper p-3 shadow-float animate-rise-in">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium"><Crosshair className="size-4" strokeWidth={ICON_STROKE} aria-hidden />&lt;{info.tag}&gt;</p>
        <IconButton label={t('close')} icon={X} onClick={onClose} className="size-7" />
      </div>
      <ul className="space-y-3">
        {info.items.map((it) => {
          const role = isRole(it.token) ? it.token : null;
          return (
            <li key={`${it.kind}-${it.token}`} className="rounded-field bg-fog p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted">{title(it)}</span>
                <button type="button" onClick={() => jump(it)} className="press inline-flex h-6 cursor-pointer items-center gap-1 rounded-pill px-2 text-[11px] font-medium hover:bg-mist"><ExternalLink className="size-3" strokeWidth={ICON_STROKE} aria-hidden />{t('inspectJump')}</button>
              </div>
              <p className="mt-0.5 flex items-center gap-2 text-sm font-medium">
                {role && <span className="size-4 rounded-full border border-line" style={{ background: spec.color.roles[role][mode] }} aria-hidden />}
                {it.kind === 'font' ? `${spec.type[it.token as 'heading' | 'body' | 'mono'].name} / ${it.extra}` : it.kind === 'radius' ? `${it.token}: ${spec.radius[it.token as keyof typeof spec.radius] >= 999 ? t('pill') : `${spec.radius[it.token as keyof typeof spec.radius]}px`}` : it.kind === 'shadow' ? `${it.token}` : it.token}
                {role && <span className="ml-auto font-mono text-xs font-normal text-muted">{toHex(spec.color.roles[role][mode])}</span>}
              </p>
              {role && (
                <div className="mt-2">
                  <ColorField compact label={`${role} - ${t(mode === 'light' ? 'light' : 'dark')}`} value={spec.color.roles[role][mode]} onCommit={(v) => setRole(role, mode, v)} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex justify-end"><PillButton onClick={onClose}>{t('close')}</PillButton></div>
    </div>
  );
}
