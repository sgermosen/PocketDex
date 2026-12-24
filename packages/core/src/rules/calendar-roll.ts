/** Rolls days, weeks, festivals and expiries. Runs before every command of a player, so none can be forgotten. */

import { BALANCE } from '../balance.ts';
import { activeEvents, eventRun } from '../calendar.ts';
import type { Engine } from '../engine.ts';
import { FREE_RIDE_FLAG } from '../flags.ts';
import { newDay } from '../player.ts';
import { dailyQuests, syncEventQuests, weeklyBoard } from '../quests.ts';
import { hash32 } from '../rng.ts';
import { clockOfDay, DAY, dayKey, daysBetween, HOUR, weekOf } from '../time.ts';
import { finishOuting } from './outings.ts';
import { settleBoard, settleDaily } from './quest-board.ts';

/** Same list object when nothing is dropped: screens that watch it do not have to draw again. */
const keep = <T>(list: T[], stays: (x: T) => boolean): T[] => (list.every(stays) ? list : list.filter(stays));

export function rollCalendar(g: Engine): void {
  endForgottenOuting(g);
  rollDay(g);
  issueGuestSeeds(g);
  rollWeek(g);
  rollFestivals(g);
  dropExpired(g);
}

function endForgottenOuting(g: Engine): void {
  const o = g.s.outing;
  if (!o) return;
  if (g.now - (o.seenAt ?? o.startedAt) > BALANCE.limits.forgottenOutingHours * HOUR) finishOuting(g, true);
  else o.seenAt = g.now;
}

function rollDay(g: Engine): void {
  const { s } = g;
  const today = dayKey(g.ctx);
  const ahead = s.day.dayKey ? daysBetween(s.day.dayKey, today) : 1;
  // Flying west brings yesterday back (across the date line even two days): the day lasts longer, it does not start
  // again. A bigger step back means that the clock was wrong before and has been put right.
  if (ahead <= 0 && ahead >= -2) return;
  settleDaily(g);
  s.day = newDay(today);
  if (s.light.current < BALANCE.light.sunrise) g.light(BALANCE.light.sunrise - s.light.current, 'sunrise');
  s.quests.dayKey = today;
  s.quests.daily = dailyQuests(g.c, s, today);
  s.quests.dailyBonusClaimed = false;
  g.emit({ type: 'day.new', dayKey: today });
}

/** Without an account the phone makes its own seeds. Neighbouring days belong to spawn windows that cross midnight. */
function issueGuestSeeds(g: Engine): void {
  const { s } = g;
  if (!s.guest) return;
  const days = [-1, 0, 1].map((n) => dayKey({ now: g.now + n * DAY, tz: g.ctx.tz }));
  if (days.every((d) => s.seeds[d] !== undefined)) return;
  s.seeds = Object.fromEntries(days.map((d) => [d, hash32(s.id, 'seed', d)]));
}

function rollWeek(g: Engine): void {
  const { s, c } = g;
  const week = weekOf(s.day.dayKey);
  if (s.quests.weekKey !== week) {
    settleBoard(g, s.quests.weekly);
    s.quests.weekKey = week;
    s.quests.weekly = weeklyBoard(c, week);
    // one free ride a week. It does not pile up, and bought ones do not replace it
    const ride = c.items.find((i) => i.effect.type === 'ride');
    if (ride && !(s.flags[FREE_RIDE_FLAG] && s.bag[ride.id])) {
      g.give(ride.id, 1);
      s.flags[FREE_RIDE_FLAG] = 1;
    }
  }
  if (s.trail.weekKey !== week) {
    s.trail.weekKey = week;
    s.trail.thisWeek = 0;
  }
}

/** Festivals follow the day of the game, so that a flight cannot open one a second time. */
function rollFestivals(g: Engine): void {
  const clock = clockOfDay(g.s.day.dayKey);
  const running = new Set(activeEvents(g.c, clock).map((e) => eventRun(e, clock)));
  for (const [run, board] of Object.entries(g.s.quests.events)) if (!running.has(run)) settleBoard(g, board);
  syncEventQuests(g.c, g.s, clock);
}

function dropExpired(g: Engine): void {
  const { s, now } = g;
  s.personal = keep(s.personal, (p) => p.expiresAt > now);
  s.trails = keep(s.trails, (t) => t.expiresAt > now);
  const lasts = (x: { until: number; left?: number }): boolean => x.left !== undefined || x.until > now;
  s.boosts = keep(s.boosts, lasts);
  if (s.chime && !lasts(s.chime)) s.chime = null;
  if (s.finder && !lasts(s.finder)) s.finder = null;
  if (s.walkWell && s.walkWell.expiresAt <= now) s.walkWell = null;
  for (const [key, until] of Object.entries(s.claims)) if (until <= now) delete s.claims[key];
}
