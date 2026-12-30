/**
 * What the friends in the garden do all day: stroll, sit in the sun, sleep, look at something, play with somebody. Each one gets
 * a wish when its last one is done. Pure: positions go in, wishes come out, so a whole afternoon can be tested in a second.
 */
import type { Pose2 } from '../actors/pilot.ts';
import { mix, seeded } from '../math.ts';

/** Something that stands on the meadow: nobody walks through it. */
export interface Thing2 {
  x: number;
  z: number;
  /** Metres that belong to it. */
  room: number;
  /** Worth a visit: friends stand in front of it and look. */
  nice?: boolean;
}
export type Mood2 = 'idle' | 'sleep';
export interface Wish {
  go?: Pose2;
  /** What it does when it has arrived, until the next wish. */
  clip: Mood2;
  /** Something quick, right now. */
  act?: 'happy' | 'wave' | 'trick' | 'hop';
}
export interface Meadow {
  /** Half widths. Friends stay inside. */
  wide: number;
  deep: number;
  things: readonly Thing2[];
  /** Part of the friends that like a nap: 0.12 at noon, 0.6 at night. */
  sleepy: number;
  /** So many may walk; the others stay where they are and still have ideas. */
  walkers: number;
}
interface Friend {
  key: string;
  at: Pose2;
  goal: Pose2;
  doing: 'stand' | 'walk' | 'sleep' | 'play' | 'held';
  until: number;
  mate: string | null;
  acts: number;
  walks: boolean;
}

/** Room for one friend. */
const APART = 0.95;
const NEXT_TO = 0.92;
const TRIES = 14;

const turnTo = (from: { x: number; z: number }, to: { x: number; z: number }): number => (Math.atan2(to.x - from.x, to.z - from.z) * 180) / Math.PI;
/** Distance of a point from the way between two others. */
function besideWay(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const long = dx * dx + dz * dz;
  const t = long === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / long));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}

