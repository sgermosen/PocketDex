import type { Clock } from '@game/core';
import { useEffect, useState } from 'react';
import { services } from '../../services/index.ts';

/** Five o'clock and midnight may both come while somebody looks at a friend. */
const LOOK_MS = 15_000;

export const readClock = (): Clock => ({ now: services.clock.now(), tz: services.clock.tz() });

/** The time of this screen, looked at again and again. */
export function useClock(): Clock {
  const [clock, setClock] = useState(readClock);
  useEffect(() => {
    const look = (): void => setClock(readClock());
    look();
    const timer = setInterval(look, LOOK_MS);
    return () => clearInterval(timer);
  }, []);
  return clock;
}
