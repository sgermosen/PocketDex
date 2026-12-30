/** Where the camera of the garden stands, so that on every phone everybody and everything is in the picture. Pure. */
import type { Margins, Screen, Shot } from '../camera/shots.ts';
import { focalLength, freeArea, poseOf, project } from '../camera/shots.ts';
import type { V3 } from '../math.ts';
import { clamp, mix, smooth } from '../math.ts';
import type { Garden, Point } from './garden-places.ts';
import { DOORS, gardenWith, POT } from './garden-places.ts';

export const FOV = 42;
/** Grass below the pots that stays free: the screen lays one small button there for each pot. Points of the screen. */
const BELOW_POTS = 60;
const EDGE = 8;
const FRIEND = { height: 0.8, half: 0.34 };
export const BLOOM = { tall: 1.1, wide: POT.half * 2 };
/** Degrees from above. A wide picture shows the meadow more from the side, a tall one more from above: so both are full. */
const PITCH = [24, 35] as const;
const RAD = Math.PI / 180;

const box = ({ x, z }: Point, height: number, half: number): V3[] =>
  [-half, half].flatMap((aside): V3[] => [
    [x + aside, 0, z],
    [x + aside, height, z],
  ]);
/** The edge of a pot that is closest to us. */
const footOf = ({ x, z }: Point): V3 => [x, 0, z + POT.foot];
/** Corners of everything that nobody wants to miss. */
export const cornersOf = ({ spots, pots }: Garden): V3[] => [
  ...spots.flatMap((spot) => box(spot, FRIEND.height, FRIEND.half)),
  ...pots.flatMap((pot) => [...box(pot, BLOOM.tall, POT.half), footOf(pot)]),
  ...Object.values(DOORS).flatMap((door) => box(door, door.height, door.half)),
];

/** Moves back and up until all corners lie in the free part of the picture. */
export function wholeGarden(garden: Garden, screen: Screen, margins: Margins): Shot {
  const corners = cornersOf(garden);
  const free = freeArea(screen, { ...margins, bottom: margins.bottom + BELOW_POTS });
  const pitch = mix(...PITCH, smooth(0.6, 1.25, free.height / free.width));
  const [up, down] = [Math.cos(pitch * RAD), Math.sin(pitch * RAD)];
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

/** Middle of the lower edge of every pot on the screen: right below it lies the free grass for its button. `margins` = the covers of the screen. */
export function potsOnScreen(count: number, screen: Screen, margins: Margins): Array<{ x: number; y: number }> {
  const garden = gardenWith(count);
  const pose = poseOf(wholeGarden(garden, screen, margins), screen, margins);
  return garden.pots.map((pot) => project(footOf(pot), pose, screen)!);
}

/** Metres. */
export interface Size {
  tall: number;
  wide: number;
}
/** We look at the face of a friend, not at its feet: at this share of its height. */
export const FACE = 0.6;
/** Air around somebody that we look at. */
const AIR = { beside: 0.36, above: 0.4 };
export const CLOSE_SHARE = 0.9;
/** What has to fit into the picture when we look at one friend or pot. */
export const closeUp = ({ tall, wide }: Size): { width: number; height: number } => ({
  width: wide + AIR.beside,
  height: tall + AIR.above,
});

/** Somebody or something that may stand in the way of our eyes. */
export interface Obstacle extends Point {
  height: number;
  /** Half of its width. */
  half: number;
}
/** How the camera may look at one friend: from which side, and how much from above. */
const SIDES = [0, -12, 12, -24, 24, -36, 36];
const HEIGHTS = [15, 26, 36];

/** The view of this place that nobody else covers, as close to straight ahead as possible. `distance` = of the camera. */
export function freeView(
  place: Point,
  { tall, wide }: Size,
  others: readonly Obstacle[],
  distance: number,
): { yaw: number; pitch: number } {
  const hidden = (yaw: number, pitch: number): number => {
    const [ax, az] = [Math.sin(yaw * RAD), Math.cos(yaw * RAD)];
    const [eye, reach] = [tall * FACE + Math.sin(pitch * RAD) * distance, Math.cos(pitch * RAD) * distance];
    return others.reduce((sum, other) => {
      const [dx, dz] = [other.x - place.x, other.z - place.z];
      const along = dx * ax + dz * az;
      const behindUs = along > reach + 0.1;
      if (along < 0.15 || behindUs) return sum;
      // whatever stands closer to us covers more
      const bigger = reach / Math.max(0.1, reach - along);
      const beside = Math.abs(dx * az - dz * ax) * bigger;
      const across = clamp(other.half * bigger + wide / 2 - beside, 0, wide);
      return sum + across * clamp(eye + (other.height - eye) * bigger, 0, tall);
    }, 0);
  };
  return HEIGHTS.flatMap((pitch) => SIDES.map((yaw) => ({ yaw, pitch })))
    .map((view) => ({
      ...view,
      cost: hidden(view.yaw, view.pitch) + Math.abs(view.yaw) * 0.0012 + (view.pitch - HEIGHTS[0]!) * 0.002,
    }))
    .sort((a, b) => a.cost - b.cost)[0]!;
}
