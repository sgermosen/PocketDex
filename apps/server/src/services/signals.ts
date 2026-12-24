/** Notes things that an honest app never does. They feed the risk score; by themselves they block nobody. */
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
} as const;
export type SignalRule = keyof typeof SIGNAL_POINTS;

/** At most one row per player, rule and day, so that a loop in a program cannot fill the table. */
export async function signal(
  t: Queryable,
  playerId: string,
  rule: SignalRule,
  detail: string,
  now: number,
): Promise<void> {
  await t.query(
    `INSERT INTO signals (player_id, at, rule, points, detail)
     SELECT $1, $2, $3, $4, $5 WHERE NOT EXISTS (SELECT 1 FROM signals WHERE player_id = $1 AND rule = $3 AND at > $6)`,
    [playerId, now, rule, SIGNAL_POINTS[rule], detail.slice(0, 200), now - 86_400_000],
  );
}
