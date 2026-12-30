/** Using something from the bag. */

import { BALANCE } from '../balance.ts';
import type { CommandOf } from '../commands.ts';
import type { ItemEffect } from '../content-types.ts';
import type { Engine } from '../engine.ts';
import { fail, need } from '../errors.ts';
import { FREE_RIDE_FLAG } from '../flags.ts';
import type { Ring } from '../ids.ts';
import { targetOf } from '../objectives.ts';
import { lightCap } from '../player.ts';
import { currentStage, stageProgress } from '../saga.ts';
import { rideGuests } from '../spawn.ts';
import { dayKey, MINUTE } from '../time.ts';
import { metEnoughAtHome, needOuting } from './guards.ts';

type EffectOf<T extends ItemEffect['type']> = Extract<ItemEffect, { type: T }>;

export function itemUse(g: Engine, cmd: CommandOf<'item.use'>): void {
  const item = g.item(cmd.item);
  if (!g.s.bag[item.id]) fail('notEnoughItems', `No ${item.name} left`);
  const e = item.effect;
  // rides and keys share one allowance: a family can skip some walking, never most of it
  if (e.type === 'ride' || e.type === 'gate') g.useDaily('shortcut', BALANCE.limits.shortcutsPerDay);
  g.useDaily(`item:${item.id}`, item.dailyCap);
  g.take(item.id);
  switch (e.type) {
    case 'light':
      return lightDrop(g, e);
    case 'chime':
      return chime(g, e);
    case 'boost':
      return boost(g, e);
    case 'finder':
      return finder(g, e);
    case 'ride':
      return ride(g, e, cmd.guest);
    case 'memory':
      return memory(g);
    case 'gate':
      return lanternKey(g);
    default:
      return fail('invalid', 'This is used somewhere else');
  }
}

function lightDrop(g: Engine, e: EffectOf<'light'>): void {
  if (g.s.light.current >= lightCap(g.s)) fail('notReady', 'Your lantern is already full');
  g.light(e.amount, 'item');
}

/** The same helper used twice lasts twice as long. */
const extended = (g: Engine, running: { until: number } | null | undefined, minutes: number): number =>
  Math.max(g.now, running?.until ?? 0) + minutes * MINUTE;

function chime(g: Engine, e: EffectOf<'chime'>): void {
  needOuting(g);
  const running = g.s.chime;
  if (running && running.element !== e.element) fail('busy', 'Another chime is still ringing');
  g.s.chime = {
    until: extended(g, running, e.minutes),
    everyMeters: e.everyMeters,
    metersToNext: Math.min(running?.metersToNext ?? BALANCE.spawn.chimeFirstM, e.everyMeters),
    ...(e.element ? { element: e.element } : {}),
  };
  g.events.push({ type: 'chime', until: g.s.chime.until });
}

function boost(g: Engine, e: EffectOf<'boost'>): void {
  const { s } = g;
  needOuting(g);
  const running = s.boosts.find((b) => b.stat === e.stat);
  if (running && running.multiplier !== e.multiplier) fail('busy', 'Something like this is still helping you');
  const until = extended(g, running, e.minutes);
  s.boosts = [...s.boosts.filter((b) => b.stat !== e.stat), { stat: e.stat, multiplier: e.multiplier, until }];
  g.events.push({ type: 'boost', stat: e.stat, until });
}

function finder(g: Engine, e: EffectOf<'finder'>): void {
  needOuting(g);
  const running = g.s.finder;
  const until = extended(g, running, e.minutes);
  g.s.finder = { until, radiusM: Math.max(e.radiusM, running?.radiusM ?? 0) };
  g.events.push({ type: 'boost', stat: 'finder', until });
}

/** Somebody comes to the door. Refused when they would have to wait until tomorrow: the ride stays in the bag. */
function invite(g: Engine, speciesId: string, ring: Ring): void {
  if (metEnoughAtHome(g)) fail('strollCap', 'The rest are waiting outside');
  if (!g.personal({ speciesId, kind: 'called', ring, stay: 'waiting', atHome: true })) {
    fail('notReady', 'First say hello to somebody who is waiting');
  }
}

/**
 * Brings the visitor that the player chose. Nothing here is left to luck: rides can be bought. A visitor is a better
 * one and not one more, because it counts like everybody who is met without walking.
 */
function ride(g: Engine, e: EffectOf<'ride'>, wish: string | undefined): void {
  const { s } = g;
  needOuting(g);
  // the list that hung there, also when the clock was ahead. How many rides there are in a day has nothing to do with it
  const seenDay = g.seen.now > g.now && g.isNearDay ? dayKey(g.seen) : s.day.dayKey;
  const guests = rideGuests(g.c, { ...s, day: { ...s.day, dayKey: seenDay } }, g.seen, e.ring);
  const guest = wish ?? guests[0];
  if (!guest || !guests.includes(guest)) return fail('notReady', 'This visitor is not on today’s list');
  invite(g, guest, e.ring);
  s.day.uses[`guest:${guest}`] = 1;
  // the free ride of the week goes first, so that a bought one is never lost
  delete s.flags[FREE_RIDE_FLAG];
}

/** Festival friends that are still missing come first. A lantern is only ever earned. */
function memory(g: Engine): void {
  needOuting(g);
  const { disabledSpecies } = g.c.live;
  const friends = g.c.species.filter(
    (x) => x.eventId && x.rarity !== 'legendary' && x.stage === 1 && !disabledSpecies.includes(x.id),
  );
  const missing = friends.filter((x) => !g.s.album[x.id]?.purified);
  const pool = missing.length ? missing : friends;
  if (!pool.length) fail('notReady', 'No festival memories yet');
  const { id } = g.rng('memory').choose(pool, (x) => x.id);
  invite(g, id, 1);
}

/** Opens the walking goals of the current stage. */
function lanternKey(g: Engine): void {
  const { s, c } = g;
  const realm = c.realmById.get(s.realm);
  const def = currentStage(s, c);
  need(realm, 'notFound', 'Unknown globe');
  need(def, 'notReady', 'Every gate of this globe is open');
  const progress = s.realms[realm.id]!;
  const p = stageProgress(progress, def);
  let opened = false;
  def.goals.forEach((o, i) => {
    if (o.kind !== 'walk' || (p.goals[i] ?? 0) >= targetOf(o)) return;
    p.goals[i] = targetOf(o);
    opened = true;
  });
  if (!opened) fail('notReady', 'This gate is already open');
  g.events.push({ type: 'stage.progress', stage: def.id });
  g.settleStage(realm, progress.stage);
}
