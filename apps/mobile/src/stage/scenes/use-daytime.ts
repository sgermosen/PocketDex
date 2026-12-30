/** Day and time of day of the real world, for sets that look like the sky outside. */
import type { Daypart } from '@game/core';
import { dayKey, daypart } from '@game/core';
import { useEffect, useState } from 'react';
import { useStore } from 'zustand';
import { services } from '../../services/index.ts';
import { director } from '../director.ts';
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
  const covered = useStore(director.store, (state) => state.covered);
  // biome-ignore lint/correctness/useExhaustiveDependencies: whoever takes the phone out of the pocket in the evening must not see the afternoon first
  useEffect(() => {
    let next = 0;
    return loop.onFrame(({ dt }) => {
      next -= dt;
      if (next > 0) return;
      next = EVERY_S;
      const now = daytime();
      setTime((old) => (old.day === now.day && old.part === now.part ? old : now));
    });
  }, [covered]);
  return time;
}

/** The day on which this visit began. Midnight does not end it, but whoever takes the phone out of the pocket again comes in anew. */
export function useDayOfVisit(): string {
  const covered = useStore(director.store, (state) => state.covered);
  const [day, setDay] = useState(() => daytime().day);
  useEffect(() => {
    if (!covered) setDay(daytime().day);
  }, [covered]);
  return day;
}
