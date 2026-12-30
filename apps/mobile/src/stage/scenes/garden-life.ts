/**
 * What goes on in the garden: who has which idea, and when. Friends stroll, visit each other, chat, wave and nap. Pure: the set carries
 * the ideas out, and a test plays a quarter of an hour of it.
 */
import type { Pose2 } from '../actors/pilot.ts';
import { clamp, mix } from '../math.ts';
import type { Garden, Point } from './garden-places.ts';
import { away } from './garden-places.ts';
import type { Leg } from './garden-ways.ts';
import { wayTo } from './garden-ways.ts';

export interface Dweller {
  uid: string;
  /** Sleeps at this time of the day. */
  sleepy: boolean;
  /** Metres per second. */
  pace: number;
  /** From its middle to its elbow. */
  wide: number;
}
export type Idea = { uid: string } & (
  | { do: 'walk'; to: Pose2 }
  | { do: 'look'; at: Point | 'us' }
  | { do: 'play'; clip: 'happy' | 'wave' | 'talk' }
  | { do: 'hop' | 'hearts' | 'trick' | 'doze' | 'wake' }
);
type Deed = Idea extends infer I ? (I extends { uid: string } ? Omit<I, 'uid'> : never) : never;

interface Somebody extends Dweller {
  /** Number of its spot: nobody else goes there. */
  spot: number;
  /** Where it stands, or where it is going. */
  at: Point;
  /** Has something to do until then. */
  busy: number;
  walks: number;
  /** The way that it takes until then. */
  legs: readonly Leg[];
  asleep: boolean;
}

export const MOST_WALKERS = 3;
const PAUSE = [1.2, 3] as const;
const NAP_S = 20;
const NEIGHBOUR = 1.35;
/** So much room stays free around somebody that we look at: nobody walks into the picture. */
const PICTURE = 1.45;
/** And so much to both sides of the line from its face to our eyes. */
const SIGHT = 0.35;
const FAR = 2.7;
/** Turning and setting off takes a moment. */
const SET_OFF_S = 1.2;
const BEND_S = 0.5;
/** Closer than this to the middle of a pot: it stands on the earth in there. */
const IN_THE_POT = 0.2;
const RIPPLE_EVERY_S = 45;
const GREET_EVERY_S = 25;
const WATCHED_EVERY_S = 5;

