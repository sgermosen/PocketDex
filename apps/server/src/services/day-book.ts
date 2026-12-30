/** Numbers per player and local day, for the family report and the metrics. Taken from the state and the events. */
import type { GameEvent, PlayerState } from '@game/core';
import type { Queryable } from '../db/index.ts';
import { json } from '../db/index.ts';

interface Day {
  meters: number;
  activeMs: number;
  purified: number;
  talks: number;
  outings: number;
  /** Added to what is already stored; the others replace it. */
  trades: number;
  species: Record<string, number>;
}

export class DayBook {
  private readonly days = new Map<string, Day>();

  record(before: PlayerState, after: PlayerState, events: readonly GameEvent[]): void {
    const { dayKey, meters, activeMs, purified, talks, outings } = after.day;
    const counts = events.some((e) => e.type === 'purified' || e.type === 'trade.done');
    // presents and news reach people who are away, too: numbers of their last day that were deleted must not come back
    if (!dayKey || (after.day === before.day && !counts)) return;
    const known = this.days.get(dayKey);
    const day: Day = {
      meters,
      activeMs,
      purified,
      talks,
      outings,
      trades: known?.trades ?? 0,
      species: known?.species ?? {},
    };
    for (const e of events) {
      if (e.type === 'purified') day.species[e.speciesId] = (day.species[e.speciesId] ?? 0) + 1;
      else if (e.type === 'trade.done') day.trades++;
    }
    this.days.set(dayKey, day);
  }

  /** Afterwards the book is empty, so nothing can be added twice. */
  async write(t: Queryable, playerId: string): Promise<void> {
    const days = [...this.days];
    this.days.clear();
    for (const [day, d] of days) {
      if (!d.meters && !d.activeMs && !d.purified && !d.talks && !d.outings && !d.trades) continue;
      await t.query(
        `INSERT INTO player_days AS p (player_id, day, meters, active_ms, purified, talks, outings, trades, species)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         ON CONFLICT (player_id, day) DO UPDATE SET
           meters = EXCLUDED.meters, active_ms = EXCLUDED.active_ms, purified = EXCLUDED.purified,
           talks = EXCLUDED.talks, outings = EXCLUDED.outings, trades = p.trades + EXCLUDED.trades,
           species = add_counts(p.species, EXCLUDED.species)`,
        [
          playerId,
          day,
          Math.round(d.meters),
          Math.round(d.activeMs),
          d.purified,
          d.talks,
          d.outings,
          d.trades,
          json(d.species),
        ],
      );
    }
  }
}
