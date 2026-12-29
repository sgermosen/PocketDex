/** Where the camera of the garden stands, so that on every phone everybody and everything is in the picture. Pure. */
import type { Margins, Screen, Shot } from '../camera/shots.ts';
import { focalLength, freeArea, poseOf, project } from '../camera/shots.ts';
import type { V3 } from '../math.ts';
import { mix, smooth } from '../math.ts';
import type { Garden, Point } from './garden-places.ts';
import { DOORS, POT } from './garden-places.ts';

export const FOV = 42;
/** Grass below the pots that stays free: the screen lays one small button there for each pot. Points of the screen. */
const BELOW_POTS = 60;
const EDGE = 8;
const FRIEND = { height: 0.8, half: 0.34 };
const BLOOM_M = 1.1;
/** Degrees from above. A wide picture shows the meadow more from the side, a tall one more from above: so both are full. */
const PITCH = [24, 35] as const;

const box = ({ x, z }: Point, height: number, half: number): V3[] =>
  [-half, half].flatMap((aside): V3[] => [
    [x + aside, 0, z],
    [x + aside, height, z],
  ]);
/** Corners of everything that nobody wants to miss. */
export const cornersOf = ({ spots, pots }: Garden): V3[] => [
  ...spots.flatMap((spot) => box(spot, FRIEND.height, FRIEND.half)),
  ...pots.flatMap((pot) => box(pot, BLOOM_M, POT.half)),
  ...Object.values(DOORS).flatMap((door) => box(door, door.height, door.half)),
];

/** Moves back and up until all corners lie in the free part of the picture. */
export function wholeGarden(garden: Garden, screen: Screen, margins: Margins): Shot {
  const corners = cornersOf(garden);
  const free = freeArea(screen, { ...margins, bottom: margins.bottom + BELOW_POTS });
  const pitch = mix(...PITCH, smooth(0.6, 1.25, free.height / free.width));
  const [up, down] = [Math.cos((pitch * Math.PI) / 180), Math.sin((pitch * Math.PI) / 180)];
  let shot: Shot = { target: [0, 0.5, -0.6], yaw: 0, pitch, distance: 12, fov: FOV };
  for (let round = 0; round < 14; round++) {
    const pose = poseOf(shot, screen, margins);
    const seen = corners.map((corner) => project(corner, pose, screen)!);
    const [xs, ys] = [seen.map(({ x }) => x), seen.map(({ y }) => y)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const metres = shot.distance / focalLength(screen, FOV);
    const low = ((top + bottom) / 2 - free.y - free.height / 2) * metres;
    const aside = ((left + right) / 2 - free.x - free.width / 2) * metres;
    const [x, y, z] = shot.target;
    shot = {
      ...shot,
      target: [x + aside, y - low * up, z + low * down],
      distance:
        shot.distance * Math.max((right - left) / (free.width - EDGE * 2), (bottom - top) / (free.height - EDGE)),
    };
  }
  return shot;
}

/** Somebody or something that may stand in the way of our eyes. */
export interface Obstacle extends Point {
  height: number;
  /** Half of its width. */
  half: number;
}
/** How the camera may look at one friend: from which side, and how much from above. */
const SIDES = [0, -12, 12, -24, 24, -36, 36];
const HEIGHTS = [15, 26];

/** The view of this place that nobody else covers, as close to straight ahead as possible. */
export function freeView(place: Point, height: number, others: readonly Obstacle[]): { yaw: number; pitch: number } {
  const hidden = (yaw: number, pitch: number): number => {
    const fall = Math.tan((pitch * Math.PI) / 180);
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
  return HEIGHTS.flatMap((pitch) => SIDES.map((yaw) => ({ yaw, pitch })))
    .map((view) => ({
      ...view,
      cost: hidden(view.yaw, view.pitch) + Math.abs(view.yaw) * 0.0012 + (view.pitch - HEIGHTS[0]!) * 0.002,
    }))
    .sort((a, b) => a.cost - b.cost)[0]!;
}
