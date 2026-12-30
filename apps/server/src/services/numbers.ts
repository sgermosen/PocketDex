/**
 * The numbers on the overview of the console, which every role may see. They are sums over everybody: nothing here is
 * about one family, and nobody is compared with anybody else. The job `metrics` adds them up every ten minutes.
 */
import type { AdminMetrics, Rarity } from '@game/core';
import { RARITIES } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from './base.ts';
import type { LiveStore } from './live.ts';

type Day = AdminMetrics['days'][number];

/** For the question whether big and small go out together. */
const TOGETHER_DAYS = 7;
const TOP_SPECIES = 10;

const kilometres = (meters: number): number => Math.round(meters / 100) / 10;

export class AdminNumbers {
  private readonly base: Base;
  private readonly live: LiveStore;

  constructor(base: Base, live: LiveStore) {
    this.base = base;
    this.live = live;
  }

  /** `days`: so many up to today, in UTC. */
  async of(days: number): Promise<AdminMetrics> {
    const today = utcDay(this.base.clock.now());
    const [byDay, totals, playedTogetherShare, met] = await Promise.all([
      this.byDay(addDays(today, 1 - days), today),
      this.totals(),
      this.togetherShare(addDays(today, 1 - TOGETHER_DAYS), today),
      this.met(),
    ]);
    const rarity = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>;
    for (const { count, species } of met) rarity[species.rarity] += count;
    return {
      days: byDay,
      totals,
      playedTogetherShare,
      topSpecies: met.slice(0, TOP_SPECIES).map(({ species, count }) => ({ speciesId: species.id, count })),
      rarity,
    };
  }

  /**
   * Oldest first and without a gap, but not before the first day on which anybody played or joined: whoever compares two
   * months would otherwise compare the second one with nothing. Tomorrow has a row as well, for those in the far east.
   */
  private async byDay(from: string, today: string): Promise<Day[]> {
    const { db } = this.base;
    const [{ first } = { first: null }] = await db.query<{ first: string | null }>(
      'SELECT min(day) AS first FROM metrics_days WHERE active_players > 0 OR new_families > 0',
    );
    const start = first === null || first > today ? today : first > from ? first : from;
    const rows = await db.query<{
      day: string;
      active_players: number;
      active_families: number;
      new_families: number;
      meters: number;
      purified: number;
      talks: number;
      trades: number;
      revenue_cents: number;
    }>(
      `SELECT day, active_players, active_families, new_families, meters, purified, talks, trades, revenue_cents
       FROM metrics_days WHERE day BETWEEN $1 AND $2`,
      [start, today],
    );
    const known = new Map(rows.map((row) => [row.day, row]));
    const days: Day[] = [];
    for (let day = start; day <= today; day = addDays(day, 1)) {
      const row = known.get(day);
      days.push({
        dayKey: day,
        activePlayers: row?.active_players ?? 0,
        activeFamilies: row?.active_families ?? 0,
        newFamilies: row?.new_families ?? 0,
        kilometres: kilometres(row?.meters ?? 0),
        purified: row?.purified ?? 0,
        talks: row?.talks ?? 0,
        trades: row?.trades ?? 0,
        revenueCents: row?.revenue_cents ?? 0,
      });
    }
    return days;
  }

  /** Who is here now, and what everybody has done since the start, also those who have left. */
  private async totals(): Promise<AdminMetrics['totals']> {
    const [row] = await this.base.db.query<{
      players: number;
      families: number;
      meters: number;
      purified: number;
      revenue: number;
    }>(
      `SELECT (SELECT count(*) FROM players) AS players, (SELECT count(*) FROM families) AS families,
         COALESCE(sum(meters), 0) AS meters, COALESCE(sum(purified), 0) AS purified,
         COALESCE(sum(revenue_cents), 0) AS revenue
       FROM metrics_days`,
    );
    const { players, families, meters, purified, revenue } = row!;
    return { players, families, kilometres: kilometres(meters), purified, revenueCents: revenue };
  }

  /** Of all families that played: the part in which a grown-up and a child did so on the same day. */
  private async togetherShare(from: string, to: string): Promise<number> {
    const [row] = await this.base.db.query<{ families: number; together: number }>(
      `SELECT count(DISTINCT family_id) AS families, count(DISTINCT family_id) FILTER (WHERE together) AS together
       FROM (
         SELECT p.family_id, bool_or(p.role = 'adult') AND bool_or(p.role = 'kid') AS together
         FROM player_days d JOIN players p ON p.id = d.player_id
         WHERE d.day BETWEEN $1 AND $2 GROUP BY p.family_id, d.day
       ) AS days`,
      [from, to],
    );
    const { families, together } = row!;
    return families ? together / families : 0;
  }

  /** The creatures that were helped so far, the most frequent ones first. An id that this version does not know is left out. */
  private async met() {
    const rows = await this.base.db.query<{ id: string; count: number }>(
      `SELECT s.key AS id, sum(s.value::BIGINT) AS count FROM metrics_days, jsonb_each_text(species) AS s
       GROUP BY s.key ORDER BY count DESC, id`,
    );
    const { speciesById } = this.live.content;
    return rows.flatMap(({ id, count }) => {
      const species = speciesById.get(id);
      return species ? [{ species, count }] : [];
    });
  }
}
