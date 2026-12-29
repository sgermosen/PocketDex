/**
 * What goes on in the garden: who has which idea, and when. Friends stroll, visit each other, chat, wave and nap. Pure: the set carries
 * the ideas out, and a test plays a quarter of an hour of it.
 */
import type { Pose2 } from '../actors/pilot.ts';
import { mix } from '../math.ts';
import type { Point } from './garden-places.ts';
import { gapOf, greetingPlace, SPOTS } from './garden-places.ts';

export interface Dweller {
  uid: string;
  /** Sleeps at this time of the day. */
  sleepy: boolean;
  /** Metres per second. */
  pace: number;
}
export type Idea = { uid: string } & (
  | { do: 'walk'; to: Pose2 }
  | { do: 'look'; at: Point | 'us' }
  | { do: 'play'; clip: 'happy' | 'wave' | 'talk' }
  | { do: 'hop' | 'hearts' | 'trick' | 'doze' | 'wake' }
);
type Deed = Idea extends infer I ? (I extends { uid: string } ? Omit<I, 'uid'> : never) : never;

interface Somebody extends Dweller {
  /** Number of its spot in SPOTS: nobody else goes there. */
  spot: number;
  /** Where it stands, or where it is going. */
  at: Point;
  /** Has something to do until then. */
  busy: number;
  walks: number;
  asleep: boolean;
}

export const MOST_WALKERS = 3;
const PAUSE = [1.2, 3] as const;
const NAP_S = 20;
/** Shoulder to shoulder, but not through each other. */
const ELBOW = 0.46;
const NEIGHBOUR = 1.35;
const FAR = 2.7;
/** Turning and setting off takes a moment. */
const SET_OFF_S = 1.2;
const RIPPLE_EVERY_S = 45;
const GREET_EVERY_S = 25;

const away = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

