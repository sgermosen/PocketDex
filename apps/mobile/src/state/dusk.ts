/**
 * How much of the real daylight is left where the globe stands. The answer stays on the phone: a sunset and a day are a line
 * on the Earth on which this family lives. So no command, no flag and no request may ever depend on it.
 */
import type { Clock } from '@game/core';
import { BALANCE, MINUTE } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { isNight, sunsetAt } from '@game/globe';
import { useEffect, useReducer } from 'react';
import { services } from '../services/index.ts';
import { useDevice } from './index.ts';

export type Dusk = 'light' | 'soon' | 'dark';

/** `sunset` of this day, null when there is none. `soon` begins so many minutes before it. */
export function duskOfDay(sunset: number | null, now: number, minutes: number = BALANCE.limits.duskMinutes): Dusk {
  if (sunset === null) return 'light';
  if (now >= sunset) return 'dark';
  return sunset - now < minutes * MINUTE ? 'soon' : 'light';
}

/** Without a globe it is always light: nobody guesses the place from the language or the time zone. */
export function duskAt(globe: Pick<PlacedGlobe, 'center'> | null, clock: Clock, minutes?: number): Dusk {
  if (!globe) return 'light';
  const evening = duskOfDay(sunsetAt(globe.center, clock), clock.now, minutes);
  // on the way to school in December, after midnight, and in a winter without any sun
  return evening === 'light' && isNight(globe.center, clock.now) ? 'dark' : evening;
}

/** Looks at the clock every minute. */
export function useDusk(minutes?: number): Dusk {
  const globe = useDevice((d) => d.globe);
  const [, look] = useReducer((times: number) => times + 1, 0);
  useEffect(() => {
    if (!globe) return;
    const timer = setInterval(look, MINUTE);
    return () => clearInterval(timer);
  }, [globe]);
  return duskAt(globe, { now: services.clock.now(), tz: services.clock.tz() }, minutes);
}
