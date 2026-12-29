import type { Timers } from '../services/shared/timing.ts';

/** Nobody has touched or moved the phone for so long: perhaps a child fell asleep, and the battery shall not be empty. */
export const QUIET_MS = 5 * 60_000;

export interface AwakeDeps {
  /** true = the screen of the phone stays on. */
  set(on: boolean): void;
  now(): number;
  timers: Timers;
}

/**
 * On a walk or at the campfire people look at the phone without touching it. Several screens may wish for light at the
 * same time: a new one comes before the old one has gone, and the order in which they end does not matter.
 */
export function createAwake({ set, now, timers }: AwakeDeps) {
  const wishes = new Set<symbol>();
  let bright = false;
  let last = 0;
  let timer: unknown = null;

  function turn(on: boolean): void {
    if (bright === on) return;
    bright = on;
    set(on);
  }
  function quietMs(): number {
    // the clock may have been set back in the meantime
    last = Math.min(last, now());
    return now() - last;
  }
  function watch(): void {
    timer ??= timers.set(look, QUIET_MS - quietMs());
  }
  function look(): void {
    timer = null;
    if (quietMs() >= QUIET_MS) turn(false);
    else watch();
  }
  /** Somebody is there. Called with every touch, so it does next to nothing. */
  function touched(): void {
    last = now();
    if (wishes.size === 0) return;
    turn(true);
    watch();
  }

  return {
    touched,
    wish() {
      const mine = Symbol();
      wishes.add(mine);
      touched();
      return {
        end(): void {
          wishes.delete(mine);
          if (wishes.size > 0) return;
          if (timer !== null) timers.clear(timer);
          timer = null;
          turn(false);
        },
      };
    },
  };
}
