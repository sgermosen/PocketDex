/** Where the camera stands and what ends up where on the screen. Pure maths. */
import type { V3 } from '../math.ts';
import { clamp } from '../math.ts';

/** The camera circles around a target. yaw 0 = it stands in the south and looks north, pitch 90 = straight from above. */
export interface Shot {
  target: V3;
  yaw: number;
  pitch: number;
  distance: number;
  /** Opening in degrees across the longer side of the screen. Small = like a model railway seen through a long lens. */
  fov: number;
}
export interface Screen {
  width: number;
  height: number;
}
/** Points at the edges that are covered by buttons and panels. The picture is composed in what is left. */
export interface Margins {
  top: number;
  bottom: number;
  left: number;
  right: number;
}
export interface Pose {
  position: V3;
  /** Degrees, as the engine wants them. */
  rotation: V3;
  fov: number;
}

export const NO_MARGINS: Margins = { top: 0, bottom: 0, left: 0, right: 0 };
const RAD = Math.PI / 180;

/** Pixels per metre at one metre distance. */
export const focalLength = (screen: Screen, fov: number): number =>
  Math.max(screen.width, screen.height) / 2 / Math.tan((fov * RAD) / 2);

const axes = (yaw: number, pitch: number): { right: V3; up: V3; back: V3 } => {
  const [sy, cy, sp, cp] = [Math.sin(yaw * RAD), Math.cos(yaw * RAD), Math.sin(pitch * RAD), Math.cos(pitch * RAD)];
  return { right: [cy, 0, -sy], up: [-sy * sp, cp, -cy * sp], back: [sy * cp, sp, cy * cp] };
};

/** The direction in which a camera with this rotation looks, one metre long. */
export function aheadOf([pitch, yaw]: V3): V3 {
  const { back } = axes(yaw, -pitch);
  return [-back[0], -back[1], -back[2]];
}

/** Free part of the screen. Never smaller than a quarter of it, whatever the panels say. */
export function freeArea(screen: Screen, margins: Margins): { x: number; y: number; width: number; height: number } {
  const width = Math.max(screen.width / 4, screen.width - margins.left - margins.right);
  const height = Math.max(screen.height / 4, screen.height - margins.top - margins.bottom);
  return {
    x: clamp(margins.left, 0, screen.width - width),
    y: clamp(margins.top, 0, screen.height - height),
    width,
    height,
  };
}

/** Distance from which something `width` x `height` metres fills the given share of the free area. */
export function fitDistance(
  size: { width: number; height: number },
  fov: number,
  screen: Screen,
  margins: Margins,
  share = 0.8,
): number {
  const free = freeArea(screen, margins);
  const focal = focalLength(screen, fov);
  return Math.max((size.height * focal) / (free.height * share), (size.width * focal) / (free.width * share));
}

/** The camera stands at least so high above the ground for every metre of its distance: about five degrees. */
const OVER_THE_GROUND = 0.09;
/**
 * A high panel pushes the target up on the screen, and the camera down with it. From far away it would end up in the grass, and the ground would
 * hide whoever stands there. Then it looks down a little more steeply instead.
 */
function pitchOver({ target, pitch, distance }: Shot, down: number): number {
  const missing = distance * OVER_THE_GROUND - target[1];
  const lowest = Math.atan2(-down, distance) + Math.asin(clamp(missing / Math.hypot(distance, down), -1, 1));
  return Math.max(pitch, lowest / RAD);
}

/** The target appears in the middle of the free area. */
export function poseOf(shot: Shot, screen: Screen, margins: Margins = NO_MARGINS): Pose {
  const free = freeArea(screen, margins);
  const metresPerPoint = shot.distance / focalLength(screen, shot.fov);
  const aside = (free.x + free.width / 2 - screen.width / 2) * metresPerPoint;
  const down = (free.y + free.height / 2 - screen.height / 2) * metresPerPoint;
  const pitch = pitchOver(shot, down);
  const { right, up, back } = axes(shot.yaw, pitch);
  const position = [0, 1, 2].map(
    (i) => shot.target[i]! + back[i]! * shot.distance - right[i]! * aside + up[i]! * down,
  ) as V3;
  return { position, rotation: [-pitch, shot.yaw, 0], fov: shot.fov };
}

/** Screen position of a point in the world, and how many points one metre measures there. null = behind the camera. */
export function project(point: V3, pose: Pose, screen: Screen): { x: number; y: number; scale: number } | null {
  const { right, up, back } = axes(pose.rotation[1], -pose.rotation[0]);
  const d: V3 = [point[0] - pose.position[0], point[1] - pose.position[1], point[2] - pose.position[2]];
  const along = (axis: V3): number => d[0] * axis[0] + d[1] * axis[1] + d[2] * axis[2];
  const depth = -along(back);
  if (depth < 0.05) return null;
  const scale = focalLength(screen, pose.fov) / depth;
  return { x: screen.width / 2 + along(right) * scale, y: screen.height / 2 - along(up) * scale, scale };
}

/** Where the line of sight through a point of the screen meets the ground at height `level`. null = it looks into the sky. */
export function groundAt(x: number, y: number, pose: Pose, screen: Screen, level = 0): V3 | null {
  const { right, up, back } = axes(pose.rotation[1], -pose.rotation[0]);
  const focal = focalLength(screen, pose.fov);
  const [a, b] = [(x - screen.width / 2) / focal, (screen.height / 2 - y) / focal];
  const ray = [0, 1, 2].map((i) => right[i]! * a + up[i]! * b - back[i]!) as V3;
  if (ray[1] > -1e-3) return null;
  const t = (level - pose.position[1]) / ray[1];
  return t <= 0 ? null : [pose.position[0] + ray[0] * t, level, pose.position[2] + ray[2] * t];
}

export interface Touchable {
  at: V3;
  /** Metres. */
  radius: number;
}
/** The smallest finger is still 44 points wide. */
const FINGER = 22;

/** Which thing was meant by a tap? The nearest one whose circle, or a finger's width around its middle, was hit. */
export function pick<T extends Touchable>(
  x: number,
  y: number,
  things: Iterable<T>,
  pose: Pose,
  screen: Screen,
): T | null {
  let best: T | null = null;
  let bestScore = 1;
  for (const thing of things) {
    const spot = project(thing.at, pose, screen);
    if (!spot) continue;
    const score = Math.hypot(spot.x - x, spot.y - y) / Math.max(FINGER, thing.radius * spot.scale);
    if (score < bestScore) [best, bestScore] = [thing, score];
  }
  return best;
}
