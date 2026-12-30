import { clockOfDay } from '@game/core';

/** Time comes from here, so that tests can move it. */
export interface ServerClock {
  /** Epoch milliseconds. */
  now(): number;
}

export const systemClock: ServerClock = { now: () => Date.now() };

/** Calendar day in UTC. Server jobs and money use it; players have their own local day. */
export const utcDay = (now: number): string => new Date(now).toISOString().slice(0, 10);

/** Noon (UTC) of the day of this moment. Other families learn the day of something, never the time. */
export const noonOf = (at: number): number => clockOfDay(utcDay(at)).now;

/** Day that lies `days` after (or before) a 'YYYY-MM-DD' day. */
export const addDays = (day: string, days: number): string =>
  utcDay(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000);

/** First moment of the calendar month in UTC. */
export function monthStart(now: number): number {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}
