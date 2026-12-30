/**
 * Notes things that an honest app never does, and what a person should look at in time. They feed the risk score; by
 * themselves they block nobody.
 */
import type { Queryable } from '../db/index.ts';

/** Rule and points (0-100 is the whole scale of the risk score). */
export const SIGNAL_POINTS = {
  /** A system command came from a phone. */
  forged: 40,
  /** A request without a valid proof of the genuine app. */
  integrity: 15,
  /** More walking or playing time than has really passed. */
  time: 5,
  /** Encounters faster than anybody can play them. */
  speed: 10,
  /** More of something on one day than anybody can do. */
  daily: 10,
  /** Commands that our app cannot write. */
  malformed: 20,
  /** Bill of another order or another family. */
  receipt: 40,
  /** A guest's save with more than anybody can have. */
  save: 20,
  /** 20 hours of play on one day. Only the nightly look finds these two, see jobs/risk.ts. */
  awake: 15,
  /** A phone on which grown-ups of many families are logged in. */
  phones: 10,
  /** No suspicion: somebody leaves, and a person should look before the day has come. See farewell.ts, askSupport. */
  leaving: 40,
} as const;
export type SignalRule = keyof typeof SIGNAL_POINTS;

/** From so many points on, a person of the support team looks at somebody. */
export const RISK_QUEUE_FROM = 40;

/**
 * At most one row per player, rule and day, so that a loop in a program cannot fill the table. A row that somebody has
 * called harmless does not count: what happens afterwards is new.
 */
export async function signal(
  t: Queryable,
  playerId: string,
  rule: SignalRule,
  detail: string,
  now: number,
): Promise<void> {
  await t.query(
    `INSERT INTO signals (player_id, at, rule, points, detail)
     SELECT $1, $2, $3, $4, $5 WHERE NOT EXISTS (
       SELECT 1 FROM signals WHERE player_id = $1 AND rule = $3
         AND at > GREATEST($6, (SELECT risk_cleared_at FROM players WHERE id = $1)))`,
    [playerId, now, rule, SIGNAL_POINTS[rule], detail.slice(0, 200), now - 86_400_000],
  );
}
