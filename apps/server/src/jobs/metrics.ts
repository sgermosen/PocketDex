/** Adds up the numbers of all players per day. The sums contain no reference to anybody and stay for ever. */
import { DAY } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from '../services/base.ts';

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
  active_players = EXCLUDED.active_players, active_families = EXCLUDED.active_families, together_families = EXCLUDED.together_families,
  new_families = GREATEST(m.new_families, EXCLUDED.new_families), meters = EXCLUDED.meters, purified = EXCLUDED.purified, talks = EXCLUDED.talks,
  trades = EXCLUDED.trades, revenue_cents = EXCLUDED.revenue_cents, species = EXCLUDED.species, updated_at = EXCLUDED.updated_at`;

/** Days that can still change: local days run ahead of and behind UTC, and phones may have been offline for a week. */
const OPEN_DAYS = [1, 0, -1, -2, -3, -4, -5, -6, -7, -8];

export async function rollUpMetrics({ db, clock, config }: Base): Promise<string> {
  const now = clock.now();
  const today = utcDay(now);
  for (const n of OPEN_DAYS) {
    const day = addDays(today, n);
    const start = Date.parse(`${day}T00:00:00Z`);
    await db.query(ROLL_UP, [day, start, start + DAY, config.env !== 'production', now]);
  }
  return `${OPEN_DAYS.length} days added up`;
}
