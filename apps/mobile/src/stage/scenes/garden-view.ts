/** Where the camera of the garden stands, so that on every phone everybody and everything is in the picture. Pure. */
import type { Margins, Pose, Screen, Shot } from '../camera/shots.ts';
import { focalLength, freeArea, groundAt, poseOf, project } from '../camera/shots.ts';
import { fromMiddle } from '../clay/meadow.ts';
import type { V3 } from '../math.ts';
import { mix, smooth } from '../math.ts';
import type { Garden, Point } from './garden-places.ts';
import { away, BALL, BASKET, DOORS, gardenWith, POT } from './garden-places.ts';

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
/** Things between us and the friends. `grows` = something grows in this pot. */
export const thingsInFront = ({ pots }: Garden, grows: (pot: number) => boolean): Obstacle[] => [
  ...pots.map(({ x, z }, i) => ({ x, z, height: grows(i) ? BLOOM.tall : POT.rim, half: POT.half })),
  ...[BASKET, BALL].map(({ x, z, tall, wide }) => ({ x, z, height: tall, half: wide })),
];
interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** Around somebody on the lawn, on the screen. null = it stands behind the camera. */
function boxOf({ x, z, height, half }: Obstacle, pose: Pose, screen: Screen): Box | null {
  const yaw = pose.rotation[1] * RAD;
  const corner = (side: number, y: number) =>
    project([x + side * half * Math.cos(yaw), y, z - side * half * Math.sin(yaw)], pose, screen);
  const [a, b] = [corner(-1, 0), corner(1, height)];
  return a && b ? { left: a.x, right: b.x, top: b.y, bottom: a.y } : null;
}
/** Share of `box` that `other` lies on. */
function shareOf(box: Box, other: Box): number {
  const width = Math.min(box.right, other.right) - Math.max(box.left, other.left);
  const height = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
  return (Math.max(0, width) * Math.max(0, height)) / ((box.right - box.left) * (box.bottom - box.top));
}

/** How the camera may look at one friend: from which side, and how much from above. */
const SIDES = [0, -12, 12, -24, 24, -36, 36, -48, 48];
const HEIGHTS = [15, 22, 29, 36];
/** What a view costs. 1 = the picture is full of others who stand in front. */
const COST = {
  /** Our friend is hidden completely. */
  hidden: 2,
  /** Every degree beside the straight view, and above it: from up there one sees hats and lids instead of faces. */
  aside: 0.003,
  above: 0.013,
  never: 10,
};
/** The camera needs room of its own: so far away from everybody, or so far above them. */
const ROOM = { beside: 0.25, above: 0.4 };

/** There is grass in both lower corners of the picture: we look past the end neither of the lawn nor of the fence. */
const onTheLawn = (pose: Pose, screen: Screen): boolean =>
  [0, screen.width].every((x) => {
    const at = groundAt(x, screen.height, pose, screen);
    return at !== null && fromMiddle(at[0], at[2]) < 0.94;
  });

/**
 * The view of this place that nobody else covers, with as little as possible of the others in front, and as close to straight ahead as
 * possible. `distance` = of the camera, `margins` = the covers of the screen.
 */
export function freeView(
  place: Point,
  { tall, wide }: Size,
  others: readonly Obstacle[],
  distance: number,
  screen: Screen,
  margins: Margins,
): { yaw: number; pitch: number } {
  // around the buttons at the bottom one sees who stands there, too
  const picture: Box = { left: 0, right: screen.width, top: freeArea(screen, margins).y, bottom: screen.height };
  const target: V3 = [place.x, tall * FACE, place.z];
  const costOf = (yaw: number, pitch: number): number => {
    const pose = poseOf({ target, yaw, pitch, distance, fov: FOV }, screen, margins);
    const [x, eye, z] = pose.position;
    const friend = boxOf({ ...place, height: tall, half: wide / 2 }, pose, screen)!;
    const turned = Math.abs(yaw) * COST.aside + (pitch - HEIGHTS[0]!) * COST.above;
    return others.reduce(
      (sum, other) => {
        if (away(other, { x, z }) < other.half + ROOM.beside && other.height > eye - ROOM.above)
          return sum + COST.never;
        const closer = (other.x - place.x) * Math.sin(yaw * RAD) + (other.z - place.z) * Math.cos(yaw * RAD);
        const box = closer > 0.15 ? boxOf(other, pose, screen) : null;
        return box ? sum + shareOf(friend, box) * COST.hidden + shareOf(picture, box) : sum;
      },
      onTheLawn(pose, screen) ? turned : turned + COST.never,
    );
  };
  const views = HEIGHTS.flatMap((pitch) => SIDES.map((yaw) => ({ yaw, pitch, cost: costOf(yaw, pitch) })));
  const { yaw, pitch } = views.sort((a, b) => a.cost - b.cost)[0]!;
  return { yaw, pitch };
}