/** `eyes` = the place on the ground from where we look. */
export function createLife(dice: () => number, garden: () => Garden, eyes: () => Point | null = () => null) {
  let all: Somebody[] = [];
  let buddy: string | null = null;
  let watched: string | null = null;
  /** Whoever we look at follows us with its eyes, until it has something else to look at for a moment. */
  let looksAtUs = false;
  let calm = false;
  let time = 0;
  let next = 1.4;
  let ripple = 14;
  let greeting = 9;
  let sign = 0;
  let plans: Array<{ at: number; idea: Idea }> = [];

  const one = <T>(list: readonly T[]): T | undefined => list[Math.floor(dice() * list.length)];
  const plan = (wait: number, uid: string, deed: Deed): void => {
    plans.push({ at: time + wait, idea: { uid, ...deed } as Idea });
  };
  const idle = (who: Somebody): boolean => who.uid !== watched && who.busy <= time;
  const awake = (who: Somebody): boolean => !who.asleep && idle(who);
  const rest = (who: Somebody, seconds: number): void => {
    who.busy = time + seconds;
  };
  const walkers = (): Somebody[] => all.filter(({ walks }) => walks > time);
  const mayWalk = (): boolean => walkers().length < MOST_WALKERS;
  const star = (): Somebody | undefined => all.find(({ uid }) => uid === watched);
  const nearby = (who: Somebody, far: number): Somebody[] =>
    all.filter((other) => other !== who && awake(other) && away(other.at, who.at) < far);

  /** Seconds until it is there, or null when somebody is in the way. */
  function walk(who: Somebody, to: Pose2): number | null {
    const { wide } = who;
    const others = all.filter((other) => other !== who).map((other) => ({ ...other.at, wide: other.wide }));
    const legs = walkers().flatMap((other) => (other === who ? [] : other.legs));
    const [looked, us] = [star(), eyes()];
    if (looked && us && looked !== who) legs.push({ from: looked.at, to: us, wide: SIGHT });
    const way = wayTo({ ...who.at, wide }, to, garden(), others, legs);
    if (!way) return null;
    let long = 0;
    let from = who.at;
    who.legs = way.map((stop, i): Leg => ({ from: i ? way[i - 1]! : who.at, to: stop, wide }));
    if (garden().pots.some((pot) => away(pot, from) < IN_THE_POT)) plan(0.2, who.uid, { do: 'hop' });
    for (const [i, stop] of way.entries()) {
      const last = i === way.length - 1;
      // at the bend it already looks to where it goes on
      const yaw = last ? to.yaw : (Math.atan2(to.x - stop.x, to.z - stop.z) * 180) / Math.PI;
      plan(long, who.uid, { do: 'walk', to: { ...stop, yaw } });
      long += away(from, stop) / who.pace + (last ? SET_OFF_S : BEND_S);
      from = stop;
    }
    who.at = { x: to.x, z: to.z };
    who.walks = time + long;
    rest(who, long + 0.8);
    return long;
  }
  function chat(a: Somebody, b: Somebody, wait = 0): void {
    plan(wait, a.uid, { do: 'look', at: b.at });
    plan(wait + 0.2, b.uid, { do: 'look', at: a.at });
    plan(wait + 0.7, a.uid, { do: 'play', clip: 'talk' });
    plan(wait + 2.9, b.uid, { do: 'play', clip: 'talk' });
    plan(wait + 5, a.uid, { do: 'play', clip: 'happy' });
    if (dice() < 0.5) plan(wait + 5.3, b.uid, { do: 'hearts' });
    for (const who of [a, b]) who.busy = Math.max(who.busy, time + wait + 7);
  }
  function doze(who: Somebody): void {
    who.asleep = true;
    plan(0, who.uid, { do: 'doze' });
  }
  function wake(who: Somebody): void {
    who.asleep = false;
    plan(0, who.uid, { do: 'wake' });
  }

  const freeSpots = (): Array<Pose2 & { i: number }> => {
    const taken = new Set(all.map(({ spot }) => spot));
    return garden()
      .spots.map((spot, i) => ({ ...spot, i }))
      .filter(({ i }) => !taken.has(i));
  };
  /** A walk to a free place, and a chat with whoever stands beside it. */
  function stroll(who: Somebody): boolean {
    const room = (at: Point): number =>
      Math.min(...all.filter((other) => other !== who).map((other) => away(at, other.at)));
    const looked = star();
    const places = freeSpots().filter((spot) => {
      const far = away(spot, who.at);
      return far > 0.5 && far < FAR && !(looked && away(spot, looked.at) < PICTURE);
    });
    // most of the time to where there is room, so that nobody ever stands in a crowd
    const [to] = [one(places), one(places)].filter((spot) => spot !== undefined).sort((a, b) => room(b) - room(a));
    const long = to && walk(who, to);
    if (!to || !long) return false;
    who.spot = to.i;
    const friend = one(nearby(who, NEIGHBOUR));
    if (friend) chat(who, friend, long);
    else if (dice() < 0.5) plan(long + 0.5, who.uid, { do: 'play', clip: 'happy' });
    return true;
  }
  /** Whoever is not where it lives goes there, or to another free place when the way is closed. */
  function goHome(who: Somebody): boolean {
    for (const i of [who.spot, ...freeSpots().map((spot) => spot.i)]) {
      if (!walk(who, garden().spots[i]!)) continue;
      who.spot = i;
      return true;
    }
    return false;
  }
  const strays = (): Somebody[] => all.filter((who) => away(who.at, garden().spots[who.spot]!) > 0.05);

  /** The buddy comes close, says hello and goes home again. */
  function greet(): boolean {
    const who = all.find(({ uid }) => uid === buddy);
    const there = who && awake(who) && mayWalk() ? walk(who, garden().greeting) : null;
    if (!who || !there) return false;
    plan(there + 0.1, who.uid, { do: 'play', clip: 'wave' });
    plan(there + 2.2, who.uid, { do: 'hop' });
    rest(who, there + 7);
    return true;
  }
  /** A hop goes round, from one side of the meadow to the other. */
  function hopRound(): boolean {
    const list = all.filter(awake).sort((a, b) => a.at.x - b.at.x);
    if (list.length < 4) return false;
    for (const [i, who] of list.entries()) {
      plan(0.3 + i * 0.13, who.uid, { do: 'hop' });
      rest(who, 1.5 + i * 0.13);
    }
    return true;
  }

  /** Small things that need nobody else. `seconds` = how long they take. */
  const ALONE = [
    {
      often: 3, // somebody has seen us
      seconds: 3,
      does: ({ uid }: Somebody) => {
        plan(0, uid, { do: 'look', at: 'us' });
        plan(0.45, uid, { do: 'play', clip: 'wave' });
      },
    },
    { often: 2, seconds: 2.5, does: ({ uid }: Somebody) => plan(0, uid, { do: 'play', clip: 'happy' }) },
    {
      often: 2,
      seconds: 2,
      does: ({ uid }: Somebody) => {
        for (const wait of [0, 0.42, 0.84]) plan(wait, uid, { do: 'hop' });
      },
    },
    {
      often: 1,
      seconds: 4,
      does: ({ uid }: Somebody) => {
        plan(0, uid, { do: 'look', at: 'us' });
        plan(0.5, uid, { do: 'trick' });
      },
    },
  ].flatMap((deed) => Array.from({ length: deed.often }, () => deed));
  function alone(who: Somebody): void {
    const deed = one(ALONE)!;
    deed.does(who);
    rest(who, deed.seconds);
  }

  function think(): void {
    const stray = one(strays().filter(awake));
    if (stray && mayWalk() && goHome(stray)) return;
    const tired = all.find((who) => who.sleepy && !who.asleep && idle(who));
    if (tired) return doze(tired);
    const rested = all.find((who) => !who.sleepy && who.asleep && idle(who));
    if (rested) return wake(rested);
    const who = one(all.filter(awake));
    if (!who) return;
    if (calm) {
      const friend = one(all.filter((other) => other !== who && away(other.at, who.at) < FAR));
      plan(0, who.uid, { do: 'look', at: friend && dice() < 0.6 ? friend.at : 'us' });
      return rest(who, 4);
    }
    if (time >= greeting && !watched && greet()) {
      greeting = time + GREET_EVERY_S * mix(0.8, 1.6, dice());
      return;
    }
    if (time >= ripple && hopRound()) {
      ripple = time + RIPPLE_EVERY_S * mix(0.8, 1.6, dice());
      return;
    }
    const mood = dice();
    if (mood < 0.4 && mayWalk() && stroll(who)) return;
    const friend = mood < 0.6 ? one(nearby(who, NEIGHBOUR)) : undefined;
    if (friend) return chat(who, friend);
    if (mood > 0.94 && all.filter((other) => other.asleep && !other.sleepy).length < Math.max(1, all.length / 6)) {
      doze(who);
      return rest(who, NAP_S);
    }
    alone(who);
  }
  /** The one that we look at stays with us, and shows now and then that it is glad. */
  function shine(who: Somebody): void {
    const friend = one(all.filter((other) => other !== who && away(other.at, who.at) < FAR));
    if (friend && dice() < (calm ? 1 : 0.35)) {
      plan(0, who.uid, { do: 'look', at: friend.at });
      plan(1.8, who.uid, { do: 'look', at: 'us' });
    } else if (!calm) alone(who);
  }

  return {
    /** Who lives here now, and which spots are theirs. Whoever was here before goes on with what it does. */
    people(dwellers: readonly Dweller[], spots: ReadonlyMap<string, number>, first: string | null): void {
      const old = new Map(all.map((who) => [who.uid, who]));
      buddy = first;
      all = dwellers.map((dweller): Somebody => {
        const spot = spots.get(dweller.uid) ?? 0;
        const known = old.get(dweller.uid);
        if (known) return Object.assign(known, dweller, { spot });
        const { x, z } = garden().spots[spot]!;
        return { ...dweller, spot, at: { x, z }, busy: time, walks: 0, legs: [], asleep: dweller.sleepy };
      });
      const here = new Set(all.map(({ uid }) => uid));
      plans = plans.filter(({ idea }) => here.has(idea.uid));
    },
    /** Somebody who has only just arrived, and stops at `at` for a while: leave it alone for a moment. */
    arrives(uid: string, seconds: number, at?: Point): void {
      const who = all.find((other) => other.uid === uid);
      if (!who) return;
      if (at) who.at = { x: at.x, z: at.z };
      who.asleep = false;
      who.walks = at ? 0 : time + seconds;
      rest(who, seconds);
    },
    /** Something needs this place: whoever stands there goes home at once. */
    clear(place: Point): void {
      for (const who of all.filter(({ at }) => away(at, place) < 0.3)) {
        plans = plans.filter(({ idea }) => idea.uid !== who.uid);
        goHome(who);
      }
    },
    /** Somebody is being looked at: it stays where it is, wakes up and looks back. null = nobody. */
    watch(uid: string | null): void {
      if (uid === watched) return;
      watched = uid;
      const who = all.find((other) => other.uid === uid);
      if (!who) return;
      const there = Math.max(0, who.walks - time);
      plans = plans.filter(({ idea, at }) => idea.uid !== uid || (idea.do === 'walk' && at <= who.walks));
      if (who.asleep) wake(who);
      looksAtUs = true;
      plan(there + 0.6, who.uid, { do: 'play', clip: 'wave' });
      sign = time + there + WATCHED_EVERY_S;
    },
    quiet(value: boolean): void {
      calm = value;
    },
    step(dt: number): Idea[] {
      time += dt;
      next -= dt;
      if (next <= 0) {
        // the more there are, the more happens
        next = mix(...PAUSE, dice()) * clamp(8 / Math.max(1, all.length), 0.45, 1.2);
        think();
      }
      const looked = star();
      if (looked && time >= sign) {
        sign = time + WATCHED_EVERY_S * mix(0.8, 1.5, dice());
        shine(looked);
      }
      const due = plans.filter(({ at }) => at <= time);
      if (due.length > 0) plans = plans.filter(({ at }) => at > time);
      const ideas = due.sort((a, b) => a.at - b.at).map(({ idea }) => idea);
      for (const idea of ideas) if (idea.uid === watched && idea.do === 'look') looksAtUs = idea.at === 'us';
      if (looked && looksAtUs) ideas.push({ uid: looked.uid, do: 'look', at: 'us' });
      return ideas;
    },
    get asleep(): string[] {
      return all.filter((who) => who.asleep).map(({ uid }) => uid);
    },
    get spots(): Map<string, number> {
      return new Map(all.map(({ uid, spot }) => [uid, spot]));
    },
    where: (uid: string): Point | undefined => all.find((who) => who.uid === uid)?.at,
  };
}
export type Life = ReturnType<typeof createLife>;
