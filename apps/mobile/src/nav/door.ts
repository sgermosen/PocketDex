import type { Timers } from '../services/shared/timing.ts';

/** Phones cannot wait for weeks: a timer of more than 24 days would be due at once. */
const LONGEST_MS = 60 * 60_000;
/** A phone sleeps in the pocket, and its timers with it. */
const LATE_MS = 2_000;
/** Then the app finds out how long it was away, and perhaps the door is closed already. */
const BREATH_MS = 1_000;

export interface DoorDeps {
  now(): number;
  timers: Timers;
  /** Is a page of the grown-ups open? */
  inside(): boolean;
  /** Another phone reads a code from this page: a question would lie on top of it. It comes as soon as somebody leaves the page. */
  isRead(): boolean;
  /** Is a grown-up still here? A yes keeps the rooms open, and follow() hears about the new time. */
  ask(): Promise<boolean>;
  close(): void;
}

/**
 * The rooms of the grown-ups close when their time is over. Whoever is inside is asked first, and nothing closes before
 * the answer: what was typed or is being paid survives a yes. There is no countdown and no warning.
 */
export function createDoor({ now, timers, inside, isRead, ask, close }: DoorDeps) {
  let until = 0;
  let timer: unknown = null;

  function wait(ms: number): void {
    const due = now() + ms;
    timer = timers.set(() => {
      timer = null;
      if (now() - due > LATE_MS) wait(BREATH_MS);
      else void look();
    }, ms);
  }
  async function look(): Promise<void> {
    // the clock may have been corrected, or the time was longer than one wait
    const left = until - now();
    if (left > 0) return wait(Math.min(left, LONGEST_MS));
    if (!inside()) return close();
    if (isRead()) return wait(BREATH_MS);
    const over = until;
    const stays = await ask().catch(() => false);
    if (!stays && until === over) close();
  }

  return {
    /** Told about every change of useDevice.parentUntil. 0 = the rooms are closed. */
    follow(parentUntil: number): void {
      until = parentUntil;
      if (timer !== null) timers.clear(timer);
      timer = null;
      if (until > 0) wait(Math.min(Math.max(0, until - now()), LONGEST_MS));
    },
  };
}
