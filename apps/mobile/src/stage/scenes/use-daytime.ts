/** Day and time of day of the real world, for sets that look like the sky outside. */
import type { Daypart } from '@game/core';
import { dayKey, daypart } from '@game/core';
import { useEffect, useState } from 'react';
import { services } from '../../services/index.ts';
import { loop } from '../loop.ts';

export interface Daytime {
  /** 'YYYY-MM-DD' where the player is. */
  day: string;
  part: Daypart;
}
const EVERY_S = 5;
export const daytime = (): Daytime => {
  const { clock } = services;
  const now = { now: clock.now(), tz: clock.tz() };
  return { day: dayKey(now), part: daypart(now) };
};

export function useDaytime(): Daytime {
  const [time, setTime] = useState(daytime);
  useEffect(() => {
    let next = 0;
    return loop.onFrame(({ dt }) => {
      next -= dt;
      if (next > 0) return;
      next = EVERY_S;
      const now = daytime();
      setTime((old) => (old.day === now.day && old.part === now.part ? old : now));
    });
  }, []);
  return time;
}
