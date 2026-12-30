import type { Clock } from '@game/core';
import { useCallback, useEffect, useState } from 'react';
import { services } from '../../services/index.ts';

/** Often enough: a ribbon moves by the width of a stitch in the meantime, and midnight does not surprise anybody. */
const LOOK_MS = 20_000;

export const readClock = (): Clock => ({ now: services.clock.now(), tz: services.clock.tz() });

/** The time while the bag is open. `look` reads it at once, for whoever presses a button in the first second of a new day. */
export function useNow(): { clock: Clock; look: () => void } {
  const [clock, setClock] = useState(readClock);
  const look = useCallback(() => setClock(readClock()), []);
  useEffect(() => {
    look();
    const timer = setInterval(look, LOOK_MS);
    return () => clearInterval(timer);
  }, [look]);
  return { clock, look };
}
