/**
 * Mails leave through a small queue in the database: a request never waits for the mail server, nothing is sent for a
 * transaction that failed, and a mail server that is down only delays the mail.
 */
import type { Mail, Mailer } from '../adapters.ts';
import type { Db, Tx } from '../db/index.ts';
import { newId } from '../lib/ids.ts';
import type { Base } from './base.ts';

const context = (id: string): string => `mail:${id}`;
/** Minutes until the next attempt. After the last one the mail is given up. */
const WAIT_MINUTES = [1, 5, 15, 60, 180, 360, 720];
/** While a mail is being sent, nobody else takes it for this long. */
const LEASE_MS = 2 * 60_000;

export class Outbox {
  private readonly base: Base;
  private readonly mailer: Mailer;
  private running: Promise<void> | undefined;

  constructor(base: Base, mailer: Mailer) {
    this.base = base;
    this.mailer = mailer;
  }

  async add(t: Tx, mail: Mail): Promise<void> {
    const id = newId();
    const now = this.base.clock.now();
    await t.query('INSERT INTO mails (id, sealed, next_at, created_at) VALUES ($1, $2, $3, $3)', [
      id,
      this.base.vault.seal(JSON.stringify(mail), context(id)),
      now,
    ]);
    t.afterCommit(() => void this.flush());
  }

  /** Sends what is due. Calls during a run wait for the same run and one more. */
  flush(): Promise<void> {
    const next = (this.running ?? Promise.resolve())
      .then(() => this.sendDue(this.base.db))
      .catch((error: unknown) => {
        this.base.log.error({ err: error }, 'mail queue stopped');
      });
    this.running = next;
    return next;
  }

  /** Waits for mails that are on their way right now. */
  async idle(): Promise<void> {
    await this.running;
  }

  /** Mails that the mail server did not take, although we have asked more than once. `since`: when the oldest was written. */
  async waiting(): Promise<{ count: number; since?: number }> {
    const [row] = await this.base.db.query<{ count: number; since: number | null }>(
      'SELECT count(*) AS count, min(created_at) AS since FROM mails WHERE attempts > 1',
    );
    const { count, since } = row!;
    return { count, ...(since === null ? {} : { since }) };
  }

  private async sendDue(db: Db): Promise<void> {
    for (;;) {
      const now = this.base.clock.now();
      const rows = await db.query<{ id: string; sealed: string; attempts: number }>(
        `UPDATE mails SET attempts = attempts + 1, next_at = $2
         WHERE id IN (SELECT id FROM mails WHERE next_at <= $1 ORDER BY next_at LIMIT 10 FOR UPDATE SKIP LOCKED)
         RETURNING id, sealed, attempts`,
        [now, now + LEASE_MS],
      );
      if (!rows.length) return;
      for (const row of rows) {
        try {
          await this.mailer.send(JSON.parse(this.base.vault.open(row.sealed, context(row.id))) as Mail);
          await db.query('DELETE FROM mails WHERE id = $1', [row.id]);
        } catch (error) {
          const wait = WAIT_MINUTES[row.attempts - 1];
          // the message of a mail server may repeat the address, so only its kind is logged
          this.base.log.warn(
            { mail: row.id, attempt: row.attempts, code: (error as { code?: string }).code, givenUp: !wait },
            'mail was not sent',
          );
          if (wait) await db.query('UPDATE mails SET next_at = $2 WHERE id = $1', [row.id, now + wait * 60_000]);
          else await db.query('DELETE FROM mails WHERE id = $1', [row.id]);
        }
      }
    }
  }
}