export function createLife(dice: () => number, pots: () => number) {
  let all: Somebody[] = [];
  let buddy: string | null = null;
  let watched: string | null = null;
  let calm = false;
  let time = 0;
  let next = 1.4;
  let ripple = 14;
  let greeting = 9;
  let plans: Array<{ at: number; idea: Idea }> = [];
  let out: Idea[] = [];

  const one = <T>(list: readonly T[]): T | undefined => list[Math.floor(dice() * list.length)];
  const plan = (wait: number, uid: string, deed: Deed): void => {
    plans.push({ at: time + wait, idea: { uid, ...deed } as Idea });
  };
  const idle = (who: Somebody): boolean => who.uid !== watched && who.busy <= time;
  const awake = (who: Somebody): boolean => !who.asleep && idle(who);
  const rest = (who: Somebody, seconds: number): void => {
    who.busy = time + seconds;
  };
  const walkers = (): number => all.filter(({ walks }) => walks > time).length;
  const free = (from: Point, to: Point, who: Somebody): boolean =>
    all.every((other) => other === who || gapOf(from, to, other.at) >= Math.min(ELBOW, away(from, other.at) - 0.02));

  /** Seconds until it is there. */
  function walk(who: Somebody, to: Pose2): number {
    const long = away(who.at, to) / who.pace + SET_OFF_S;
    plan(0, who.uid, { do: 'walk', to });
    who.at = to;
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

  /** Every idea answers whether it was possible. */
  const IDEAS: Array<[weight: number, idea: (who: Somebody) => boolean]> = [
    [
      6, // a walk to a free place, and a chat with whoever stands beside it
      (who) => {
        if (walkers() >= MOST_WALKERS) return false;
        const taken = new Set(all.map(({ spot }) => spot));
        const places = SPOTS.map((spot, i) => ({ ...spot, i })).filter(
          (spot) =>
            !taken.has(spot.i) && away(spot, who.at) < FAR && away(spot, who.at) > 0.5 && free(who.at, spot, who),
        );
        const to = one(places);
        if (!to) return false;
        who.spot = to.i;
        const long = walk(who, SPOTS[to.i]!);
        const friend = one(all.filter((other) => other !== who && awake(other) && away(other.at, to) < NEIGHBOUR));
        if (friend) chat(who, friend, long);
        else if (dice() < 0.5) plan(long + 0.5, who.uid, { do: 'play', clip: 'happy' });
        return true;
      },
    ],
    [
      3,
      (who) => {
        const friend = one(all.filter((other) => other !== who && awake(other) && away(other.at, who.at) < NEIGHBOUR));
        if (friend) chat(who, friend);
        return friend !== undefined;
      },
    ],
    [
      3, // somebody has seen us
      (who) => {
        plan(0, who.uid, { do: 'look', at: 'us' });
        plan(0.45, who.uid, { do: 'play', clip: 'wave' });
        rest(who, 3);
        return true;
      },
    ],
    [
      2,
      (who) => {
        plan(0, who.uid, { do: 'play', clip: 'happy' });
        rest(who, 2.5);
        return true;
      },
    ],
    [
      2,
      (who) => {
        for (const wait of [0, 0.42, 0.84]) plan(wait, who.uid, { do: 'hop' });
        rest(who, 2);
        return true;
      },
    ],
    [
      1,
      (who) => {
        plan(0, who.uid, { do: 'look', at: 'us' });
        plan(0.5, who.uid, { do: 'trick' });
        rest(who, 4);
        return true;
      },
    ],
    [
      1,
      (who) => {
        if (all.filter((other) => other.asleep && !other.sleepy).length >= Math.max(1, all.length / 6)) return false;
        doze(who);
        rest(who, NAP_S);
        return true;
      },
    ],
  ];
  const WEIGHT = IDEAS.reduce((sum, [weight]) => sum + weight, 0);

  function doze(who: Somebody): void {
    who.asleep = true;
    plan(0, who.uid, { do: 'doze' });
  }
  function wake(who: Somebody): void {
    who.asleep = false;
    plan(0, who.uid, { do: 'wake' });
  }
  /** The buddy comes close, says hello and goes home again. */
  function greet(): boolean {
    const who = all.find(({ uid }) => uid === buddy);
    const place = greetingPlace(pots());
    if (!who || !awake(who) || walkers() >= MOST_WALKERS || !free(who.at, place, who)) return false;
    const there = walk(who, place);
    plan(there + 0.1, who.uid, { do: 'play', clip: 'wave' });
    plan(there + 2.2, who.uid, { do: 'hop' });
    rest(who, there + 7);
    return true;
  }
  /** Back from the greeting to its own spot. */
  function home(): boolean {
    const who = all.find((other) => awake(other) && away(other.at, SPOTS[other.spot]!) > 0.05);
    if (!who || walkers() >= MOST_WALKERS) return false;
    walk(who, SPOTS[who.spot]!);
    return true;
  }
  /** A hop goes round, from one side of the meadow to the other. */
  function hopRound(): boolean {
    const list = all.filter(awake).sort((a, b) => a.at.x - b.at.x);
    if (list.length < 4) return false;
    list.forEach((who, i) => {
      plan(0.3 + i * 0.13, who.uid, { do: 'hop' });
      rest(who, 1.5 + i * 0.13);
    });
    return true;
  }

  function think(): void {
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
    if (home()) return;
    if (time >= greeting && greet()) {
      greeting = time + GREET_EVERY_S * mix(0.8, 1.6, dice());
      return;
    }
    if (time >= ripple && hopRound()) {
      ripple = time + RIPPLE_EVERY_S * mix(0.8, 1.6, dice());
      return;
    }
    let ticket = dice() * WEIGHT;
    for (const [weight, idea] of IDEAS) {
      ticket -= weight;
      if (ticket < 0 && idea(who)) return;
    }
  }

  return {
    /** Who lives here now. Whoever was here before goes on with what it does. */
    people(dwellers: readonly Dweller[], spots: ReadonlyMap<string, number>, first: string | null): void {
      const old = new Map(all.map((who) => [who.uid, who]));
      buddy = first;
      all = dwellers.map((dweller): Somebody => {
        const known = old.get(dweller.uid);
        if (known) return Object.assign(known, dweller);
        const spot = spots.get(dweller.uid) ?? 0;
        return { ...dweller, spot, at: SPOTS[spot]!, busy: time, walks: 0, asleep: dweller.sleepy };
      });
      const here = new Set(all.map(({ uid }) => uid));
      plans = plans.filter(({ idea }) => here.has(idea.uid));
    },
    /** Somebody who has only just arrived, and stops at `at` for a while: leave it alone for a moment. */
    arrives(uid: string, seconds: number, at?: Point): void {
      const who = all.find((other) => other.uid === uid);
      if (!who) return;
      if (at) who.at = at;
      who.asleep = false;
      who.walks = time + seconds;
      rest(who, seconds);
    },
    /** Somebody is being looked at: it stays where it is, wakes up and looks back. null = nobody. */
    watch(uid: string | null): void {
      if (uid === watched) return;
      watched = uid;
      const who = all.find((other) => other.uid === uid);
      if (!who) return;
      plans = plans.filter(({ idea }) => idea.uid !== uid);
      if (who.asleep) wake(who);
      const there = Math.max(0, who.walks - time);
      plan(there + 0.05, who.uid, { do: 'look', at: 'us' });
      plan(there + 0.6, who.uid, { do: 'play', clip: 'wave' });
    },
    quiet(value: boolean): void {
      calm = value;
    },
    step(dt: number): Idea[] {
      time += dt;
      next -= dt;
      if (next <= 0) {
        // the more there are, the more happens
        next = mix(...PAUSE, dice()) * Math.min(1.2, Math.max(0.45, 8 / Math.max(1, all.length)));
        think();
      }
      out = plans
        .filter(({ at }) => at <= time)
        .sort((a, b) => a.at - b.at)
        .map(({ idea }) => idea);
      if (out.length > 0) plans = plans.filter(({ at }) => at > time);
      return out;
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
