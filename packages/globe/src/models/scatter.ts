/**
 * Where trees and the decoration of the globe may stand. The map is divided into small cells; every cell belongs to
 * either a tree or a prop, so they never stand inside each other. The same cells for the same globe on every phone.
 */

import type { Vec2 } from '@game/core';
import { hash32, Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { Ground } from '../map/ground.ts';
import { ROAD_HALF_M } from '../map/ground.ts';
import { placesNear } from '../map/places.ts';
import { Noise } from './noise.ts';

/** In a park, next to a street, or on the land between houses. In the invented meadow: anywhere, or next to a path. */
export type Site = 'green' | 'pavement' | 'garden';

export interface Spot extends Vec2 {
  site: Site;
  /** 0-1: decides what stands here. */
  roll: number;
  seed: number;
  /** Middle of the street beside it, only on the pavement. */
  street?: Vec2;
}

/** One spot at most in every cell of this size. */
export const CELL_M: Record<Site, number> = { green: 10, pavement: 15, garden: 15 };
/** Creatures, wells and children need room. */
const PLACE_FREE_M = 4.5;
/** From the kerb to whatever stands beside a street. */
export const KERB_M = 1.3;
/** Nothing stands on the raised edge of the island. */
const RIM_FREE_M = 11;
/** Open meadow and loose groves take turns about every so many metres. */
const GROVE_M = 60;

export function* spotsIn(ground: Ground, x0: number, y0: number, size: number, site: Site): Generator<Spot> {
  const { openLand } = ground;
  if (openLand && site === 'garden') return;
  const cell = CELL_M[site];
  const seed = hash32(ground.map.globe.salt, 'spot', site);
  const groves = new Noise(seed + 1, GROVE_M);
  for (let j = Math.floor(y0 / cell); j * cell < y0 + size; j++) {
    for (let i = Math.floor(x0 / cell); i * cell < x0 + size; i++) {
      const rng = new Rng(hash32(seed, i, j));
      let [x, y] = [(i + rng.range(0.18, 0.82)) * cell, (j + rng.range(0.18, 0.82)) * cell];
      const roll = rng.next();
      const road = site === 'pavement' ? ground.nearestRoad(x, y, cell * 0.8, (c) => openLand || c !== 'path') : null;
      if (site === 'pavement') {
        if (!road) continue;
        const side = (x - road.x) * -road.uy + (y - road.y) * road.ux < 0 ? -1 : 1;
        const off = (ROAD_HALF_M[road.c] + KERB_M) * side;
        [x, y] = [road.x - road.uy * off, road.y + road.ux * off];
      }
      if (x < x0 || x >= x0 + size || y < y0 || y >= y0 + size || !mayStand(ground, x, y, site)) continue;
      const thin = openLand && site === 'green' && !ground.parks.inside(x, y);
      if (thin && rng.next() > 0.4 + 0.45 * groves.at(x, y)) continue;
      yield { x, y, site, roll, seed: rng.int(0, 2 ** 31), ...(road ? { street: { x: road.x, y: road.y } } : {}) };
    }
  }
}

/** Is this ground for trees and things? Nobody stands in a house, on a way, in the water or where a creature may wait. */
export function mayStand(ground: Ground, x: number, y: number, site: Site): boolean {
  if (hypot(x, y) > ground.radiusM - RIM_FREE_M || ground.water.inside(x, y)) return false;
  const inPark = ground.parks.inside(x, y);
  if (site === 'green' ? !inPark && !ground.openLand : inPark) return false;
  if (inPark && ground.parks.borderDistance(x, y, 2.5) < 2.5) return false;
  if (ground.water.borderDistance(x, y, 2.5) < 2.5) return false;
  if (ground.onRoad(x, y, site === 'pavement' ? 0.7 : 2.2, () => true)) return false;
  if (ground.inHouse(x, y, site === 'garden' ? 2.6 : 1.6)) return false;
  return placesNear(ground.map, { x, y }, PLACE_FREE_M).length === 0;
}
