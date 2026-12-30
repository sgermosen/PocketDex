/** One trip: handshake, daylight, sunset, campfire. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { Grant } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { FRESH_QUESTS_FLAG } from '../flags.ts';
import type { Outing } from '../state.ts';
import { MINUTE } from '../time.ts';
import { leaveEncounter } from './encounters.ts';
import { finite, minutesUsedUp, quietNow, sunCovered } from './guards.ts';
import { putUpQuests } from './quest-board.ts';

function sunset(g: Engine): void {
  const o = g.s.outing;
  if (!o || o.sunset) return;
  o.sunset = true;
  g.events.push({ type: 'outing.sunset' });
}

export function tick(g: Engine, cmd: CommandOf<'tick'>): void {
  // never more than two minutes, so that a sleeping phone does not burn daylight; a clock that was put back counts nothing
  const ms = Math.min(2 * MINUTE, Math.max(0, finite(cmd.activeMs, 'activeMs')));
  const o = g.s.outing;
  if (!o || o.sunset) return;
  const before = o.daylightMs - o.activeMs;
  o.activeMs += ms;
  g.s.day.activeMs += ms;
  const left = o.daylightMs - o.activeMs;
  const dusk = BALANCE.limits.duskWarningMinutes * MINUTE;
  if (before > dusk && left <= dusk && left > 0) g.events.push({ type: 'outing.dusk', msLeft: left });
  if (left <= 0) return sunset(g);
  const reason = sunCovered(g) ? 'eclipse' : minutesUsedUp(g) ? 'minutes' : quietNow(g) ? 'quiet' : null;
  if (!reason) return;
  g.events.push({ type: 'sleepy', reason });
  sunset(g);
}

/** Boosts, chime and looking glass. They rest between two outings, so that going home never wastes them. */
const helpersOf = ({ s }: Engine) => [...s.boosts, s.chime, s.finder].filter((x) => x !== null);

export function outingStart(g: Engine, cmd: CommandOf<'outing.start'>): void {
  const s = g.s;
  if (s.outing) fail('busy', 'You are already out');
  if (sunCovered(g)) fail('eclipse', 'The moon covers the sun');
  if (quietNow(g)) fail('quietHours', 'The globe is sleeping now');
  if (minutesUsedUp(g)) fail('sleepy', 'That was a full day. The globe is resting');
  if (s.safety.requireHandshake && !cmd.together) fail('parentOnly', 'This adventure starts with two');
  // the next ones belong to the next walk: starting again without having gone anywhere brings none
  if (!s.flags[FRESH_QUESTS_FLAG]) {
    putUpQuests(g);
    s.flags[FRESH_QUESTS_FLAG] = 1;
  }
  s.outing = {
    startedAt: g.now,
    seenAt: g.now,
    ...(g.seen.now > g.now ? { aheadBy: g.seen.now - g.now } : {}),
    activeMs: 0,
    daylightMs: s.safety.outingMinutes * MINUTE,
    extended: false,
    together: !!cmd.together,
    meters: 0,
    purified: [],
    newPages: 0,
    wells: 0,
    talks: 0,
    sunset: false,
  };
  s.day.outings++;
  for (const x of helpersOf(g)) {
    if (x.left === undefined) continue;
    x.until = g.now + x.left;
    delete x.left;
  }
  g.emit({ type: 'outing.started', daylightMs: s.outing.daylightMs, together: s.outing.together });
  // starting again and again is not doing something together again and again
  if (!cmd.together || !g.allowed('handshake', BALANCE.limits.campfiresPerDay)) return;
  s.stats.together++;
  g.light(BALANCE.light.handshake, 'handshake');
  g.emit({ type: 'together', what: 'handshake' });
}

/** They were really out, and not only at the button: from here on an outing counts, for the rules and for the numbers of our team. */
export const isRealOuting = ({ meters, purified }: Pick<Outing, 'meters' | 'purified'>): boolean =>
  meters >= BALANCE.limits.campfireMinMeters || purified.length > 0;

/** The campfire. Also for an outing that was simply forgotten: closing the app never costs anything. */
export function finishOuting(g: Engine, forgotten = false): void {
  const s = g.s;
  const o = s.outing;
  need(o, 'noOuting', 'There is no outing to finish');
  leaveEncounter(g);
  const end = forgotten ? (o.seenAt ?? o.startedAt) : g.now;
  for (const x of helpersOf(g)) {
    if (x.until <= end) continue;
    x.left = x.until - end;
    x.until = end;
  }
  const grants: Grant[] = [];
  const { campfireMinMeters, campfiresPerDay } = BALANCE.limits;
  if (isRealOuting(o)) {
    delete s.flags[FRESH_QUESTS_FLAG];
    s.stats.outings++;
    s.trail.outings++;
    s.trail.thisWeek++;
    s.trail.lastDay = s.day.dayKey;
    // Here and not at the start, so that a wrong tap costs nothing. The calendar never takes one, and neither does a rainy
    // day with the joystick: these metres are the real ones. Whoever stays at home keeps the whole pass
    if (s.passDays > 0 && !s.day.pass && s.day.meters >= campfireMinMeters) {
      s.passDays--;
      s.day.pass = true;
    }
    if (g.allowed('campfire', campfiresPerDay)) {
      const { campfireButtons, campfireTogetherButtons } = BALANCE.reward;
      grants.push({ type: 'buttons', amount: campfireButtons + (o.together ? campfireTogetherButtons : 0) });
      g.grant(grants, 'campfire');
    }
  }
  g.emit({ type: 'outing.ended', outing: { ...o }, grants, ...(forgotten ? { forgotten: true as const } : {}) });
  s.outing = null;
}

/** The app asks a grown-up before it sends this. The rules only make sure that it happens once. */
export function outingExtend(g: Engine): void {
  const o = g.s.outing;
  need(o, 'noOuting', 'There is no outing');
  if (sunCovered(g)) fail('eclipse', 'The moon covers the sun');
  if (o.extended) fail('alreadyClaimed', 'Already extended once');
  if (quietNow(g)) fail('quietHours', 'The globe is sleeping now');
  if (minutesUsedUp(g)) fail('sleepy', 'That was a full day');
  o.extended = true;
  o.daylightMs = Math.max(o.daylightMs, o.activeMs) + BALANCE.limits.outingExtendMinutes * MINUTE;
  o.sunset = false;
}
