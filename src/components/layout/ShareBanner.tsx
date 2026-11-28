import { useEffect, useState } from 'react';
import { Link2 } from 'lucide-react';
import { useT } from '../../i18n/index.ts';
import { decodeShare } from '../../spec/share.ts';
import { useSpecStore } from '../../spec/store.ts';
import type { DesignSpec } from '../../spec/types.ts';
import { ICON_STROKE } from '../shared/IconButton.tsx';
import { PillButton } from '../shared/Controls.tsx';

function clearHash() {
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

/** A shared link never overwrites local work silently: it waits for Apply or Dismiss. */
export function ShareBanner() {
  const t = useT();
  const [pending, setPending] = useState<DesignSpec | null>(() => decodeShare(window.location.hash));
  const replace = useSpecStore((s) => s.replace);

  useEffect(() => {
    const onHash = () => {
      const next = decodeShare(window.location.hash);
      if (next) setPending(next);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  if (!pending) return null;
  const done = () => { setPending(null); clearHash(); };
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-peach px-4 py-2.5 text-sienna animate-fade-in sm:px-5">
      <p className="flex items-center gap-2 text-sm font-medium">
        <Link2 className="size-4 shrink-0" strokeWidth={ICON_STROKE} aria-hidden />
        {t('shareOpened', { name: pending.meta.name })}
      </p>
      <div className="flex gap-2">
        <PillButton variant="solid" onClick={() => { replace(pending); done(); }}>{t('apply')}</PillButton>
        <PillButton onClick={done}>{t('dismiss')}</PillButton>
      </div>
    </div>
  );
}
