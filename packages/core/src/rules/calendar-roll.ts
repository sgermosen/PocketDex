/** Rolls days, weeks, festivals and expiries. Runs before every command of a player, so none can be forgotten. */

import { original, produce } from 'immer';
import { BALANCE } from '../balance.ts';
import { activeEvents, eventRun } from '../calendar.ts';
import type { Ctx } from '../commands.ts';
import type { CosmeticDef, RealmDef } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { FREE_RIDE_FLAG } from '../flags.ts';
import { newDay } from '../player.ts';
import { syncEventQuests } from '../quests.ts';
import { hash32 } from '../rng.ts';
import { goalMet } from '../saga.ts';
import type { PlayerState } from '../state.ts';
import { clockOfDay, DAY, dayKey, daysBetween, HOUR, MINUTE, weekOf } from '../time.ts';
import { finishOuting } from './outings.ts';
import { nextFamilyQuest, putUpQuests, settleBoard } from './quest-board.ts';

/** Same list object when nothing is dropped: screens that watch it do not have to draw again. */
const keep = <T>(list: T[], stays: (x: T) => boolean): T[] => (list.every(stays) ? list : list.filter(stays));

const lasts = (x: { until: number; left?: number }, now: number): boolean => x.left !== undefined || x.until > now;
/** Hours without a sign of life: the next command ends this walk, unless it brings the steps of a pocket. */
export const isForgotten = (o: PlayerState['outing'], now: number, seen = now): boolean => {
  if (!o) return false;
  const last = o.seenAt ?? o.startedAt;
  // a clock that jumps ahead has ended the walk on the phone, and whoever set out again shall not find it still running
  const silence = Math.max(now - last, seen - last - (o.aheadBy ?? 0));
  return silence > BALANCE.limits.forgottenOutingHours * HOUR;
};
/** When the silence ended. A phone in the pocket tells of the whole walk afterwards, and nobody was silent while walking. */
const silentUntil = (now: number, walkedMs: number): number =>
  now - Math.min(BALANCE.trust.pocketMs, Math.max(0, Number(walkedMs) || 0));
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
/** So much was the clock of a guest ahead before somebody has put it right. For an account the server keeps the time. */
const wasAhead = (s: PlayerState, now: number): number =>
  s.guest && s.updatedAt - now > MINUTE ? s.updatedAt - now : 0;
/** An update may ask for less than somebody has already done. No step would ever move such a goal again. */
const isMet = (s: PlayerState, realm: RealmDef): boolean => {
  const progress = s.realms[realm.id];
  const open = progress && realm.stages[progress.stage];
  const known = open && progress.stages[open.id];
  return !!known && !known.cleared && open.goals.every((_, i) => goalMet(open, known, i));
};
/** Looks that came with an update, for a level that somebody has reached long ago. */
const isMissing =
  (s: PlayerState) =>
  (x: CosmeticDef): boolean =>
    x.source === 'level' && x.unlockLevel !== undefined && x.unlockLevel <= s.level && !s.wardrobe.owned.includes(x.id);

/**
 * Is there anything to roll? Asked before every command and nearly always answered with no. It reads the plain state,
 * because looking for the answer in a draft costs more than most rules, and a phone in a pocket feels that.
 */
