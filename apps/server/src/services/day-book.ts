/** Numbers per player and local day, for the family report and the metrics. Taken from the state and the events. */
import type { GameEvent, PlayerState } from '@game/core';
import { isRealOuting } from '@game/core';
import type { Queryable } from '../db/index.ts';
import { json } from '../db/index.ts';

interface Day {
  meters: number;
  activeMs: number;
  purified: number;
  talks: number;
  /** Starts. A tap on the button is one. */
  outings: number;
  // these are added to what is already stored, the others replace it
  ended: number;
  campfires: number;
  together: number;
  species: Record<string, number>;
}

export class DayBook {
  private readonly days = new Map<string, Day>();

  record(before: PlayerState, after: PlayerState, events: readonly GameEvent[]): void {
    const { dayKey, meters, activeMs, purified, talks, outings } = after.day;
    const counted = events.filter(
      (e) => e.type === 'purified' || (e.type === 'outing.ended' && isRealOuting(e.outing)),
    );
    // presents, trades and news reach people who are away, too: numbers of their last day that were deleted must not come back
    if (!dayKey || (after.day === before.day && !counted.length)) return;
    const known: Partial<Day> = this.days.get(dayKey) ?? {};
    const { ended = 0, campfires = 0, together = 0, species = {} } = known;
    const day: Day = { meters, activeMs, purified, talks, outings, ended, campfires, together, species };
    for (const e of counted) {
      if (e.type === 'purified') day.species[e.speciesId] = (day.species[e.speciesId] ?? 0) + 1;
      else if (e.type === 'outing.ended') {
        day.ended++;
        if (!e.forgotten) day.campfires++;
        if (e.outing.together) day.together++;
      }
    }
    this.days.set(dayKey, day);
  }

  /** Afterwards the book is empty, so nothing can be added twice. */
  async write(t: Queryable, playerId: string): Promise<void> {
    const days = [...this.days];
    this.days.clear();
    for (const [day, d] of days) {
      if (!d.meters && !d.activeMs && !d.purified && !d.talks && !d.outings && !d.ended) continue;
      await t.query(
        `INSERT INTO player_days AS p (player_id, day, meters, active_ms, purified, talks, outings, ended, campfires, together, species)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (player_id, day) DO UPDATE SET
           meters = EXCLUDED.meters, active_ms = EXCLUDED.active_ms, purified = EXCLUDED.purified,
           talks = EXCLUDED.talks, outings = EXCLUDED.outings, ended = p.ended + EXCLUDED.ended,
           campfires = p.campfires + EXCLUDED.campfires, together = p.together + EXCLUDED.together,
           species = add_counts(p.species, EXCLUDED.species)`,
        [
          playerId,
          day,
          Math.round(d.meters),
          Math.round(d.activeMs),
          d.purified,
          d.talks,
          d.outings,
          d.ended,
          d.campfires,
          d.together,
          json(d.species),
        ],
      );
    }
  }
}
