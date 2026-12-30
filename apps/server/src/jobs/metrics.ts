/**
 * Adds up the numbers of all players per day. The sums contain no reference to anybody and stay for ever. A family that
 * leaves takes its own days along, but what has been added up once does not become less: a day of last week was what it
 * was. Only money can go down again, when a store pays it back.
 */
import { DAY } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from '../services/base.ts';
import { REPORT_DAYS } from './cleaning.ts';

const ROLL_UP = `
WITH played AS (
  SELECT d.*, p.family_id, p.role FROM player_days d JOIN players p ON p.id = d.player_id WHERE d.day = $1
), families_of_day AS (
  SELECT family_id, bool_or(role = 'adult') AND bool_or(role = 'kid') AS together FROM played GROUP BY family_id
), met AS (
  SELECT s.key, sum(s.value::BIGINT) AS n FROM played, jsonb_each_text(played.species) AS s GROUP BY s.key
)
INSERT INTO metrics_days AS m (day, active_players, active_families, together_families, new_families, meters, purified, talks, trades, revenue_cents, species, updated_at)
SELECT $1::DATE,
  (SELECT count(*) FROM played),
  (SELECT count(*) FROM families_of_day),
  (SELECT count(*) FROM families_of_day WHERE together),
  (SELECT count(*) FROM families WHERE created_at >= $2 AND created_at < $3),
  (SELECT COALESCE(sum(meters), 0) FROM played),
  (SELECT COALESCE(sum(purified), 0) FROM played),
  (SELECT COALESCE(sum(talks), 0) FROM played),
  -- not from player_days: people also trade on days on which they do not play
  (SELECT count(*) FROM trades WHERE status = 'done' AND ended_at >= $2 AND ended_at < $3),
  (SELECT COALESCE(sum(price_cents), 0) FROM orders WHERE status IN ('paid', 'granted') AND paid_at >= $2 AND paid_at < $3 AND ($4 OR environment IS DISTINCT FROM 'sandbox')),
  (SELECT COALESCE(jsonb_object_agg(key, n), '{}') FROM met),
  $5
ON CONFLICT (day) DO UPDATE SET
  active_players = GREATEST(m.active_players, EXCLUDED.active_players),
  active_families = GREATEST(m.active_families, EXCLUDED.active_families),
  together_families = GREATEST(m.together_families, EXCLUDED.together_families),
  new_families = GREATEST(m.new_families, EXCLUDED.new_families),
  meters = GREATEST(m.meters, EXCLUDED.meters),
  purified = GREATEST(m.purified, EXCLUDED.purified),
  talks = GREATEST(m.talks, EXCLUDED.talks),
  trades = GREATEST(m.trades, EXCLUDED.trades),
  revenue_cents = EXCLUDED.revenue_cents,
  species = (SELECT COALESCE(jsonb_object_agg(most.key, most.n), '{}') FROM (
    SELECT key, max(value::BIGINT) AS n
    FROM (SELECT * FROM jsonb_each_text(m.species) UNION ALL SELECT * FROM jsonb_each_text(EXCLUDED.species)) AS counts
    GROUP BY key) AS most),
  updated_at = EXCLUDED.updated_at`;

/** Local days run ahead of and behind UTC, and most phones without a network find one within a week. */
const OPEN_DAYS = { from: -8, to: 1 };
/**
 * A phone may come back from a longer holiday, and a store may pay back after weeks. Days that the cleaning job has thrown
 * away would add up to nothing, so nobody asks for them again.
 */
const OLD_DAYS = { from: -REPORT_DAYS, to: OPEN_DAYS.from - 1 };

async function addUp({ db, clock, config }: Base, days: { from: number; to: number }): Promise<string> {
  const now = clock.now();
  const today = utcDay(now);
  for (let n = days.to; n >= days.from; n--) {
    const day = addDays(today, n);
    const start = Date.parse(`${day}T00:00:00Z`);
    await db.query(ROLL_UP, [day, start, start + DAY, config.env !== 'production', now]);
  }
  return `${days.to - days.from + 1} days added up`;
}

/** Every few minutes: the days that still change all the time. */
export const rollUpMetrics = (base: Base): Promise<string> => addUp(base, OPEN_DAYS);

/** Once a day: all others that somebody can still bring something for. */
export const rollUpOldDays = (base: Base): Promise<string> => addUp(base, OLD_DAYS);
