/** One random number per family and local day decides who waits where. The phones get them some days ahead. */
import { BALANCE } from '@game/core';
import type { Queryable } from '../db/index.ts';
import { addDays } from '../lib/clock.ts';
import { newSeed } from '../lib/ids.ts';

/**
 * The days whose seeds a player gets: yesterday, for time zones, today, and all the others ahead, for a holiday without
 * network. What a phone has played with before stays in its state: see sysSeeds() of the rules.
 */
export const seedDays = (today: string): string[] =>
  Array.from({ length: BALANCE.limits.seedDays }, (_, n) => addDays(today, n - 1));

/** Existing seeds never change: a phone may already have played with them. */
export async function familySeeds(
  t: Queryable,
  familyId: string,
  days: readonly string[],
): Promise<Record<string, number>> {
  const read = () =>
    t.query<{ day: string; seed: number }>(
      'SELECT day, seed FROM family_seeds WHERE family_id = $1 AND day = ANY($2::DATE[]) ORDER BY day',
      [familyId, days],
    );
  let rows = await read();
  if (rows.length < days.length) {
    await t.query(
      'INSERT INTO family_seeds (family_id, day, seed) SELECT $1, * FROM unnest($2::DATE[], $3::BIGINT[]) ON CONFLICT DO NOTHING',
      [familyId, days, days.map(newSeed)],
    );
    rows = await read();
  }
  return Object.fromEntries(rows.map((r) => [r.day, r.seed]));
}
