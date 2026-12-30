/** Questions that many rules ask first. */

import { BALANCE } from '../balance.ts';
import type { Grant } from '../content-types.ts';
import { sunIsCovered } from '../eclipses.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import type { Ring } from '../ids.ts';
import { RINGS } from '../ids.ts';
import type { Creature, Outing, RealmProgress } from '../state.ts';
import { inDailyWindow, MINUTE, minuteOfDay } from '../time.ts';

export function owned(g: Engine, uid: string): Creature {
  const c = Object.hasOwn(g.s.creatures, uid) ? g.s.creatures[uid] : undefined;
  need(c, 'notFound', 'You do not have this Brumigo');
  return c;
}

export function realmOf(g: Engine, id: string): RealmProgress {
  need(g.c.realmById.has(id), 'notFound', 'Unknown globe');
  const p = g.s.realms[id];
  need(p, 'locked', 'This globe is still sleeping');
  return p;
}

export function finite(v: unknown, what: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fail('invalid', `${what} must be a number`);
  // adding zero turns -0 into 0, which survives a trip through JSON
  return v + 0;
}

/** A share: everything outside 0-1 is cut off, nonsense is refused. */
export const share = (v: unknown, what: string): number => Math.min(1, Math.max(0, finite(v, what)));

export function ringOf(v: unknown): Ring {
  const ring = RINGS.find((r) => r === v);
  need(ring, 'invalid', 'Unknown ring');
  return ring;
}

export const quietNow = (g: Engine): boolean =>
  !g.ctx.sandbox && inDailyWindow(minuteOfDay(g.ctx), g.s.safety.quietFrom, g.s.safety.quietTo);

export const sunCovered = (g: Engine): boolean => !g.ctx.sandbox && sunIsCovered(g.now);

export const minutesUsedUp = (g: Engine): boolean =>
  !g.ctx.sandbox && g.s.safety.dailyMinutes > 0 && g.s.day.activeMs >= g.s.safety.dailyMinutes * MINUTE;

/** Among the uses of a day: the last metres came from the joystick. */
export const SOFA = 'sofa';

/** New faces without walking have a limit per day, whatever brings them. Not for a child who cannot walk much. */
export const metEnoughAtHome = (g: Engine): boolean =>
  !g.ctx.sandbox && !g.s.safety.gentle && g.s.day.strollPurified >= BALANCE.limits.strollPurifyPerDay;

/** A running outing before its sunset. */
export function needOuting(g: Engine): Outing {
  const o = g.s.outing;
  need(o, 'noOuting', 'Start an outing first');
  if (o.sunset) fail('sleepy', 'The Brumigos are asleep. Time for the campfire');
  return o;
}

/** Rewards that come from outside the content (support, gifts, orders) must name real things and sensible numbers. */
export function checkGrants(g: Engine, grants: readonly Grant[]): void {
  if (!Array.isArray(grants)) fail('invalid', 'Not a list of rewards');
  for (const x of grants) {
    const n =
      x.type === 'item'
        ? x.qty
        : x.type === 'seed'
          ? x.meters
          : x.type === 'pass'
            ? x.days
            : 'amount' in x
              ? x.amount
              : 1;
    if (!Number.isInteger(n) || n <= 0 || n > BALANCE.limits.grantMax) fail('invalid', 'Not a sensible amount');
    if (x.type === 'item') g.item(x.id);
    if (x.type === 'cosmetic') need(g.c.cosmeticById.has(x.id), 'notFound', 'Unknown look');
    if ('speciesId' in x) g.species(x.speciesId);
  }
}
