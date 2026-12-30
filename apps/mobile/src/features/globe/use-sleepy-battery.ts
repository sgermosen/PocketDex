import type { Outing } from '@game/core';
import { useCallback, useEffect, useState } from 'react';
import { services } from '../../services/index.ts';

/** When the walk began in which it was said. On this phone, because a phone that is almost empty likes to close apps. */
const SAID = 'walk.battery';

/** "The battery is getting sleepy": said once in a walk. A second time would only make a child worry. */
export function useBatteryNote(sleepy: boolean, outing: Outing | null): { waits: boolean; said(): void } {
  const walk = outing?.startedAt ?? null;
  /** undefined = the phone still looks it up. */
  const [last, setLast] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    let wanted = true;
    const know = (at: number | null): void => {
      if (wanted) setLast((now) => now ?? at);
    };
    services.local.get<number>(SAID).then(know, () => know(null));
    return () => {
      wanted = false;
    };
  }, []);
  const said = useCallback((): void => {
    if (walk === null) return;
    setLast(walk);
    services.local.set(SAID, walk).catch(() => undefined);
  }, [walk]);
  return { waits: sleepy && walk !== null && last !== undefined && last !== walk, said };
}
