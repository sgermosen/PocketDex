/** Where in a real room somebody can stand. Metres and degrees, y = up. No engine, no React, and nothing in here may be written into a log. */
import type { Pose2 } from '../actors/pilot.ts';
import type { V3 } from '../math.ts';
import { clamp } from '../math.ts';

/** What the engine tells about a surface that it has found. */
export interface FoundAnchor {
  anchorId: string;
  type?: string;
  position: number[];
  /** Counts from `position` and is turned with the surface. */
  center?: number[];
  rotation: number[];
  width?: number;
  height?: number;
  alignment?: string;
}
/** A flat piece of floor or table. */
export interface Plane {
  id: string;
  middle: V3;
  /** Directions of its two edges on the ground, one metre long. */
  along: readonly [x: number, z: number];
  across: readonly [x: number, z: number];
  /** Metres along these two. */
  size: readonly [number, number];
}
export interface Eye {
  position: V3;
  forward: V3;
}
/** A place for somebody: its feet, and the turn with which +z looks at the phone. */
export interface Spot {
  position: V3;
  yaw: number;
}

const FLAT = new Set(['Horizontal', 'HorizontalUpward']);

/** Turns a direction as the engine does: first around x, then y, then z. */
function turned([x, y, z]: V3, degrees: readonly number[]): V3 {
  const [a = 0, b = 0, c = 0] = degrees.map((d) => (d * Math.PI) / 180);
  const [y1, z1] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  const [x2, z2] = [x * Math.cos(b) + z1 * Math.sin(b), -x * Math.sin(b) + z1 * Math.cos(b)];
  return [x2 * Math.cos(c) - y1 * Math.sin(c), x2 * Math.sin(c) + y1 * Math.cos(c), z2];
}
const flat = ([x, , z]: V3): readonly [number, number] => {
  const long = Math.hypot(x, z) || 1;
  return [x / long, z / long];
};

/** null = a wall, a ceiling, or something that is no surface at all. */
export function planeOf(anchor: FoundAnchor): Plane | null {
  const { anchorId, type = 'plane', alignment = '', rotation, position, center = [0, 0, 0] } = anchor;
  if (type !== 'plane' || !FLAT.has(alignment)) return null;
  const { width = 0, height = 0 } = anchor;
  if (!(width > 0 && height > 0)) return null;
  const off = turned([center[0] ?? 0, center[1] ?? 0, center[2] ?? 0], rotation);
  return {
    id: anchorId,
    middle: [(position[0] ?? 0) + off[0], (position[1] ?? 0) + off[1], (position[2] ?? 0) + off[2]],
    along: flat(turned([1, 0, 0], rotation)),
    across: flat(turned([0, 0, 1], rotation)),
    size: [width, height],
  };
}

export interface SpotWish {
  /** Nearest and furthest from the phone, along the floor. */
  near: number;
  far: number;
  /** Here, when the phone looks over the floor into the distance, or down at its own feet. */
  wish: number;
  /** Free floor that it needs, as wide as long. */
  space: number;
}

/** A surface must lie this far below the phone: nobody stands on a shelf in front of a nose. */
const BELOW_EYES = 0.25;
/** Degrees next to the middle of the picture in which somebody is still whole in it: an upright phone sees 17 to each side. */
const IN_SIGHT = 12;
const degrees = (rad: number): number => (rad * 180) / Math.PI;

/** The place of this plane that is nearest to a point, with room for somebody. null = too small. */
function onto(plane: Plane, x: number, z: number, space: number): readonly [number, number] | null {
  const [long, wide] = plane.size;
  if (long < space || wide < space) return null;
  const [dx, dz] = [x - plane.middle[0], z - plane.middle[2]];
  const u = clamp(dx * plane.along[0] + dz * plane.along[1], (space - long) / 2, (long - space) / 2);
  const v = clamp(dx * plane.across[0] + dz * plane.across[1], (space - wide) / 2, (wide - space) / 2);
  return [
    plane.middle[0] + plane.along[0] * u + plane.across[0] * v,
    plane.middle[2] + plane.along[1] * u + plane.across[1] * v,
  ];
}

