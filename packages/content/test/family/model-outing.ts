/** What a family does outside, or on the sofa when it rains: walk, look around, help, visit wells. */
import type { Command, Ring, Rng, WalkMode } from '@game/core';
import { BALANCE, effectOn, rideGuests, spawnWindow, targetOf, wellAt, wildAt } from '@game/core';
import type { ModelPlayer } from './model-player.ts';

type From = Extract<Command, { type: 'purify.start' }>['from'];
interface Somebody {
  from: From;
  speciesId: string;
  ring: Ring;
}

export interface Trip {
  meters: number;
  sofa: boolean;
  /** Children who walk together see the same places. */
  route: Rng;
}

/** Seconds that things take. Together an encounter lasts 60-90 seconds, see GAME_DESIGN section 2. */
const SECONDS = { greet: 14, feel: 8, round: 24, ribbon: 10, talk: 12, well: 12 };
const ENCOUNTER = SECONDS.greet + SECONDS.feel + SECONDS.round + SECONDS.ribbon + SECONDS.talk;
const SPEED = { little: 0.75, kid: 1.15, tween: 1.25, adult: 1.3 };
/** Streets are not straight: so much of a way leads away from home. */
const STRAIGHT = 0.85;
const STEP_M = 100;
/** "Only a little farther and the gate opens": then a family goes on walking. */
const LITTLE_FARTHER_M = 350;
/** A shorter way to the next gate is simply walked. */
const WORTH_A_KEY_M = 500;
/** Somebody new behind the next corner is worth a change of the route. */
const DETOUR_M = 90;
const { reach, spawn, well, limits } = BALANCE;

const ringAt = (share: number): Ring => (share < reach.ringEdges[0] ? 0 : share < reach.ringEdges[1] ? 1 : 2);

/** A map cell in this ring. Cells are numbered from the centre outwards, so each number keeps its ring. */
function cellIn(ring: Ring, radiusM: number, spacingM: number, route: Rng): number {
  const edges = [0, ...reach.ringEdges, 1];
  const cells = (Math.PI * radiusM ** 2) / spacingM ** 2;
  return Math.floor(cells * route.range(edges[ring]! ** 2, edges[ring + 1]! ** 2));
}

/** How many cells lie along this piece of the way, up to `widthM` on both sides. */
const passed = (meters: number, spacingM: number, route: Rng, widthM: number = reach.interactM): number =>
  Math.floor((meters * 2 * widthM) / spacingM ** 2 + route.next());

/** Metres that the walking goal of the open stage still asks for. */
function gateM(p: ModelPlayer): number {
  const stage = p.stage();
  const i = stage?.def.goals.findIndex((o) => o.kind === 'walk') ?? -1;
  return stage && i >= 0 ? targetOf(stage.def.goals[i]!) - (stage.progress.goals[i] ?? 0) : 0;
}

export interface OnTheWay {
  /** Before the first step: hang up a helper from the bag. */
  unpack(p: ModelPlayer): void;
  /** A new stage has opened: sit down on a bench and do what can be done anywhere. */
  rest(p: ModelPlayer): void;
}

export function goOut(p: ModelPlayer, trip: Trip, { unpack, rest }: OnTheWay): void {
  p.outside = trip.sofa ? 'sofa' : 'walk';
  if (!p.run({ type: 'outing.start', together: true })) return;
  unpack(p);
  const joystick = trip.sofa || !!p.habit.gentle;
  const mode: WalkMode = joystick ? 'stroll' : 'steps';
  const speed = joystick ? BALANCE.movement.strollSpeedMs : SPEED[p.habit.ageBand];
  const { radiusM } = p.state.safety;
  const daylight = (): number => {
    const o = p.state.outing;
    return !o || o.sunset ? 0 : (o.daylightMs - o.activeMs) / 1000;
  };
  const plannedRest = daylight() - trip.meters / speed;
  let around: Somebody[] = [];
  let walked = 0;
  let round = trip.meters;

  const worthAStop = (): Somebody | null => {
    const goals = p.goals();
    const here = [
      ...p.state.personal.map(
        (x): Somebody => ({ from: { kind: 'personal', id: x.id }, speciesId: x.speciesId, ring: x.ring }),
      ),
      ...around,
    ]
      .map((x) => ({
        ...x,
        wish: p.interest(x.speciesId, x.ring, goals),
        cost: BALANCE.light.cost[p.species(x.speciesId).rarity],
      }))
      .filter((x) => x.cost <= p.state.light.current)
      .sort((a, b) => b.wish - a.wish);
    const best = here[0];
    const spare = daylight() - (round - walked) / speed - ENCOUNTER;
    if (!best || spare < 0) return null;
    // new faces are always worth a stop, the others when there is time to spare
    return best.wish >= 2 || spare >= plannedRest * (1 - walked / round) * 0.9 ? best : null;
  };

  shortcuts(p, trip.sofa);
  let onThePath = '';
  for (;;) {
    if (onThePath !== p.nextStep()) {
      rest(p);
      onThePath = p.nextStep();
    }
    for (let next = worthAStop(); next; next = worthAStop()) {
      const { from } = next;
      if (trip.sofa && !p.habit.gentle && p.state.day.strollPurified >= limits.strollPurifyPerDay) break;
      if (from.kind === 'wild') around = around.filter((x) => x.from !== from);
      if (!help(p, from, mode)) break;
    }
    const gate = gateM(p);
    if (walked >= round && round === trip.meters && gate > 0 && gate <= LITTLE_FARTHER_M) round += gate;
    if (walked >= round || daylight() <= 0) break;
    const meters = Math.min(STEP_M, round - walked);
    const ring = ringAt((Math.max(0, Math.min(walked, trip.meters - walked)) * STRAIGHT) / radiusM);
    const seconds = meters / speed;
    p.spend(seconds);
    if (!p.run({ type: 'walk', meters, ms: seconds * 1000, mode, ring })) break;
    walked += meters;

    const window = spawnWindow(p.now);
    around = around.filter((x) => x.from.kind === 'wild' && x.from.window === window);
    const near = passed(meters, spawn.spacingM, trip.route);
    for (let i = near + passed(meters, spawn.spacingM, trip.route, DETOUR_M - reach.interactM); i > 0; i--) {
      const slot = cellIn(ring, radiusM, spawn.spacingM, trip.route);
      const who = p.state.claims[`s:${slot}:${window}`] ? null : wildAt(p.content, p.state, p.tz, slot, window, ring);
      if (!who || (i > near && p.met(who.speciesId))) continue;
      if (around.some((x) => x.from.kind === 'wild' && x.from.slot === slot)) continue;
      around.push({ from: { kind: 'wild', slot, window, ring }, speciesId: who.speciesId, ring });
    }
    wells(p, meters, ring, radiusM, trip.route);
  }
  p.report();
}

