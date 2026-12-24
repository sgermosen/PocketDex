/** Rolls days, weeks, festivals and expiries. Runs before every command of a player, so none can be forgotten. */

import { original } from 'immer';
import { BALANCE } from '../balance.ts';
import { activeEvents, eventRun } from '../calendar.ts';
import type { Ctx } from '../commands.ts';
import type { Engine } from '../engine.ts';
import { FREE_RIDE_FLAG } from '../flags.ts';
import { newDay } from '../player.ts';
import { dailyQuests, syncEventQuests, weeklyBoard } from '../quests.ts';
import { hash32 } from '../rng.ts';
import type { PlayerState } from '../state.ts';
import { clockOfDay, DAY, dayKey, daysBetween, HOUR, weekOf } from '../time.ts';
import { finishOuting } from './outings.ts';
import { settleBoard, settleDaily } from './quest-board.ts';

/** Same list object when nothing is dropped: screens that watch it do not have to draw again. */
const keep = <T>(list: T[], stays: (x: T) => boolean): T[] => (list.every(stays) ? list : list.filter(stays));

const lasts = (x: { until: number; left?: number }, now: number): boolean => x.left !== undefined || x.until > now;
const forgotten = (o: PlayerState['outing'], now: number): boolean =>
  !!o && now - (o.seenAt ?? o.startedAt) > BALANCE.limits.forgottenOutingHours * HOUR;
/**
 * Flying west brings yesterday back (across the date line even two days): the day lasts longer, it does not start
 * again. A bigger step back means that the clock was wrong before and has been put right.
 */
const isNewDay = (s: PlayerState, today: string): boolean => {
  const ahead = s.day.dayKey ? daysBetween(s.day.dayKey, today) : 1;
  return ahead > 0 || ahead < -2;
};
/** Neighbouring days belong to spawn windows that cross midnight. */
const seedDays = ({ now, tz }: Ctx): string[] => [-1, 0, 1].map((n) => dayKey({ now: now + n * DAY, tz }));
/** Festivals follow the day of the game, so that a flight cannot open one a second time. */
const festivalsOn = (c: Ctx['content'], day: string): string[] =>
  activeEvents(c, clockOfDay(day)).map((e) => eventRun(e, clockOfDay(day)));

/**
 * Is there anything to roll? Asked before every command and nearly always answered with no. It reads the plain state,
 * because looking for the answer in a draft costs more than most rules, and a phone in a pocket feels that.
 */
function due(s: PlayerState, ctx: Ctx): boolean {
  const { now, content } = ctx;
  if (forgotten(s.outing, now) || isNewDay(s, dayKey(ctx))) return true;
  if (s.guest && seedDays(ctx).some((d) => s.seeds[d] === undefined)) return true;
  const week = weekOf(s.day.dayKey);
  if (s.quests.weekKey !== week || s.trail.weekKey !== week) return true;
  const boards = Object.keys(s.quests.events);
  const running = festivalsOn(content, s.day.dayKey);
  if (boards.length !== running.length || running.some((run) => !boards.includes(run))) return true;
  return (
    [...s.personal, ...s.trails, ...(s.walkWell ? [s.walkWell] : [])].some((x) => x.expiresAt <= now) ||
    [...s.boosts, s.chime, s.finder].some((x) => x && !lasts(x, now)) ||
    Object.values(s.claims).some((until) => until <= now)
  );
}

export function rollCalendar(g: Engine): void {
  if (!due(original(g.s)!, g.ctx)) {
    if (g.s.outing) g.s.outing.seenAt = g.now;
    return;
  }
  endForgottenOuting(g);
  rollDay(g);
  issueGuestSeeds(g);
  rollWeek(g);
  rollFestivals(g);
  dropExpired(g);
}

function endForgottenOuting(g: Engine): void {
  const o = g.s.outing;
  if (forgotten(o, g.now)) finishOuting(g, true);
  else if (o) o.seenAt = g.now;
}

function rollDay(g: Engine): void {
  const { s } = g;
  const today = dayKey(g.ctx);
  if (!isNewDay(s, today)) return;
  settleDaily(g);
  s.day = newDay(today);
  if (s.light.current < BALANCE.light.sunrise) g.light(BALANCE.light.sunrise - s.light.current, 'sunrise');
  s.quests.dayKey = today;
  s.quests.daily = dailyQuests(g.c, s, today);
  s.quests.dailyBonusClaimed = false;
  g.emit({ type: 'day.new', dayKey: today });
}

/** Without an account the phone makes its own seeds. */
function issueGuestSeeds(g: Engine): void {
  const { s } = g;
  if (!s.guest) return;
  const days = seedDays(g.ctx);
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

function rollFestivals(g: Engine): void {
  const day = g.s.day.dayKey;
  const running = festivalsOn(g.c, day);
  for (const [run, board] of Object.entries(g.s.quests.events)) if (!running.includes(run)) settleBoard(g, board);
  syncEventQuests(g.c, g.s, clockOfDay(day));
}

function dropExpired(g: Engine): void {
  const { s, now } = g;
  s.personal = keep(s.personal, (p) => p.expiresAt > now);
  s.trails = keep(s.trails, (t) => t.expiresAt > now);
  s.boosts = keep(s.boosts, (b) => lasts(b, now));
  if (s.chime && !lasts(s.chime, now)) s.chime = null;
  if (s.finder && !lasts(s.finder, now)) s.finder = null;
  if (s.walkWell && s.walkWell.expiresAt <= now) s.walkWell = null;
  for (const [key, until] of Object.entries(s.claims)) if (until <= now) delete s.claims[key];
}
