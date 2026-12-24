/** Rate limits. Quick ones are counted in memory per process, important ones in the database for all processes. */
import type { Db } from '../db/index.ts';
import type { ServerClock } from '../lib/clock.ts';
import { refuse } from './errors.ts';

export interface Allowance {
  max: number;
  /** Length of the window in seconds. */
  windowS: number;
}

const slowDown = (resetAt: number, now: number) =>
  refuse('slowDown', undefined, { retryAfter: Math.max(1, Math.ceil((resetAt - now) / 1000)) });

interface Counter {
  count: number;
  resetAt: number;
}

export class Limiter {
  private readonly counters = new Map<string, Counter>();
  private readonly clock: ServerClock;
  private readonly scale: number;
  private nextSweep = 0;

  constructor(clock: ServerClock, scale = 1) {
    this.clock = clock;
    this.scale = scale;
  }

  /** Counts one use of `key` and throws 'slowDown' when there were too many in this window. */
  take(key: string, { max, windowS }: Allowance): void {
    const now = this.clock.now();
    this.sweep(now);
    const c = this.counters.get(key);
    if (!c || c.resetAt <= now) {
      this.counters.set(key, { count: 1, resetAt: now + windowS * 1000 });
      return;
    }
    c.count++;
    if (c.count > max * this.scale) throw slowDown(c.resetAt, now);
  }

  /** Uses in the current window. */
  count(key: string): number {
    const c = this.counters.get(key);
    return c && c.resetAt > this.clock.now() ? c.count : 0;
  }

  private sweep(now: number): void {
    if (now < this.nextSweep) return;
    this.nextSweep = now + 60_000;
    for (const [key, c] of this.counters) if (c.resetAt <= now) this.counters.delete(key);
  }
}

/** The same, shared by all processes and safe against restarts. One write per use, so only for rare requests. */
export class Attempts {
  private readonly db: Db;
  private readonly clock: ServerClock;
  private readonly scale: number;

  constructor(db: Db, clock: ServerClock, scale = 1) {
    this.db = db;
    this.clock = clock;
    this.scale = scale;
  }

  /** Counts one attempt and throws when there were too many. */
  async take(key: string, allowance: Allowance): Promise<void> {
    const now = this.clock.now();
    const c = await this.add(key, allowance, now);
    if (c.count > allowance.max * this.scale) throw slowDown(c.resetAt, now);
  }

  /** Throws when earlier failures used up the allowance. Counts nothing. */
  async check(key: string, { max }: Allowance): Promise<void> {
    const now = this.clock.now();
    const [c] = await this.db.query<{ count: number; reset_at: number }>(
      'SELECT count, reset_at FROM attempts WHERE key = $1 AND reset_at > $2',
      [key, now],
    );
    if (c && c.count >= max * this.scale) throw slowDown(c.reset_at, now);
  }

  async fail(key: string, allowance: Allowance): Promise<void> {
    await this.add(key, allowance, this.clock.now());
  }

  async clear(key: string): Promise<void> {
    await this.db.query('DELETE FROM attempts WHERE key = $1', [key]);
  }

  private async add(key: string, { windowS }: Allowance, now: number): Promise<Counter> {
    const [row] = await this.db.query<{ count: number; reset_at: number }>(
      `INSERT INTO attempts AS a (key, count, reset_at) VALUES ($1, 1, $2)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN a.reset_at <= $3 THEN 1 ELSE a.count + 1 END,
         reset_at = CASE WHEN a.reset_at <= $3 THEN $2 ELSE a.reset_at END
       RETURNING count, reset_at`,
      [key, now + windowS * 1000, now],
    );
    return { count: row!.count, resetAt: row!.reset_at };
  }
}