function wells(p: ModelPlayer, meters: number, ring: Ring, radiusM: number, route: Rng): void {
  if (p.state.outing?.sunset) return;
  if (p.state.walkWell && p.run({ type: 'well.open', at: { kind: 'walkby' } })) p.spend(SECONDS.well);
  for (let i = passed(meters, well.spacingM, route); i > 0; i--) {
    const slot = cellIn(ring, radiusM, well.spacingM, route);
    if (!wellAt(slot) || p.state.claims[`w:${slot}`]) continue;
    if (p.run({ type: 'well.open', at: { kind: 'map', slot } })) p.spend(SECONDS.well);
  }
}

/** What is free waits for a rainy day: Lantern Keys, which nobody can buy, and the Cloud Ride of the week. Bought rides are used whenever they are allowed. */
function shortcuts(p: ModelPlayer, sofa: boolean): void {
  const inBag = (type: 'ride' | 'gate'): string | undefined =>
    p.content.items.find((i) => i.effect.type === type && p.state.bag[i.id])?.id;
  const allowed = (): boolean => (p.state.day.uses.shortcut ?? 0) < limits.shortcutsPerDay;
  const key = sofa && inBag('gate');
  if (key && allowed() && gateM(p) > WORTH_A_KEY_M) p.run({ type: 'item.use', item: key });
  if (!sofa && !p.habit.orders) return;
  for (let ride = inBag('ride'); ride && allowed(); ride = inBag('ride')) {
    const guests = rideGuests(p.content, p.state, p, 2);
    const guest = guests.find((id) => !p.met(id)) ?? guests[0];
    if (!guest || !p.run({ type: 'item.use', item: ride, guest })) return;
    const spawned = p.state.personal.at(-1)!;
    // a visitor in the living room is greeted standing still, not with the joystick
    help(p, { kind: 'personal', id: spawned.id }, 'steps');
  }
}

/** Whoever waits because of a stage, like a freed guardian, is greeted before anybody goes to bed. */
export function greetWaiting(p: ModelPlayer): void {
  const waiting = p.state.personal.find((x) => x.kind === 'stage');
  p.outside = 'visit';
  if (!waiting || !p.run({ type: 'outing.start', together: true })) return;
  help(p, { kind: 'personal', id: waiting.id }, 'steps');
  p.report();
  p.run({ type: 'outing.end' });
}

function help(p: ModelPlayer, from: From, mode: WalkMode): boolean {
  if (!p.run({ type: 'purify.start', from, mode })) return false;
  const e = p.state.encounter!;
  const s = p.species(e.speciesId);
  const { insight } = p.habit;
  p.spend(SECONDS.greet + SECONDS.feel);
  p.run({ type: 'purify.feeling', guess: p.chance(insight) ? s.mood : p.dice.pick(e.feelings) });
  while (p.state.encounter?.phase === 'soothe') {
    const { charms } = p.state.encounter;
    const soft = charms.find((c) => effectOn(c, s) === 'soft')!;
    const treat = s.rarity !== 'common' && p.state.bag[s.treat] ? s.treat : undefined;
    p.run({
      type: 'purify.round',
      charm: p.chance(insight) ? soft : p.dice.pick(charms),
      score: p.score(),
      ...(treat ? { treat } : {}),
    });
    p.spend(SECONDS.round);
  }
  if (!p.state.encounter) return true;
  p.spend(SECONDS.ribbon);
  p.run({ type: 'purify.seal', quality: p.score(), ...(p.chance(0.3) ? { duet: true } : {}) });
  if (!p.state.album[s.id]?.talked && p.chance(0.8)) {
    p.run({ type: 'talk', speciesId: s.id });
    p.spend(SECONDS.talk);
  }
  return true;
}
