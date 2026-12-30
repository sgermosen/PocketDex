/**
 * The numbers on the overview of the console, which every role may see. They are sums over everybody: nothing here is
 * about one family, and nobody is compared with anybody else. The job `metrics` adds them up every ten minutes.
 */
import type { AdminMetrics, MemberRole, Rarity } from '@game/core';
import { BALANCE, MINUTE, RARITIES } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from './base.ts';
import type { LiveStore } from './live.ts';

type Day = AdminMetrics['days'][number];
type Charter = AdminMetrics['charter'];

/**
 * Whose days are added up, here and in jobs/metrics.ts. Should our lawyer say that children may not even be counted (question
 * L3 in docs/COMPLIANCE.md), 'kid' goes from this line and from no other. What has been added up until then stays.
 */
export const COUNTED_ROLES: readonly MemberRole[] = ['adult', 'kid'];

/**
 * Did this player (`d` is a row of player_days) do anything on that day? A walk that nobody has ended does so by itself when
 * the game is opened the next time, perhaps days later. That alone is no day of play.
 */
export const HAS_PLAYED = 'd.meters + d.active_ms + d.purified + d.talks + d.outings > 0';

/** For the question whether big and small go out together. */
const TOGETHER_DAYS = 7;
/** For what the charter steers by: as many days again lie before them, to compare. */
const CHARTER_DAYS = 28;
/** Families are asked how they walk in their sixth week, and what of the second is left. */
const [EARLY, LATE, OLDEST] = [2, 6, 12];
const TOP_SPECIES = 10;

const kilometres = (meters: number): number => Math.round(meters / 100) / 10;

/** Of fewer families nobody learns anything about the game, only something about people whom we know. */
const isGroup = (families: number): boolean => families >= BALANCE.limits.smallGroup;
const ratio = (part: number, whole: number, families: number): number | null =>
  isGroup(families) && whole > 0 ? part / whole : null;

export class AdminNumbers {
  private readonly base: Base;
  private readonly live: LiveStore;
  private readonly roles: readonly MemberRole[];

  constructor(base: Base, live: LiveStore, roles = COUNTED_ROLES) {
    this.base = base;
    this.live = live;
    this.roles = roles;
  }

