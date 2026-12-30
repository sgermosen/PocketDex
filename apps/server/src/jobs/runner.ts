/**
 * Background work. Every server process looks for work that is due; a lease in the table `jobs` makes sure that only
 * one of them does it. A job may be cut off at any moment and must simply go on next time.
 */
import { every } from '../lib/spans.ts';
import type { Base } from '../services/base.ts';

export interface Job {
  name: string;
  /** Pause between two runs. */
  everyMs: number;
  /** Returns a short sentence for the console, without personal data. */
  run(): Promise<string>;
}
export interface JobStatus {
  name: string;
  /** Missing: it has not run yet. */
  lastRun?: number;
  ok: boolean;
  detail?: string;
}

/** A process that died in the middle of a job blocks it for this long. */
const LEASE_MS = 10 * 60_000;
/** A job that is due waits this long at most, also when a process has died with it. After that something stands still. */
const LATE_MS = LEASE_MS + 5 * 60_000;
const LOOK_EVERY_MS = 10_000;
const CUT_OFF = 'Was cut off in the middle of its last run';

export class JobRunner {
  private readonly base: Base;
  private readonly jobs: Job[] = [];
  private readonly startedAt: number;
  private timer: NodeJS.Timeout | undefined;
  private round: Promise<void> | undefined;
  private stopping = false;

  constructor(base: Base) {
    this.base = base;
    this.startedAt = base.clock.now();
  }

  add(...jobs: Job[]): void {
    for (const job of jobs) {
      if (this.jobs.some((j) => j.name === job.name)) throw new Error(`There are two jobs called ${job.name}`);
      this.jobs.push(job);
    }
  }

  start(): void {
    const look = (): void => {
      if (!this.round) void this.runDue();
    };
    this.timer = setInterval(look, LOOK_EVERY_MS);
    this.timer.unref();
    look();
  }

  /** Lets the running job finish. */
  async stop(): Promise<void> {
    this.stopping = true;
    clearInterval(this.timer);
    await this.round;
  }

  /** One after the other, so that a small machine keeps its power for the players. */
  runDue(): Promise<void> {
    const round = (this.round ?? Promise.resolve()).then(async () => {
      for (const job of this.jobs) if (!this.stopping) await this.runWhenDue(job);
    });
    const mine: Promise<void> = round.finally(() => {
      if (this.round === mine) this.round = undefined;
    });
    this.round = mine;
    return mine;
  }

  private async runWhenDue(job: Job): Promise<void> {
    const { db, clock, log } = this.base;
    try {
      await db.query('INSERT INTO jobs (name, next_run) VALUES ($1, 0) ON CONFLICT DO NOTHING', [job.name]);
      const now = clock.now();
      // a lease that nobody gave back: the last run took its process down. The page says so until one comes to its end
      const { count } = await db.query(
        `UPDATE jobs SET lease_until = $3, last_run = $2,
           last_ok = last_ok AND lease_until IS NULL,
           detail = CASE WHEN lease_until IS NULL THEN detail ELSE $4 END
         WHERE name = $1 AND next_run <= $2 AND (lease_until IS NULL OR lease_until <= $2)`,
        [job.name, now, now + LEASE_MS, CUT_OFF],
      );
      if (count === 0) return;
      const { ok, detail } = await this.attempt(job);
      await db.query('UPDATE jobs SET next_run = $2, lease_until = NULL, last_ok = $3, detail = $4 WHERE name = $1', [
        job.name,
        now + job.everyMs,
        ok,
        detail.slice(0, 300),
      ]);
    } catch (error) {
      log.error({ err: error, job: job.name }, 'job table is not reachable');
    }
  }

  private async attempt(job: Job): Promise<{ ok: boolean; detail: string }> {
    try {
      return { ok: true, detail: await job.run() };
    } catch (error) {
      this.base.log.error({ err: error, job: job.name }, 'job failed');
      return { ok: false, detail: (error as Error).message };
    }
  }

  /**
   * For the health page of the console: the jobs of this version, whichever process has run them. A row of the table that
   * no job belongs to any more is left out: it would stand there for ever.
   */
  async status(): Promise<JobStatus[]> {
    const { db, clock } = this.base;
    const now = clock.now();
    const rows = await db.query<{
      name: string;
      lease_until: number | null;
      last_run: number | null;
      last_ok: boolean | null;
      detail: string | null;
    }>('SELECT name, lease_until, last_run, last_ok, detail FROM jobs');
    const byName = new Map(rows.map((row) => [row.name, row]));
    return this.jobs
      .map((job): JobStatus => {
        const { lease_until, last_run = null, last_ok, detail } = byName.get(job.name) ?? {};
        const due = last_run === null ? this.startedAt : last_run + job.everyMs;
        // an old result says nothing about today, whether it was good or bad
        const isLate = now > due + LATE_MS && (lease_until ?? 0) <= now;
        const says = isLate ? `Is late: should run ${every(job.everyMs)}` : detail;
        return {
          name: job.name,
          ok: !isLate && (last_ok ?? true),
          ...(last_run === null ? {} : { lastRun: last_run }),
          ...(says ? { detail: says } : {}),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }
}
