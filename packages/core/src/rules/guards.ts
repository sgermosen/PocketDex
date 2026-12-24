/** Questions that many rules ask first. */

import { BALANCE } from '../balance.ts';
import type { Grant } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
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
  if (typeof v !== 'number' || !Number.isFinite(v)) fail('invalid', `${what} must be a number`);
  return v as number;
}

/** A share: everything outside 0-1 is cut off, nonsense is refused. */
export const share = (v: unknown, what: string): number => Math.min(1, Math.max(0, finite(v, what)));

export const quietNow = (g: Engine): boolean =>
  !g.ctx.sandbox && inDailyWindow(minuteOfDay(g.ctx), g.s.safety.quietFrom, g.s.safety.quietTo);

export const minutesUsedUp = (g: Engine): boolean =>
  !g.ctx.sandbox && g.s.safety.dailyMinutes > 0 && g.s.day.activeMs >= g.s.safety.dailyMinutes * MINUTE;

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
