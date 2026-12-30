/** Throws away what nobody needs any more. Data that is not there cannot be stolen. */
import { BALANCE, DAY } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from '../services/base.ts';
import { forgetOldProofs } from '../services/consent-proofs.ts';
import { forgetExpiredSessions } from '../services/sessions.ts';
import { forgetOldCommands } from '../services/sync.ts';

/** How far the family report looks back. Everything here is a promise of docs/legal: see DATA_MAP.md. */
export const REPORT_DAYS = 90;
const SIGNAL_DAYS = 180;
/** Phones without a session: long enough to register again after a holiday. */
const DEVICE_DAYS = 60;
/** Between families: opened gifts, trades that are over, answered questions, a yes to a friendship that waits, and who was friends with whom. */
const CONTACT_DAYS = 90;
/** A large gift that waits for a second person of our team. Whoever still misses it has written to us again by then. */
const WAITING_GRANT_DAYS = 90;
/** 24 months: what somebody of our own team did in the operations console. */
const AUDIT_DAYS = 730;
/** Bookings that forget their hour in one transaction. Whoever wants to erase one of them waits only for these. */
const BOOKINGS_AT_ONCE = 5_000;

/** Every few minutes: things with a time of their own. */
export async function removeExpired({ db, clock }: Base): Promise<string> {
  const now = clock.now();
  let rows = 0;
  for (const table of ['challenges', 'nonces', 'pair_codes', 'email_tokens', 'staff_sessions'])
    rows += (await db.query(`DELETE FROM ${table} WHERE expires_at <= $1`, [now])).count;
  rows += (await db.query('DELETE FROM attempts WHERE reset_at <= $1', [now])).count;
  rows += (await forgetExpiredSessions(db, now)).count;
  rows += (await forgetOldCommands(db, now)).count;
  return `${rows} expired rows removed, ${await endTrades(db, now)} trades out of time`;
}

/**
 * Writes down what everybody sees already. In silence: nobody has to hear that something was never answered. Whoever is
 * busy at a table is left out until the next time, because a job that waits while it holds others makes everybody wait.
 */
async function endTrades(db: Base['db'], now: number): Promise<number> {
  const { count } = await db.query(
    `UPDATE trades SET status = 'expired', ended_at = expires_at WHERE id IN (
       SELECT id FROM trades WHERE ended_at IS NULL AND expires_at <= $1 FOR UPDATE SKIP LOCKED)`,
    [now],
  );
  // and of trades that have gone with a player: no foreign key leads from a question to what it is about
  await db.query(
    `DELETE FROM approvals WHERE id IN (
       SELECT q.id FROM approvals q WHERE q.kind = 'trade' AND q.answered_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM trades t WHERE t.id = q.subject AND t.ended_at IS NULL)
       FOR UPDATE SKIP LOCKED)`,
  );
  return count;
}

/** Once a day: things that were useful for some months. */
export async function removeOld({ db, clock }: Base): Promise<string> {
  const now = clock.now();
  const today = utcDay(now);
  const { count: days } = await db.query('DELETE FROM player_days WHERE day < $1', [addDays(today, -REPORT_DAYS)]);
  const { count: signals } = await db.query('DELETE FROM signals WHERE at < $1', [now - SIGNAL_DAYS * DAY]);
  const { count: seeds } = await db.query('DELETE FROM family_seeds WHERE day < $1', [addDays(today, -30)]);
  const { count: devices } = await db.query(
    'DELETE FROM devices d WHERE last_day < $1 AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.device_id = d.id)',
    [addDays(today, -DEVICE_DAYS)],
  );
  const contacts = await forgetOldContacts(db, now);
  const { count: grants } = await db.query('DELETE FROM pending_grants WHERE created_at < $1', [
    now - WAITING_GRANT_DAYS * DAY,
  ]);
  // after the requests: they name the colleague who has asked
  const team = await forgetOldTeam(db, now);
  const proofs = await forgetOldProofs(db, now);
  const small = await forgetSmallGroups(db, addDays(today, -REPORT_DAYS));
  const hours = await forgetHours(db, now);
  return `${days} days, ${signals} signals, ${seeds} seeds, ${devices} devices, ${contacts}, ${grants} large gifts that waited, ${team.lines} lines of the audit log, ${team.people} former colleagues, ${proofs} proofs of a yes and what a few families did on ${small.days} days and in ${small.weeks} weeks removed, ${hours} bookings without their hour`;
}

/**
 * The sums stay for ever, because nobody is in them. When only a few families were out on a day, somebody may know who that
 * was, and services/numbers.ts never shows what they did. So it goes as soon as jobs/metrics.ts does not count that day any
 * more: how many they were stays, and what was paid. In the same way the weeks of a few families who began together.
 */
