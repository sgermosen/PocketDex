/**
 * Adds up the numbers of all players per day, and of all families per week since they began. The sums contain no reference
 * to anybody and stay for ever. A family that leaves takes its own days along, but what has been added up once does not
 * become less: a day of last week was what it was. Only money can go down again, when a store pays it back. So every
 * statement here may run twice, or stop and begin again.
 */
import type { MemberRole } from '@game/core';
import { DAY } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from '../services/base.ts';
import { COUNTED_ROLES, HAS_PLAYED } from '../services/numbers.ts';
import { REPORT_DAYS } from './cleaning.ts';

const ROLL_UP_DAY = `
WITH days AS (
  SELECT d.*, p.family_id, p.role, ${HAS_PLAYED} AS played
  FROM player_days d JOIN players p ON p.id = d.player_id WHERE d.day = $1 AND p.role = ANY($6)
), families_of_day AS (
  SELECT family_id, bool_or(role = 'adult') AND bool_or(role = 'kid') AS together FROM days WHERE played GROUP BY family_id
), met AS (
  SELECT s.key, sum(s.value::BIGINT) AS n FROM days, jsonb_each_text(days.species) AS s GROUP BY s.key
)
INSERT INTO metrics_days AS m (day, active_players, active_families, together_families, new_families, meters, active_ms, ended, campfires, together, purified, talks, trades, revenue_cents, species, updated_at)
SELECT $1::DATE,
  (SELECT count(*) FROM days WHERE played),
  (SELECT count(*) FROM families_of_day),
  (SELECT count(*) FROM families_of_day WHERE together),
  (SELECT count(*) FROM families WHERE created_at >= $2 AND created_at < $3),
  (SELECT COALESCE(sum(meters), 0) FROM days),
  (SELECT COALESCE(sum(active_ms), 0) FROM days),
  (SELECT COALESCE(sum(ended), 0) FROM days),
  (SELECT COALESCE(sum(campfires), 0) FROM days),
  (SELECT COALESCE(sum(together), 0) FROM days),
  (SELECT COALESCE(sum(purified), 0) FROM days),
  (SELECT COALESCE(sum(talks), 0) FROM days),
  -- not from player_days: people also trade on days on which they do not play
  (SELECT count(*) FROM trades t WHERE status = 'done' AND ended_at >= $2 AND ended_at < $3
     AND NOT EXISTS (SELECT 1 FROM players p WHERE p.id IN (t.from_id, t.to_id) AND p.role <> ALL($6))),
  (SELECT COALESCE(sum(price_cents), 0) FROM orders WHERE status IN ('paid', 'granted') AND paid_at >= $2 AND paid_at < $3 AND ($4 OR environment IS DISTINCT FROM 'sandbox')),
  (SELECT COALESCE(jsonb_object_agg(key, n), '{}') FROM met),
  $5
ON CONFLICT (day) DO UPDATE SET
  active_players = GREATEST(m.active_players, EXCLUDED.active_players),
  active_families = GREATEST(m.active_families, EXCLUDED.active_families),
  together_families = GREATEST(m.together_families, EXCLUDED.together_families),
  new_families = GREATEST(m.new_families, EXCLUDED.new_families),
  meters = GREATEST(m.meters, EXCLUDED.meters),
  active_ms = GREATEST(m.active_ms, EXCLUDED.active_ms),
  ended = GREATEST(m.ended, EXCLUDED.ended),
  campfires = GREATEST(m.campfires, EXCLUDED.campfires),
  together = GREATEST(m.together, EXCLUDED.together),
  purified = GREATEST(m.purified, EXCLUDED.purified),
  talks = GREATEST(m.talks, EXCLUDED.talks),
  trades = GREATEST(m.trades, EXCLUDED.trades),
  revenue_cents = EXCLUDED.revenue_cents,
  species = (SELECT COALESCE(jsonb_object_agg(most.key, most.n), '{}') FROM (
    SELECT key, max(value::BIGINT) AS n
    FROM (SELECT * FROM jsonb_each_text(m.species) UNION ALL SELECT * FROM jsonb_each_text(EXCLUDED.species)) AS counts
    GROUP BY key) AS most),
  updated_at = EXCLUDED.updated_at`;

