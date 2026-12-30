/** Where everybody and everything stands in the garden. Metres: x to the right, z towards the viewer. Pure. */
import { hash01 } from '@game/core';
import type { Pose2 } from '../actors/pilot.ts';
import { clamp, turnBetween } from '../math.ts';

export interface Point {
  x: number;
  z: number;
}
/** Something on the lawn that nobody walks through. `wide` = from its middle to its edge. */
export interface Thing extends Point {
  wide: number;
}
/** Everything that has another place when the family owns one more pot: friends stand in the gaps between the pots, not behind them. */
export interface Garden {
  /** Side by side in front, in the middle. */
  pots: readonly Pose2[];
  /** Places for friends, the best ones first: in the middle, close to us. */
  spots: readonly Pose2[];
  /** From here the buddy says hello. */
  greeting: Pose2;
  mushrooms: readonly Mushrooms[];
  things: readonly Thing[];
}
export type Mushrooms = Pose2 & Thing & { size: number };

/** 0 up to 1, always the same for the same words. */
const luck = (...words: Array<string | number>): number => hash01('garden', ...words);
export const away = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Where somebody at `me` looks who turns to `other`, while `viewer` looks at all of them. As on a stage they do it with half an eye, at most
 * so many degrees aside: we go on seeing their faces.
 */
export function glance(me: Point, other: Point, viewer: Point, aside = 50): Point {
  const towards = (at: Point): number => (Math.atan2(at.x - me.x, at.z - me.z) * 180) / Math.PI;
  const front = towards(viewer);
  const yaw = ((front + clamp(turnBetween(front, towards(other)), -aside, aside)) * Math.PI) / 180;
  return { x: me.x + Math.sin(yaw), z: me.z + Math.cos(yaw) };
}

/** `earth` = height of the earth in the pot, `rim` = height of its edge, `foot` = half of its width on the ground. */
export const POT = { z: 1.95, half: 0.31, earth: 0.36, rim: 0.43, foot: 0.21 } as const;
const MOST_POTS = 4;

/** The ways to other things stand behind everybody. `half` of the width. */
export const DOORS = {
  shop: { x: -1.38, z: -2.95, yaw: 12, height: 1.72, half: 0.76, radius: 0.75 },
  wardrobe: { x: 0.04, z: -3.2, yaw: 0, height: 1.38, half: 0.62, radius: 0.58 },
  photo: { x: 1.42, z: -2.9, yaw: -12, height: 1.38, half: 0.74, radius: 0.7 },
} as const;
export type Door = keyof typeof DOORS;

export const BLANKET: Pose2 = { x: -1.6, z: 0.92, yaw: 14 };
export const BASKET: Pose2 & Thing & { tall: number } = { x: -1.22, z: 1.14, yaw: 24, wide: 0.2, tall: 0.42 };
export const BALL: Pose2 & Thing & { tall: number } = { x: 1.42, z: 1.2, yaw: -20, wide: 0.17, tall: 0.34 };
/** At the edge of the lawn, and between the doors. */
const MUSHROOMS: readonly Mushrooms[] = [
  { x: -2.36, z: -1.02, yaw: 80, wide: 0.18, size: 0.9 },
  { x: 2.38, z: -1.08, yaw: 210, wide: 0.2, size: 1 },
  { x: -0.6, z: -2.72, yaw: 10, wide: 0.17, size: 0.85 },
  { x: 0.7, z: -2.74, yaw: 190, wide: 0.16, size: 0.8 },
];

type Row = readonly [z: number, xs: readonly number[]];
/** On the blanket, and beside the ball. Four pots leave room only at the outside. */
const lounge = (pots: number): Row => [0.9, pots === MOST_POTS ? [-2.02, 2.02] : [-1.8, 1.8]];
/** Rows from the front to the back. Whoever stands in a row looks through the gaps of the row before it, and the first row through the gaps of the pots. */
const ROWS: Record<'odd' | 'even', readonly Row[]> = {
  odd: [
    [0.2, [-0.48, 0.48, -1.34, 1.34]],
    [-0.55, [0, -0.92, 0.92, -1.84, 1.84]],
    [-1.3, [-0.48, 0.48, -1.42, 1.42]],
    [-2, [0, -0.97, 0.97, -1.95, 1.95]],
  ],
  even: [
    [0.2, [0, -0.93, 0.93]],
    [-0.55, [-0.48, 0.48, -1.42, 1.42]],
    [-1.3, [0, -0.95, 0.95, -1.88, 1.88]],
    [-2, [-0.48, 0.48, -1.4, 1.4, -2.26, 2.26]],
  ],
};
/** A meadow is no parade: everybody stands a little beside the line. */
const SLOPPY = 0.07;
const GREETING_Z = 1;
/** Two groups frame the pots, as far outside as the picture reaches: whoever is cut in half by its edge looks lost. With four pots it is wider. */
const framing = (pots: number): Mushrooms[] => {
  const x = pots === MOST_POTS ? 2.12 : 1.92;
  return [
    { x: -x, z: 1.68, yaw: 20, wide: 0.2, size: 1 },
    { x, z: 1.64, yaw: 160, wide: 0.18, size: 0.9 },
  ];
};