async function forgetSmallGroups(db: Base['db'], before: string): Promise<{ days: number; weeks: number }> {
  const which = [before, BALANCE.limits.smallGroup];
  const { count: days } = await db.query(
    `UPDATE metrics_days SET together_families = 0, meters = 0, active_ms = 0, ended = 0, campfires = 0, together = 0,
       purified = 0, talks = 0, trades = 0, species = '{}'
     WHERE day < $1 AND active_families < $2
       AND (together_families + meters + active_ms + ended + purified + talks + trades > 0 OR species <> '{}')`,
    which,
  );
  const { count: weeks } = await db.query(
    'DELETE FROM metrics_weeks WHERE began + 7 * week - 7 < $1 AND families < $2',
    which,
  );
  return { days, weeks };
}

/**
 * Of what came in and went out long ago only the day is kept, as in the saved game (rules/old-times.ts in core). It
 * is the day in UTC: nobody knows any more in which time zone somebody was. A row that an erasure holds in this moment
 * has gone a moment later, or waits until tomorrow: a job that waits while it holds others makes everybody wait.
 */
async function forgetHours(db: Base['db'], now: number): Promise<number> {
  const before = now - BALANCE.limits.exactTimesDays * DAY;
  let rows = 0;
  for (;;) {
    const { count } = await db.tx(async (t) => {
      // the numbers of the index `ledger_exact`: see 008_limits.sql
      await t.query("SELECT set_config('game.forget_hours', 'on', TRUE)");
      return t.query(
        `UPDATE ledger SET at = at / 86400000 * 86400000 + 43200000 WHERE id IN (
           SELECT id FROM ledger WHERE at < $1 AND at % 86400000 <> 43200000
           ORDER BY at LIMIT ${BOOKINGS_AT_ONCE} FOR UPDATE SKIP LOCKED)`,
        [before],
      );
    });
    rows += count;
    if (count < BOOKINGS_AT_ONCE) return rows;
  }
}

/** What is over between families. It happens in silence: nobody has to hear that a request was never answered. */
async function forgetOldContacts(db: Base['db'], now: number): Promise<string> {
  const before = now - CONTACT_DAYS * DAY;
  const { count: gifts } = await db.query('DELETE FROM gifts WHERE opened_at < $1', [before]);
  const { count: trades } = await db.query('DELETE FROM trades WHERE ended_at < $1', [before]);
  const { count: ended } = await db.query('DELETE FROM ended_friendships WHERE ended_at < $1', [before]);
  const { requests, questions } = await db.tx(async (t) => {
    // Every side has 90 days of its own, from its last yes. Counted from the first yes of anybody, a question would be
    // gone the night after it was asked, and the day would tell that the other one had asked long before
    let requests = 0;
    for (const side of ['a', 'b'])
      requests += (
        await t.query(
          `UPDATE friendships SET ${side}_said_at = NULL, ${side}_ok_at = NULL, ${side}_ok_by = NULL
           WHERE since IS NULL AND GREATEST(${side}_said_at, ${side}_ok_at) < $1`,
          [before],
        )
      ).count;
    await t.query('DELETE FROM friendships WHERE a_said_at IS NULL AND b_said_at IS NULL');
    // no foreign key leads from a question to what it is about, so the open ones of deleted players are still here
    const { count: questions } = await t.query(
      `DELETE FROM approvals q WHERE q.answered_at < $1 OR (q.answered_at IS NULL AND q.kind = 'friend'
         AND NOT EXISTS (SELECT 1 FROM friendships f WHERE f.id = q.subject
           AND CASE q.kid_id WHEN f.a_id THEN f.a_said_at ELSE f.b_said_at END IS NOT NULL))`,
      [before],
    );
    return { requests, questions };
  });
  return `${gifts} gifts, ${requests} requests, ${questions} questions, ${trades} trades, ${ended} friendships that have ended`;
}

/** Whoever has left the team stays for as long as the log speaks of them, and goes with the last of these lines. */
const forgetOldTeam = (db: Base['db'], now: number): Promise<{ lines: number; people: number }> =>
  db.tx(async (t) => {
    await t.query("SELECT set_config('game.erase', 'on', TRUE)");
    const { count: lines } = await t.query('DELETE FROM audit WHERE at < $1', [now - AUDIT_DAYS * DAY]);
    const { count: people } = await t.query(
      `DELETE FROM staff s WHERE s.disabled AND NOT EXISTS (
         SELECT 1 FROM audit a WHERE a.staff_id = s.id OR s.id::TEXT IN (a.target, a.detail ->> 'requestedBy'))`,
    );
    return { lines, people };
  });

/** Seeds of the next days for everybody who has played lately, so that the first request of a morning is quick. */
export async function prepareSeeds({ db, clock }: Base): Promise<string> {
  const today = utcDay(clock.now());
  // the first 32 bits of a random UUID are random bits of the operating system
  const { count } = await db.query(
    `INSERT INTO family_seeds (family_id, day, seed)
     SELECT f.id, d.day, ('x' || left(gen_random_uuid()::TEXT, 8))::BIT(32)::BIGINT
     FROM families f CROSS JOIN unnest($1::DATE[]) AS d (day) WHERE f.last_day >= $2
     ON CONFLICT DO NOTHING`,
    [[0, 1, 2, 3].map((n) => addDays(today, n)), addDays(today, -14)],
  );
  return `${count} seeds prepared`;
}
