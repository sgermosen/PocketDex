/** Where everybody and everything stands in the garden. Metres: x to the right, z towards the viewer. Pure. */
import { hash01 } from '@game/core';
import type { Pose2 } from '../actors/pilot.ts';

/** 0 up to 1, always the same for the same words. */
const luck = (...words: Array<string | number>): number => hash01('garden', ...words);

/** Pots stand in front, one to four of them, side by side in the middle. */
export const POT = { z: 2.05, apart: 0.95, rim: 0.55 } as const;
export const potPlace = (i: number, count: number): Pose2 => ({
  x: (i - (count - 1) / 2) * POT.apart,
  z: POT.z,
  yaw: 0,
});

/** The ways to other things stand behind everybody. */
export const DOORS = {
  shop: { x: -1.52, z: -3.2, yaw: 12, height: 1.85, radius: 0.8 },
  wardrobe: { x: 0.08, z: -3.45, yaw: 0, height: 1.5, radius: 0.6 },
  photo: { x: 1.58, z: -3.1, yaw: -12, height: 1.45, radius: 0.75 },
} as const;
export type Door = keyof typeof DOORS;

/** Rows from the front to the back. Whoever stands in a row looks through the gaps of the row before it. */
const ROWS: ReadonlyArray<readonly [z: number, xs: readonly number[]]> = [
  [0.35, [0, -0.98, 0.98, -1.9, 1.9]],
  [-0.48, [-0.5, 0.5, -1.45, 1.45]],
  [-1.28, [0, -0.98, 0.98, -1.95, 1.95]],
  [-2.05, [-0.5, 0.5, -1.47, 1.47, -2.35, 2.35]],
];
/** A meadow is no parade: everybody stands a little beside the line. */
const SLOPPY = 0.08;

/** Places for friends, the best ones first: in the middle, close to us. */
export const SPOTS: readonly Pose2[] = ROWS.flatMap(([z, xs]) => xs.map((x) => ({ x, z })))
  .sort((a, b) => Math.hypot(a.x, a.z - ROWS[0]![0]) - Math.hypot(b.x, b.z - ROWS[0]![0]))
  .map(({ x, z }, i) => ({
    x: x + (i ? (luck('x', i) - 0.5) * 2 * SLOPPY : 0),
    z: z + (i ? (luck('z', i) - 0.5) * 2 * SLOPPY : 0),
    yaw: -x * 9 + (luck('look', i) - 0.5) * 30,
  }));
/** The buddy stands here: right in front of us. */
export const FRONT = 0;
/** A few places stay free, otherwise nobody could go anywhere. */
export const MOST_FRIENDS = SPOTS.length - 4;
/** Between two pots, where somebody can greet us from close by. */
export const greetingPlace = (pots: number): Pose2 => ({ x: pots % 2 ? POT.apart / 2 : 0, z: 1.2, yaw: 0 });

/** The oldest friends stand together in the middle, and the family grows from there. */
const ROOM = 4;

/**
 * Spot of everybody, as a number in SPOTS. Whoever has one already (`before`) keeps it. The front belongs to the buddy, or to the
 * oldest friend. The others have a favourite place, and take the next free one when somebody stands there.
 */
export function placesFor(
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
  for (const [i, uid] of uids.entries()) {
    if (places.has(uid) || taken.size >= SPOTS.length) continue;
    let spot = Math.floor(luck('place', uid) * Math.min(SPOTS.length, i + ROOM));
    while (taken.has(spot)) spot = (spot + 1) % SPOTS.length;
    stand(uid, spot);
  }
  return places;
}

interface Point {
  x: number;
  z: number;
}
/** How close the straight way from a to b comes to somebody. */
export function gapOf(a: Point, b: Point, other: Point): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(1, Math.max(0, ((other.x - a.x) * dx + (other.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - other.x, a.z + dz * t - other.z);
}
/** Just outside of the lawn on both sides: whoever comes to visit appears here, and whoever moves away goes there. */
const GATES: readonly Point[] = [-1, 1].flatMap((side) => [0.75, -0.05, -0.9, -1.7].map((z) => ({ x: side * 3.7, z })));

/** The gate with the freest way to this place. */
export function gateFor(place: Point, others: readonly Point[]): Point {
  const score = (gate: Point): number =>
    Math.min(0.7, ...others.map((other) => gapOf(gate, place, other))) -
    Math.hypot(gate.x - place.x, gate.z - place.z) * 0.05;
  return [...GATES].sort((a, b) => score(b) - score(a))[0]!;
}

/** Somebody or something that may stand in the way of our eyes. */
export interface Obstacle extends Point {
  height: number;
  /** Half of its width. */
  half: number;
}
const SIDES = [0, -12, 12, -24, 24, -36, 36];

/** From which side is this place best to be seen? Degrees that the camera walks around it, so that nobody hides it. */
export function freeSide(place: Point, height: number, others: readonly Obstacle[], pitch: number): number {
  const fall = Math.tan((pitch * Math.PI) / 180);
  const hidden = (yaw: number): number => {
    const [ax, az] = [Math.sin((yaw * Math.PI) / 180), Math.cos((yaw * Math.PI) / 180)];
    return others.reduce((sum, other) => {
      const [dx, dz] = [other.x - place.x, other.z - place.z];
      const along = dx * ax + dz * az;
      if (along < 0.15) return sum;
      const beside = Math.abs(dx * az - dz * ax);
      const wide = Math.max(0, other.half + height * 0.42 - beside);
      const tall = Math.min(height, Math.max(0, other.height - along * fall));
      return sum + Math.min(wide, height * 0.84) * tall;
    }, 0);
  };
  const cost = (yaw: number): number => hidden(yaw) + Math.abs(yaw) * 0.0012;
  return [...SIDES].sort((a, b) => cost(a) - cost(b))[0]!;
}