/** Where the middle of the picture meets a flat surface. The table in front of the floor wins, because one sees it first. */
export function spotFor(planes: Iterable<Plane>, eye: Eye, { near, far, wish, space }: SpotWish): Spot | null {
  const [ex, ey, ez] = eye.position;
  const level = Math.hypot(eye.forward[0], eye.forward[2]);
  // straight down: the phone lies on the table, and nobody knows where "in front" is
  if (level < 0.05) return null;
  const [fx, fz] = [eye.forward[0] / level, eye.forward[2] / level];
  let best: { spot: Spot; off: number; away: number } | null = null;
  for (const plane of planes) {
    const below = ey - plane.middle[1];
    if (below < BELOW_EYES) continue;
    const down = -eye.forward[1] / level;
    const hit = down > 0.01 ? below / down : Number.POSITIVE_INFINITY;
    const away = hit >= near && hit <= far ? hit : wish;
    const place = onto(plane, ex + fx * away, ez + fz * away, space);
    if (!place) continue;
    const [dx, dz] = [place[0] - ex, place[1] - ez];
    const distance = Math.hypot(dx, dz);
    if (distance < near || distance > far) continue;
    const off = degrees(Math.acos(clamp((dx * fx + dz * fz) / distance, -1, 1)));
    if (off > IN_SIGHT) continue;
    const spot: Spot = { position: [place[0], plane.middle[1], place[1]], yaw: degrees(Math.atan2(-dx, -dz)) };
    // what lies exactly in the middle comes first, then what is nearest to the eye
    const steps = Math.floor(off / 6);
    const before = best && Math.floor(best.off / 6);
    const nearer = best !== null && Math.hypot(distance, below) < best.away;
    if (best === null || before === null || steps < before || (steps === before && nearer))
      best = { spot, off, away: Math.hypot(distance, below) };
  }
  return best?.spot ?? null;
}

/** A table begins this far above the lowest surface that the phone knows. */
const TABLE_M = 0.3;
/** Its foot is wider than its glass. On a small table it may look over the edge by the width of a finger. */
const GLOBE_SPACE: readonly number[] = [0.48, 0.4];
export interface TableSpot {
  spot: Spot;
  /** false = the carpet, or a table that the phone cannot tell from it yet. */
  raised: boolean;
}
/** Where the globe of the family can stand: on a table if there is one, but the carpet is fine as well. */
export function tableFor(planes: Iterable<Plane>, eye: Eye): TableSpot | null {
  const all = [...planes];
  const lowest = Math.min(...all.map(({ middle }) => middle[1]));
  const raised = all.filter(({ middle }) => middle[1] - lowest >= TABLE_M);
  for (const some of [raised, all])
    for (const space of GLOBE_SPACE) {
      const spot = spotFor(some, eye, { near: 0.5, far: 2, wish: 0.9, space });
      if (spot) return { spot, raised: some === raised };
    }
  return null;
}

/** A point of the room, seen from the place: how far to its right and towards the phone. */
export function fromPlace({ position, yaw }: Spot, [x, , z]: V3): { x: number; z: number } {
  const a = (yaw * Math.PI) / 180;
  const [dx, dz] = [x - position[0], z - position[2]];
  return { x: dx * Math.cos(a) - dz * Math.sin(a), z: dx * Math.sin(a) + dz * Math.cos(a) };
}

/** How near somebody comes in the air for its great moment, and how far above the middle of the picture. Nobody runs into the phone. */
const NEAR = 0.62;
const NEAREST_M = 1;
const ABOVE = (9 * Math.PI) / 180;
const HIGHEST_M = 0.9;
/**
 * A friend in its true size is small on a carpet two metres away. Where it floats so that a family sees it large, above the card that comes
 * then. Both places are seen from the spot; the phone's `y` is its height above the floor.
 */
export function floatTo(
  friend: { x: number; z: number },
  phone: { x: number; y: number; z: number },
  height: number,
): V3 {
  const away = Math.hypot(phone.x - friend.x, phone.z - friend.z);
  const near = Math.min(away, Math.max(NEAREST_M, away * NEAR));
  const middle = height / 2;
  const down = Math.atan2(phone.y - middle, away) - ABOVE;
  const up = clamp(phone.y - near * Math.tan(down) - middle, 0.05, HIGHEST_M);
  const share = away > 0.01 ? 1 - near / away : 0;
  return [friend.x + (phone.x - friend.x) * share, up, friend.z + (phone.z - friend.z) * share];
}

/** Friends stand this far from each other when there is room. */
const GAP = 0.12;
/** Metres that an upright phone sees from left to right, one metre away. A little less, for the edge. */
const PICTURE = 0.54;
/**
 * Friends side by side on an arc around the phone, all looking at it. `away` = metres from the phone to the middle one. When they are too
 * wide for the picture they move together as people do for a photo: the outer ones a step back, behind the shoulders of the middle one.
 */
export function arcOf(widths: readonly number[], away: number): Pose2[] {
  const between = Math.max(1, widths.length - 1);
  const sum = widths.reduce((all, width) => all + width, 0);
  const gap = clamp((away * PICTURE - sum) / between, -0.35 * Math.min(...widths, 1), GAP);
  const middle = (widths.length - 1) / 2;
  let from = -(sum + gap * (widths.length - 1)) / 2;
  return widths.map((width, i) => {
    const angle = (from + width / 2) / away;
    from += width + gap;
    const far = away + (gap < 0 && widths.length > 2 && i !== middle ? 0.3 - gap : 0);
    return { x: Math.sin(angle) * far, z: away - Math.cos(angle) * far, yaw: -degrees(angle) };
  });
}
