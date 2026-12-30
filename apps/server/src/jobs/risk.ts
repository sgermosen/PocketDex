/**
 * The two signs of a robot that only show over days: somebody who never sleeps, and one phone with the accounts of many
 * families. They are only written down. A person looks, and nobody is ever paused by a job.
 */
import { BALANCE, DAY } from '@game/core';
import { addDays, utcDay } from '../lib/clock.ts';
import type { Base } from '../services/base.ts';
import { SIGNAL_POINTS } from '../services/signals.ts';

const { longDayMs, longDayLooksBack, familiesPerPhone } = BALANCE.trust;
/** A shared phone lasts. Written down every night it would become a hundred points within ten days. */
const PHONES_AGAIN_DAYS = 30;

export async function lookForRobots({ db, clock }: Base): Promise<string> {
  const now = clock.now();
  // a phone without a network brings a day later: so several days are looked at every time, and each counts once. Also
  // after somebody has called it harmless, which is why these two do not go through signal()
  const { count: awake } = await db.query(
    `INSERT INTO signals (player_id, at, rule, points, detail)
     SELECT d.player_id, $1, 'awake', $2, d.day::TEXT FROM player_days d
     WHERE d.day > $3 AND d.active_ms >= $4 AND NOT EXISTS (
       SELECT 1 FROM signals s WHERE s.player_id = d.player_id AND s.rule = 'awake' AND s.detail = d.day::TEXT)
     ORDER BY d.player_id, d.day`,
    [now, SIGNAL_POINTS.awake, addDays(utcDay(now), -longDayLooksBack), longDayMs],
  );
  const { count: phones } = await db.query(
    `INSERT INTO signals (player_id, at, rule, points, detail)
     SELECT o.player_id, $1, 'phones', $2, max(o.families) || ' families' FROM (
       SELECT s.player_id, p.role, f.families FROM sessions s JOIN players p ON p.id = s.player_id
       JOIN (SELECT e.device_id, count(DISTINCT q.family_id) AS families
             FROM sessions e JOIN players q ON q.id = e.player_id WHERE e.expires_at > $1
             GROUP BY e.device_id HAVING count(DISTINCT q.family_id) >= $3) f ON f.device_id = s.device_id
       WHERE s.expires_at > $1) o
     WHERE o.role = 'adult' AND NOT EXISTS (
       SELECT 1 FROM signals s WHERE s.player_id = o.player_id AND s.rule = 'phones' AND s.at > $4)
     GROUP BY o.player_id ORDER BY o.player_id`,
    [now, SIGNAL_POINTS.phones, familiesPerPhone, now - PHONES_AGAIN_DAYS * DAY],
  );
  return `${awake} days without sleep and ${phones} grown-ups on a phone of many families written down`;
}
