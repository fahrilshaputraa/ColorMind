import { Palette, Shapes, ShieldCheck, Type, Upload } from 'lucide-react';
import type { ComponentType } from 'react';
import type { Key } from '../../i18n/en.ts';
import type { PanelTab } from '../../store/uiStore.ts';

export const TABS: { id: PanelTab; key: Key; icon: ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { id: 'color', key: 'tabColor', icon: Palette },
  { id: 'type', key: 'tabType', icon: Type },
  { id: 'shape', key: 'tabShape', icon: Shapes },
  { id: 'rules', key: 'tabRules', icon: ShieldCheck },
  { id: 'export', key: 'tabExport', icon: Upload },
];