/** So long we look at how a family walks after it has begun. */
const WEEKS = 12;
/**
 * $1 to $2 are the days that may have changed. A week is another one for each family of a group: the one that began on
 * Monday is the first to reach it, the one of Sunday leaves it twelve days later.
 */
const ROLL_UP_WEEKS = `
WITH groups AS (
  -- from the sums and not from the families: who has left since then has begun as well
  SELECT date_trunc('week', day::TIMESTAMP)::DATE AS monday, sum(new_families) AS families
  FROM metrics_days GROUP BY 1 HAVING sum(new_families) > 0
), weeks AS (
  SELECT monday, families, week FROM groups CROSS JOIN generate_series(1, ${WEEKS}) AS week
  WHERE monday + 7 * week - 7 <= $2::DATE AND monday + 7 * week + 5 >= $1::DATE
    -- of a week that has partly been deleted the sum would be too small
    AND monday + 7 * week - 7 >= $3::DATE
), walks AS (
  SELECT date_trunc('week', f.born::TIMESTAMP)::DATE AS monday,
    -- in the west it may still be the day before
    GREATEST(d.day - f.born, 0) / 7 + 1 AS week, f.id, sum(d.meters) AS meters
  FROM player_days d JOIN players p ON p.id = d.player_id
    JOIN (SELECT id, DATE '1970-01-01' + (created_at / ${DAY})::INTEGER AS born FROM families) AS f ON f.id = p.family_id
  WHERE d.day >= $1::DATE - 12 AND p.role = ANY($4)
  GROUP BY 1, 2, 3 HAVING sum(d.meters) > 0
)
INSERT INTO metrics_weeks AS m (began, week, families, walked, meters, updated_at)
SELECT monday, week, families, count(id), COALESCE(sum(meters), 0), $5
FROM weeks LEFT JOIN walks USING (monday, week) GROUP BY monday, week, families
ON CONFLICT (began, week) DO UPDATE SET
  families = GREATEST(m.families, EXCLUDED.families),
  walked = GREATEST(m.walked, EXCLUDED.walked),
  meters = GREATEST(m.meters, EXCLUDED.meters),
  updated_at = EXCLUDED.updated_at`;

/** Local days run ahead of and behind UTC, and most phones without a network find one within a week. */
const OPEN_DAYS = { from: -8, to: 1 };
/**
 * A phone may come back from a longer holiday, and a store may pay back after weeks. Days that the cleaning job has thrown
 * away would add up to nothing, so nobody asks for them again.
 */
const OLD_DAYS = { from: -REPORT_DAYS, to: OPEN_DAYS.from - 1 };

async function addUp(
  { db, clock, config }: Base,
  { from, to }: { from: number; to: number },
  roles: readonly MemberRole[],
): Promise<string> {
  const now = clock.now();
  const today = utcDay(now);
  for (let n = to; n >= from; n--) {
    const day = addDays(today, n);
    const start = Date.parse(`${day}T00:00:00Z`);
    await db.query(ROLL_UP_DAY, [day, start, start + DAY, config.env !== 'production', now, roles]);
  }
  // after the days: they know how many families began
  const { count } = await db.query(ROLL_UP_WEEKS, [
    addDays(today, from),
    addDays(today, to),
    addDays(today, -REPORT_DAYS),
    roles,
    now,
  ]);
  return `${to - from + 1} days and ${count} weeks added up`;
}

/** Every few minutes: the days that still change all the time. */
export const rollUpMetrics = (base: Base, roles = COUNTED_ROLES): Promise<string> => addUp(base, OPEN_DAYS, roles);

/** Once a day: all others that somebody can still bring something for. */
export const rollUpOldDays = (base: Base, roles = COUNTED_ROLES): Promise<string> => addUp(base, OLD_DAYS, roles);