function layOut(count: number): Garden {
  const rows = [...(count % 2 ? ROWS.odd : ROWS.even), lounge(count)];
  // four in a row need a little more: on a small phone each of them has a button below it
  const apart = count === MOST_POTS ? 1 : 0.95;
  const front: Point = { x: count % 2 ? 0.48 : 0, z: rows[0]![0] };
  const distance = (spot: Point): number =>
    spot.x === front.x && spot.z === front.z ? -1 : away(spot, { x: 0, z: front.z });
  const pots = Array.from({ length: count }, (_, i): Pose2 => ({ x: (i - (count - 1) / 2) * apart, z: POT.z, yaw: 0 }));
  const mushrooms = [...framing(count), ...MUSHROOMS];
  return {
    pots,
    spots: rows
      .flatMap(([z, xs]) => xs.map((x): Point => ({ x, z })))
      .sort((a, b) => distance(a) - distance(b))
      .map(({ x, z }, i) => ({
        x: x + (i ? (luck('x', i) - 0.5) * 2 * SLOPPY : 0),
        z: z + (i ? (luck('z', i) - 0.5) * 2 * SLOPPY : 0),
        yaw: -x * 9 + (luck('look', i) - 0.5) * 30,
      })),
    greeting: { x: front.x, z: GREETING_Z, yaw: 0 },
    mushrooms,
    things: [...pots.map(({ x, z }) => ({ x, z, wide: POT.half })), BASKET, BALL, ...mushrooms],
  };
}
const GARDENS = Array.from({ length: MOST_POTS + 1 }, (_, count) => layOut(count));
export const gardenWith = (pots: number): Garden => GARDENS[clamp(pots, 0, MOST_POTS)]!;

/** Right in front of us, in the middle of everybody: the buddy lives here. */
export const FRONT = 0;
/** A few places stay free, otherwise nobody could go anywhere. */
export const MOST_FRIENDS = 16;

/** Two friends are farther apart when they stand side by side than one behind the other: that is how we see them. */
const seenApart = (a: Point, b: Point): number => Math.hypot((a.x - b.x) / 0.65, (a.z - b.z) / 0.95);
/** So many of the best places may be chosen: a small family stands together, a big one uses the whole meadow. */
const choice = (friends: number): number => 6 + friends * 2;

/** The free place with the most room around it. */
function roomiest({ spots }: Garden, taken: ReadonlySet<number>, uid: string): number {
  const others = [...taken].map((spot) => spots[spot]!);
  const room = (i: number): number =>
    Math.min(...others.map((other) => seenApart(spots[i]!, other))) + luck('place', uid, i) * 0.2;
  const free = spots.map((_, i) => i).filter((i) => !taken.has(i));
  return free.slice(0, Math.max(1, choice(taken.size) - taken.size)).sort((a, b) => room(b) - room(a))[0]!;
}

/**
 * Spot of everybody, as a number in `garden.spots`. Whoever has one already (`before`) keeps it. The front belongs to the buddy, or to
 * the oldest friend.
 */
export function placesFor(
  garden: Garden,
  uids: readonly string[],
  buddy?: string | null,
  before: ReadonlyMap<string, number> = new Map(),
): Map<string, number> {
  const places = new Map<string, number>();
  const taken = new Set<number>();
  const stand = (uid: string, spot: number): void => {
    places.set(uid, spot);
    taken.add(spot);
  };
  for (const uid of uids) {
    const spot = before.get(uid);
    if (spot !== undefined && !taken.has(spot)) stand(uid, spot);
  }
  const first = buddy && uids.includes(buddy) ? buddy : uids[0];
  if (first !== undefined && !places.has(first) && !taken.has(FRONT)) stand(first, FRONT);
  for (const uid of uids)
    if (!places.has(uid) && taken.size < garden.spots.length) stand(uid, roomiest(garden, taken, uid));
  return places;
}

/** The family has one pot more: everybody takes one of the nearest new places, and whoever was in front stays in front. */
export function closestPlaces(
  { spots }: Garden,
  stand: ReadonlyMap<string, Point>,
  front?: string,
): Map<string, number> {
  const places = new Map<string, number>(front !== undefined && stand.has(front) ? [[front, FRONT]] : []);
  const taken = new Set(places.values());
  const pairs = [...stand].flatMap(([uid, at]) => spots.map((spot, i) => ({ uid, i, far: away(spot, at) })));
  for (const { uid, i } of pairs.sort((a, b) => a.far - b.far)) {
    if (places.has(uid) || taken.has(i)) continue;
    places.set(uid, i);
    taken.add(i);
  }
  return places;
}
