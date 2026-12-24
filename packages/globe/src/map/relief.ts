/**
 * How high everything is. The 3D models and the feet of the figures use the same numbers. Every profile is a list of
 * [distance to the border of the area (positive = inside), height], from outside to inside. All of them begin a little
 * below the flat ground, which is cut out under them: nothing ever lies in the same plane.
 */

import type { Vec2 } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { GlobeMap } from '../types.ts';
import type { Ground } from './ground.ts';
import { groundOf, ROAD_HALF_M } from './ground.ts';

export type Profile = ReadonlyArray<readonly [at: number, z: number]>;

export const STREET: Profile = [
  [-0.6, -0.12],
  [0, 0.2],
  [0.75, 0.2],
];
export const TRAIL: Profile = [
  [-0.4, -0.08],
  [0.25, 0.07],
];
export const GREEN: Profile = [
  [-0.45, -0.16],
  [0.25, 0.34],
  [1.1, 0.64],
  [2.6, 0.86],
  [5.2, 0.96],
];
export const SHORE: Profile = [
  [-1.4, -0.16],
  [-0.5, 0.1],
  [0.2, 0.02],
  [1.3, -0.55],
];
export const WATER_Z = -0.34;
/**
 * How far a cushion stays away from the kerb, from a path and from the water. So narrow that the two slopes meet above
 * the flat land: a thin strip of it would show as crumbs.
 */
export const STREET_GAP_M = 0.5;
export const TRAIL_GAP_M = 0.3;
export const WATER_GAP_M = 0.8;
export const TRAIL_HALF_M = ROAD_HALF_M.path + 0.1;
/** Every wishing well stands in the middle of a little round place. */
export const WELL_PLAZA_M = 3.7;
/** The raised edge of the island begins here. */
export const RIM_M = 7;

export function profileAt(profile: Profile, at: number): number {
  const first = profile[0]!;
  if (at <= first[0]) return first[1];
  for (let i = 1; i < profile.length; i++) {
    const [b, z] = profile[i]!;
    if (at > b) continue;
    const [a, y] = profile[i - 1]!;
    return y + ((z - y) * (at - a)) / (b - a);
  }
  return profile[profile.length - 1]![1];
}

/** Height of the ground at a point in metres, for figures, creatures, wells and props. */
export const heightAt = (map: GlobeMap, pos: Vec2): number => heightOn(groundOf(map), pos.x, pos.y);

function wellDistance({ wells }: Ground, x: number, y: number): number {
  let best = 9 + WELL_PLAZA_M;
  for (const w of wells) best = Math.min(best, hypot(w.x - x, w.y - y));
  return best;
}

export function heightOn(ground: Ground, x: number, y: number): number {
  const road = ground.nearestRoad(x, y, 12, (c) => c !== 'path');
  const major = ground.nearestRoad(x, y, 12, (c) => c === 'major');
  const street = Math.max(
    road ? ROAD_HALF_M[road.c] - road.distance : -9,
    major ? ROAD_HALF_M.major - major.distance : -9,
  );
  if (street > -0.3) return Math.max(0, profileAt(STREET, street));
  const path = ground.nearestRoad(x, y, 9, (c) => c === 'path');
  const trail = Math.max(path ? TRAIL_HALF_M - path.distance : -9, WELL_PLAZA_M - wellDistance(ground, x, y));
  if (trail > -0.2) return profileAt(TRAIL, trail);
  const { water, parks } = ground;
  if (water.inside(x, y)) return Math.max(WATER_Z, profileAt(SHORE, water.borderDistance(x, y, 3)));
  if (!parks.inside(x, y)) return 0;
  const inside = Math.min(
    parks.borderDistance(x, y, 6),
    -street - STREET_GAP_M,
    -trail - TRAIL_GAP_M,
    water.borderDistance(x, y, 8) - WATER_GAP_M,
  );
  return Math.max(0, profileAt(GREEN, inside));
}
