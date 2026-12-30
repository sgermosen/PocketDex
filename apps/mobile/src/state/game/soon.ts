/** Does something soon, but not all the time: a walk changes the player every few seconds. */
import type { Timers } from '../../services/shared/timing.ts';
import { realTimers } from '../../services/shared/timing.ts';

export interface Soon {
  /** It should be done within this time. The earliest wish counts. */
  within(ms: number): void;
  /** Does it now, if somebody has asked for it. */
  flush(): Promise<void>;
  /** Forgets all wishes and waits for what is just being done. */
  drop(): Promise<void>;
}

/** failed: how long to wait before the next attempt, null = not again by itself. */
export function createSoon(
  run: () => Promise<void>,
  failed: (error: unknown) => number | null,
  timers: Timers = realTimers,
  now: () => number = Date.now,
): Soon {
  let timer: unknown = null;
  let due = Number.POSITIVE_INFINITY;
  let running: Promise<void> = Promise.resolve();

  function stop(): void {
    if (timer !== null) timers.clear(timer);
    timer = null;
    due = Number.POSITIVE_INFINITY;
  }
  function start(): Promise<void> {
    stop();
    // one after the other, so that something older never comes last
    running = running.then(run).catch((error: unknown) => {
      const wait = failed(error);
      if (wait !== null) within(wait);
    });
    return running;
  }
  function within(ms: number): void {
    // the clock of the phone may have been put back or forward meanwhile, and the timer knows nothing about that
    const left = due - now();
    if (timer !== null && left >= 0 && left <= ms) return;
    if (timer !== null) timers.clear(timer);
    due = now() + ms;
    timer = timers.set(start, ms);
  }
  return {
    within,
    flush: () => (timer === null ? running : start()),
    drop() {
      stop();
      return running;
    },
  };
}