  /** `days`: so many up to today, in UTC. */
  async of(days: number): Promise<AdminMetrics> {
    const today = utcDay(this.base.clock.now());
    const [byDay, totals, playedTogetherShare, charter, met] = await Promise.all([
      this.byDay(addDays(today, 1 - days), today),
      this.totals(),
      this.togetherShare(addDays(today, 1 - TOGETHER_DAYS), today),
      this.charter(today),
      this.met(),
    ]);
    const rarity = Object.fromEntries(RARITIES.map((r) => [r, 0])) as Record<Rarity, number>;
    for (const { count, species } of met) rarity[species.rarity] += count;
    return {
      days: byDay,
      totals,
      playedTogetherShare,
      charter,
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
      active_ms: number;
      ended: number;
      campfires: number;
      together: number;
      purified: number;
      talks: number;
      trades: number;
      revenue_cents: number;
    }>(
      `SELECT day, active_players, active_families, new_families, meters, active_ms, ended, campfires, together, purified,
         talks, trades, revenue_cents
       FROM metrics_days WHERE day BETWEEN $1 AND $2`,
      [start, today],
    );
    const known = new Map(rows.map((row) => [row.day, row]));
    const days: Day[] = [];
    for (let day = start; day <= today; day = addDays(day, 1)) {
      const row = known.get(day);
      // a day on which nobody was out is no secret
      const isOpen = !row || isGroup(row.active_families) || !(row.active_ms || row.ended);
      days.push({
        dayKey: day,
        activePlayers: row?.active_players ?? 0,
        activeFamilies: row?.active_families ?? 0,
        newFamilies: row?.new_families ?? 0,
        kilometres: kilometres(row?.meters ?? 0),
        screenMinutes: isOpen ? Math.round((row?.active_ms ?? 0) / MINUTE) : null,
        ended: isOpen ? (row?.ended ?? 0) : null,
        campfires: isOpen ? (row?.campfires ?? 0) : null,
        outingsTogether: isOpen ? (row?.together ?? 0) : null,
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
      `SELECT (SELECT count(*) FROM players WHERE role = ANY($1)) AS players, (SELECT count(*) FROM families) AS families,
         COALESCE(sum(meters), 0) AS meters, COALESCE(sum(purified), 0) AS purified,
         COALESCE(sum(revenue_cents), 0) AS revenue
       FROM metrics_days`,
      [this.roles],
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
         WHERE d.day BETWEEN $1 AND $2 AND p.role = ANY($3) AND ${HAS_PLAYED} GROUP BY p.family_id, d.day
       ) AS days`,
      [from, to, this.roles],
    );
    const { families, together } = row!;
    return families ? together / families : 0;
  }

  /** What our charter steers by. Today is not over yet, so it does not count. */
  private async charter(today: string): Promise<Charter> {
    const [now, before, weekSix] = await Promise.all([
      this.outings(addDays(today, -CHARTER_DAYS), addDays(today, -1)),
      this.outings(addDays(today, -2 * CHARTER_DAYS), addDays(today, -CHARTER_DAYS - 1)),
      this.weekSix(today),
    ]);
    const { together, campfire, metersPerMinute } = now;
    return { together, campfire, metersPerMinute, metersPerMinuteBefore: before.metersPerMinute, weekSix };
  }

  private async outings(
    from: string,
    to: string,
  ): Promise<Pick<Charter, 'together' | 'campfire' | 'metersPerMinute'>> {
    const { db } = this.base;
    const [sums] = await db.query<{
      ended: number;
      campfires: number;
      together: number;
      meters: number;
      active_ms: number;
    }>(
      // the minutes were not added up from the first day on, and metres without them would make the number too good
      `SELECT COALESCE(sum(ended), 0) AS ended, COALESCE(sum(campfires), 0) AS campfires,
         COALESCE(sum(together), 0) AS together, COALESCE(sum(meters) FILTER (WHERE active_ms > 0), 0) AS meters,
         COALESCE(sum(active_ms), 0) AS active_ms
       FROM metrics_days WHERE day BETWEEN $1 AND $2`,
      [from, to],
    );
    const [families] = await db.query<{ out: number; playing: number }>(
      `SELECT count(DISTINCT p.family_id) FILTER (WHERE d.ended > 0) AS out,
         count(DISTINCT p.family_id) FILTER (WHERE d.active_ms > 0) AS playing
       FROM player_days d JOIN players p ON p.id = d.player_id WHERE d.day BETWEEN $1 AND $2 AND p.role = ANY($3)`,
      [from, to, this.roles],
    );
    const { ended, campfires, together, meters, active_ms } = sums!;
    const { out, playing } = families!;
    return {
      together: ratio(together, ended, out),
      campfire: ratio(campfires, ended, out),
      metersPerMinute: ratio(meters, active_ms / MINUTE, playing),
    };
  }

  /** Only groups in which week 6 is over for everybody, also for whoever began on the Sunday. */
  private async weekSix(today: string): Promise<Charter['weekSix']> {
    const [row] = await this.base.db.query<{ families: number; walked: number; early: number; late: number }>(
      `SELECT COALESCE(sum(early.families), 0) AS families, COALESCE(sum(early.walked), 0) AS walked,
         COALESCE(sum(early.meters), 0) AS early, COALESCE(sum(late.meters), 0) AS late
       FROM metrics_weeks early JOIN metrics_weeks late ON late.began = early.began AND late.week = $2
       WHERE early.week = $1 AND early.began BETWEEN $3 AND $4`,
      [EARLY, LATE, addDays(today, -7 * OLDEST), addDays(today, -7 * LATE - 6)],
    );
    const { families, walked, early, late } = row!;
    // of those who walked, not of those who began: when four of five stay at home, it is the number of the fifth
    const share = ratio(late, early, walked);
    return share === null ? null : { share, families };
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
