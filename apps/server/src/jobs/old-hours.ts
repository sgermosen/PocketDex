/** The rules look after a saved game only while somebody plays with it. For everybody else this job does, once a day. */
import type { PlayerState } from '@game/core';
import { SCHEMA_VERSION, withoutOldTimes } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from '../services/base.ts';
import type { Players } from '../services/players.ts';

/** A page holds whole saved games, and nobody else is served while one is taken apart. */
const PAGE = 50;

/**
 * Asks the day of the game and not `players.last_day`: that one also counts for a grown-up who only looks into the rooms
 * of the family and never plays.
 */
export async function forgetOldHours({ db, clock }: Base, players: Players): Promise<string> {
  const now = clock.now();
  const yesterday = addDays(utcDay(now), -1);
  let forgotten = 0;
  for (let last = '00000000-0000-0000-0000-000000000000'; ; ) {
    const rows = await db.query<{ id: string; tz: number; state: PlayerState | null }>(
      `SELECT id, (guard ->> 'tz')::INT AS tz, CASE WHEN state -> 'day' ->> 'dayKey' < $2 THEN state END AS state
         FROM players WHERE id > $1 ORDER BY id LIMIT ${PAGE}`,
      [last, yesterday],
    );
    for (const { id, tz, state } of rows) {
      // the state of an older version is brought up to date on the way
      const isDue = state && (state.schema !== SCHEMA_VERSION || withoutOldTimes(state, { now, tz }) !== state);
      if (isDue && (await db.tx((t) => players.forgetOldTimes(t, id)))) forgotten++;
    }
    if (rows.length < PAGE) return `${forgotten} saved games without their old hours`;
    last = rows.at(-1)!.id;
  }
}
