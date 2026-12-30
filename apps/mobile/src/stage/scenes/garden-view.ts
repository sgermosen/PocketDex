/** Where the camera of the garden stands, so that on every phone everybody and everything is in the picture. Pure. */
import type { Margins, Screen, Shot } from '../camera/shots.ts';
import { focalLength, freeArea, poseOf, project } from '../camera/shots.ts';
import type { V3 } from '../math.ts';
import { clamp, mix, smooth } from '../math.ts';
import type { Garden, Point } from './garden-places.ts';
import { BALL, BASKET, DOORS, gardenWith, POT } from './garden-places.ts';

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
/** So much of the ground in front of it is in the picture, too. */
const BELOW = 0.6;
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
/** Things between us and the friends. `grows` = something grows in this pot. */
export const thingsInFront = ({ pots }: Garden, grows: (pot: number) => boolean): Obstacle[] => [
  ...pots.map(({ x, z }, i) => ({ x, z, height: grows(i) ? BLOOM.tall : POT.rim, half: POT.half })),
  ...[BASKET, BALL].map(({ x, z, tall, wide }) => ({ x, z, height: tall, half: wide })),
];
/** How the camera may look at one friend: from which side, and how much from above. */
const SIDES = [0, -12, 12, -24, 24, -36, 36, -48, 48];
const HEIGHTS = [15, 26, 36];
/** Of the straight view, for every degree. */
const PRICE = { aside: 0.0012, above: 0.006 };
/** The fence comes around both sides up to here. Beyond it the camera would look through the pickets. */
const FENCE = { x: 3.1, z: 0.9 };
/** The camera needs room of its own: so far away from everybody, or so far above them. */
const ROOM = { beside: 0.25, above: 0.4 };
/** What a view costs that nobody may ever get. */
const NEVER = 10;
/** Somebody large in front spoils the picture also when it covers nothing of our friend: so much less than when it does. */
const IN_FRONT = 0.2;

/**
 * The view of this place that nobody else covers, with as little as possible of the others in front, and as close to straight ahead as
 * possible. `distance` = of the camera.
 */
export function freeView(
  place: Point,
  { tall, wide }: Size,
  others: readonly Obstacle[],
  distance: number,
): { yaw: number; pitch: number } {
  const picture = closeUp({ tall, wide });
  const trouble = (yaw: number, pitch: number): number => {
    const [ax, az] = [Math.sin(yaw * RAD), Math.cos(yaw * RAD)];
    const [eye, reach] = [tall * FACE + Math.sin(pitch * RAD) * distance, Math.cos(pitch * RAD) * distance];
    const outside = Math.abs(place.x + ax * reach) > FENCE.x && place.z + az * reach < FENCE.z;
    return others.reduce(
      (sum, other) => {
        const [dx, dz] = [other.x - place.x, other.z - place.z];
        const along = dx * ax + dz * az;
        const aside = Math.abs(dx * az - dz * ax);
        if (Math.hypot(reach - along, aside) < other.half + ROOM.beside && other.height > eye - ROOM.above)
          return sum + NEVER;
        const behindUs = along > reach;
        if (along < 0.15 || behindUs) return sum;
        // whatever stands closer to us covers more
        const bigger = reach / Math.max(0.1, reach - along);
        const beside = aside * bigger;
        const half = other.half * bigger;
        const top = eye + (other.height - eye) * bigger;
        const covers = clamp(half + wide / 2 - beside, 0, wide) * clamp(top, 0, tall);
        const inFront =
          clamp(half + picture.width / 2 - beside, 0, half * 2) * clamp(top + BELOW, 0, picture.height + BELOW);
        return sum + covers + inFront * IN_FRONT;
      },
      outside ? NEVER : 0,
    );
  };
  return HEIGHTS.flatMap((pitch) => SIDES.map((yaw) => ({ yaw, pitch })))
    .map((view) => ({
      ...view,
      cost: trouble(view.yaw, view.pitch) + Math.abs(view.yaw) * PRICE.aside + (view.pitch - HEIGHTS[0]!) * PRICE.above,
    }))
    .sort((a, b) => a.cost - b.cost)[0]!;
}
