/** A clock and timers that only move when a test says so. */
import type { Timers } from '../../src/services/shared/timing.ts';

/** A Wednesday afternoon in autumn, far away from festivals and quiet hours. */
export const WEDNESDAY = Date.parse('2026-10-14T14:00:00Z');

export class ManualTime implements Timers {
  now = WEDNESDAY;
  private readonly jobs = new Map<number, { at: number; run: () => void }>();
  private last = 0;

  readonly set = (run: () => void, ms: number): number => {
    this.jobs.set(++this.last, { at: this.now + ms, run });
    return this.last;
  };
  readonly clear = (id: unknown): void => {
    this.jobs.delete(id as number);
  };
  get waiting(): number {
    return this.jobs.size;
  }

  /** Lets time pass and runs what is due, one after the other, with everything that follows from it. */
  async pass(ms: number): Promise<void> {
    const end = this.now + ms;
    await settled();
    for (;;) {
      const [next] = [...this.jobs].filter(([, job]) => job.at <= end).sort(([a, x], [b, y]) => x.at - y.at || a - b);
      if (!next) break;
      this.jobs.delete(next[0]);
      this.now = Math.max(this.now, next[1].at);
      next[1].run();
      await settled();
    }
    // the phone may have slept meanwhile
    this.now = Math.max(this.now, end);
  }
}

/** Waits for all promises that do not wait for a timer. */
export async function settled(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((done) => setImmediate(done));
}
