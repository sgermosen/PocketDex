/** Waiting. Tests bring their own timers. */
export interface Timers {
  set(run: () => void, ms: number): unknown;
  clear(id: unknown): void;
}
export const realTimers: Timers = {
  set: (run, ms) => setTimeout(run, ms),
  clear: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
};

export const sleep = (ms: number, timers: Timers = realTimers): Promise<void> =>
  new Promise((done) => timers.set(done, ms));

/**
 * Waiting time before attempt number `attempt` (0 = the first repetition): doubles up to `max` and varies by a quarter,
 * so that all phones do not come back in the same second after an outage.
 */
export function backoff(attempt: number, base: number, max: number, random: () => number = Math.random): number {
  const full = Math.min(max, base * 2 ** Math.min(attempt, 20));
  return Math.round(full * (0.75 + random() * 0.5));
}

/** A resting heart: 66 beats a minute, the second beat softer and close behind the first. */
export const HEART_MS = { beat: 910, second: 170 } as const;