function due(s: PlayerState, ctx: Ctx, walkedMs: number, ahead: number): boolean {
  const { now, content } = ctx;
  const until = silentUntil(now, walkedMs);
  if (wasAhead(s, now) || isForgotten(s.outing, until, until + ahead) || isNewDay(s, dayKey(ctx))) return true;
  if (content.realms.some((realm) => isMet(s, realm)) || content.cosmetics.some(isMissing(s))) return true;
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

/** walkedMs: this command brings the news of so much walking. */
export function rollCalendar(g: Engine, walkedMs = 0): void {
  if (!due(original(g.s)!, g.ctx, walkedMs, g.seen.now - g.now)) {
    showLife(g);
    return;
  }
  putClockRight(g);
  endForgottenOuting(g, walkedMs);
  rollDay(g);
  issueGuestSeeds(g);
  rollWeek(g);
  rollFestivals(g);
  dropExpired(g);
  followUpdate(g);
}

/** Whatever ends by the clock keeps the time that it had left. Wells would sleep and helpers would stay for months otherwise. */
function putClockRight(g: Engine): void {
  const ahead = wasAhead(g.s, g.now);
  if (ahead) moveBack(g.s, ahead);
}

function moveBack(s: PlayerState, ahead: number): void {
  for (const x of [...s.boosts, s.chime, s.finder]) if (x) x.until -= ahead;
  for (const x of [...s.personal, ...(s.walkWell ? [s.walkWell] : [])]) {
    x.bornAt -= ahead;
    x.expiresAt -= ahead;
  }
  for (const t of s.trails) t.expiresAt -= ahead;
  // not those of the map: whoever was met there belongs to a certain half hour, and that one is still to come
  for (const key of Object.keys(s.claims)) if (key.startsWith('w:')) s.claims[key]! -= ahead;
}

/**
 * The player on a phone whose clock was ahead by `ms` and has been put right, while the server cannot be asked: as if everything since then
 * had been played at the true time, which is what the server makes of it. `at` = when something happened last. `met` = whom they have met on the map
 * meanwhile: a clock that jumps forgets that, and the same half hour comes back.
 */
export const withClockPutBack = (state: PlayerState, ms: number, at: number, met: PlayerState['claims']): PlayerState =>
  produce(state, (s) => {
    if (ms > 0) moveBack(s, ms);
    Object.assign(s.claims, met);
    if (ms > 0 && s.outing) Object.assign(s.outing, { seenAt: at, aheadBy: ms });
    s.updatedAt = at;
  });

function endForgottenOuting(g: Engine, walkedMs: number): void {
  const until = silentUntil(g.now, walkedMs);
  if (isForgotten(g.s.outing, until, until + g.seen.now - g.now)) finishOuting(g, true);
  else showLife(g);
}

function showLife(g: Engine): void {
  const { outing } = g.s;
  if (!outing) return;
  outing.seenAt = g.now;
  const ahead = g.seen.now - g.now;
  if (ahead) outing.aheadBy = ahead;
  else delete outing.aheadBy;
}

function rollDay(g: Engine): void {
  const { s } = g;
  const today = dayKey(g.ctx);
  if (!isNewDay(s, today)) return;
  // a walk past midnight ends as it began
  s.day = { ...newDay(today), pass: !!s.outing && s.day.pass };
  // only a new player has none; later ones come with a walk and not with a day
  if (!s.quests.page) putUpQuests(g);
  forgetHours(g);
  g.emit({ type: 'day.new', dayKey: today });
}

/** The album keeps its dates, but nobody needs to know for ever at what hour a child was playing. */
function forgetHours(g: Engine): void {
  const { creatures, album, realms } = g.s;
  const before = g.now - BALANCE.limits.exactTimesDays * DAY;
  const noon = (time: number): number => clockOfDay(dayKey({ now: time, tz: g.ctx.tz })).now;
  // noon to the millisecond is the mark of a date that was rounded before, in whatever time zone that was
  const isExact = (time: number | undefined): time is number =>
    time !== undefined && time < before && time % DAY !== DAY / 2;
  // most of the time nothing is that old, so look at the plain state first: it is much faster than a draft
  const plain = original(g.s)!;
  for (const { uid, metAt } of Object.values(plain.creatures)) if (isExact(metAt)) creatures[uid]!.metAt = noon(metAt);
  for (const [id, { firstAt }] of Object.entries(plain.album)) if (isExact(firstAt)) album[id]!.firstAt = noon(firstAt);
  for (const [id, { clearedAt }] of Object.entries(plain.realms))
    if (isExact(clearedAt)) realms[id]!.clearedAt = noon(clearedAt);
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
    s.quests.weekKey = week;
    nextFamilyQuest(g, week);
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

/** What a new version of the content has changed for somebody who is further already. */
function followUpdate(g: Engine): void {
  const { s, c } = g;
  for (const realm of c.realms) {
    const progress = s.realms[realm.id];
    realm.stages.forEach((stage, i) => {
      if (progress?.stages[stage.id] && i <= progress.stage) g.settleStage(realm, i);
    });
  }
  for (const { id, unlockLevel } of c.cosmetics.filter(isMissing(s)))
    g.grant([{ type: 'cosmetic', id }], `level:${unlockLevel}`);
}