export function createLife(keys: readonly string[], meadow: Meadow, seed: string) {
  const dice = seeded(seed);
  const friends = new Map<string, Friend>();
  const inside = (x: number, z: number): boolean => (x / meadow.wide) ** 2 + (z / meadow.deep) ** 2 < 1;

  const free = (x: number, z: number, me: string | null, apart = APART): boolean => {
    if (!inside(x, z)) return false;
    if (meadow.things.some((thing) => Math.hypot(thing.x - x, thing.z - z) < thing.room + 0.3)) return false;
    for (const other of friends.values()) if (other.key !== me && Math.hypot(other.goal.x - x, other.goal.z - z) < apart) return false;
    return true;
  };
  const clearWay = (me: Friend, to: { x: number; z: number }): boolean => {
    if (meadow.things.some((thing) => besideWay(thing, me.at, to) < thing.room + 0.1)) return false;
    for (const other of friends.values()) if (other !== me && other.doing !== 'walk' && besideWay(other.at, me.at, to) < 0.55) return false;
    return true;
  };

  keys.forEach((key, i) => {
    let [x, z] = [0, 0];
    // the more friends there are, the closer they may stand
    for (let attempt = 0; attempt < 80; attempt++) {
      const [a, d] = [dice() * Math.PI * 2, Math.sqrt(dice()) * 0.94];
      [x, z] = [Math.sin(a) * d * meadow.wide, Math.cos(a) * d * meadow.deep];
      if (free(x, z, null, APART * (1 - attempt / 110))) break;
    }
    const at = { x, z, yaw: mix(-70, 70, dice()) };
    const sleeps = dice() < meadow.sleepy;
    friends.set(key, { key, at, goal: at, doing: sleeps ? 'sleep' : 'stand', until: 1 + dice() * (sleeps ? 25 : 6), mate: null, acts: 0, walks: i < meadow.walkers });
  });

  const rest = (me: Friend, time: number, seconds: number): void => {
    me.doing = 'stand';
    me.until = time + seconds;
    me.mate = null;
  };
  const walkTo = (me: Friend, goal: Pose2, time: number): Wish => {
    me.goal = goal;
    me.doing = 'walk';
    // whoever has not arrived by then gives up: somebody may stand in the way
    me.until = time + 14;
    return { go: goal, clip: 'idle' };
  };

  function stroll(me: Friend, time: number): Wish | null {
    for (let attempt = 0; attempt < TRIES; attempt++) {
      const [a, d] = [dice() * Math.PI * 2, mix(1, 3.4, dice())];
      const to = { x: me.at.x + Math.sin(a) * d, z: me.at.z + Math.cos(a) * d };
      // at the end of the way it looks around, and rather to the front
      if (free(to.x, to.z, me.key) && clearWay(me, to)) return walkTo(me, { ...to, yaw: mix(-80, 80, dice()) }, time);
    }
    return null;
  }
  function visit(me: Friend, time: number): Wish | null {
    const nice = meadow.things.filter((thing) => thing.nice);
    const thing = nice[Math.floor(dice() * nice.length)];
    if (!thing) return null;
    for (let attempt = 0; attempt < TRIES; attempt++) {
      const a = dice() * Math.PI * 2;
      const to = { x: thing.x + Math.sin(a) * (thing.room + 0.42), z: thing.z + Math.cos(a) * (thing.room + 0.42) };
      if (free(to.x, to.z, me.key) && clearWay(me, to)) return walkTo(me, { ...to, yaw: turnTo(to, thing) }, time);
    }
    return null;
  }
  function play(me: Friend, time: number): Wish | null {
    const mates = [...friends.values()].filter((other) => other !== me && other.doing === 'stand' && !other.mate).sort((a, b) => Math.hypot(a.at.x - me.at.x, a.at.z - me.at.z) - Math.hypot(b.at.x - me.at.x, b.at.z - me.at.z));
    const mate = mates[0];
    if (!mate || Math.hypot(mate.at.x - me.at.x, mate.at.z - me.at.z) > 4) return null;
    const side = turnTo(mate.at, me.at) * (Math.PI / 180);
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
      const to = { x: mate.at.x + Math.sin(side + turn) * NEXT_TO, z: mate.at.z + Math.cos(side + turn) * NEXT_TO };
      if (!free(to.x, to.z, me.key, NEXT_TO * 0.98) || !clearWay(me, to)) continue;
      me.mate = mate.key;
      mate.mate = me.key;
      mate.until = time + 15;
      return walkTo(me, { ...to, yaw: turnTo(to, mate.at) }, time);
    }
    return null;
  }

  function idea(me: Friend, time: number): Wish | null {
    if (dice() < meadow.sleepy * 0.45) {
      me.doing = 'sleep';
      me.until = time + 18 + dice() * 26;
      return { clip: 'sleep' };
    }
    const pick = dice();
    const wish = me.walks ? (pick < 0.5 ? stroll(me, time) : pick < 0.72 ? play(me, time) : pick < 0.86 ? visit(me, time) : null) : null;
    if (wish) return wish;
    rest(me, time, 3 + dice() * 7);
    const act = (['happy', 'wave', 'hop', 'hop', 'trick'] as const)[Math.floor(dice() * 5)]!;
    return { clip: 'idle', act };
  }

  return {
    /** Where everybody is when the curtain opens, and who is asleep. */
    start: (key: string): { at: Pose2; clip: Mood2 } => {
      const friend = friends.get(key);
      return { at: friend?.at ?? { x: 0, z: 0, yaw: 0 }, clip: friend?.doing === 'sleep' ? 'sleep' : 'idle' };
    },
    /** Called in every frame with the place where it really is. null = go on. */
    step(key: string, time: number, at: Readonly<Pose2>, walking: boolean): Wish | null {
      const me = friends.get(key);
      if (!me) return null;
      me.at = { ...at };
      if (me.doing === 'held') return null;
      if (me.doing === 'walk') {
        const there = !walking && Math.hypot(at.x - me.goal.x, at.z - me.goal.z) < 0.15;
        if (!there && time < me.until) return null;
        if (!there) {
          const mate = me.mate ? friends.get(me.mate) : undefined;
          if (mate) rest(mate, time, 1);
          me.goal = me.at;
          rest(me, time, 2);
          return { go: me.at, clip: 'idle' };
        }
        if (me.mate) {
          me.doing = 'play';
          me.acts = 3 + Math.floor(dice() * 3);
          me.until = time + 0.4;
          return null;
        }
        rest(me, time, 3 + dice() * 6);
        return null;
      }
      if (time < me.until) return null;
      if (me.doing === 'play') {
        const mate = me.mate ? friends.get(me.mate) : undefined;
        if (!mate || me.acts-- <= 0) {
          if (mate) rest(mate, time, 1 + dice() * 3);
          rest(me, time, 2 + dice() * 4);
          return null;
        }
        me.until = time + 1.5 + dice() * 0.8;
        mate.until = me.until + 2;
        return { clip: 'idle', act: (['hop', 'happy', 'hop', 'trick'] as const)[Math.floor(dice() * 4)]! };
      }
      return idea(me, time);
    },
    /** Whom it plays with: both look at each other, and both have fun. */
    mateOf: (key: string): string | null => friends.get(key)?.mate ?? null,
    placeOf: (key: string): Readonly<Pose2> | undefined => friends.get(key)?.at,
    /** Somebody is looked at from close by: it stays and waits. */
    hold(key: string | undefined, time: number): void {
      for (const friend of friends.values()) {
        if (friend.key === key) {
          friend.doing = 'held';
          friend.goal = friend.at;
          friend.mate = null;
        } else if (friend.doing === 'held') rest(friend, time, 2);
      }
    },
  };
}
export type Life = ReturnType<typeof createLife>;
