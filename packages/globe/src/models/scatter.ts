/**
 * Where trees and the decoration of the globe may stand. The map is divided into small cells; every cell belongs to
 * either a tree or a prop, so they never stand inside each other. The same cells for the same globe on every phone.
 */
import type { Vec2 } from '@game/core';
import type { Ground } from '../map/ground.ts';
import { Rng, hash32 } from '@game/core';
import { ROAD_HALF_M } from '../map/ground.ts';
import { placesNear } from '../map/places.ts';

export type Site = 'green' | 'pavement' | 'garden';

export interface Spot extends Vec2 {
  site: Site;
  /** 0-1: decides what stands here. */
  roll: number;
  seed: number;
}

/** One spot in every cell of this size: also the smallest distance on average. */
const CELL_M: Record<Site, number> = { green: 9.5, pavement: 15, garden: 24 };
/** Creatures, wells and children need room. */
const PLACE_FREE_M = 4.5;

export function spotsIn(ground: Ground, x0: number, y0: number, size: number, site: Site): Spot[] {
  const { map } = ground;
  const cell = CELL_M[site];
  const out: Spot[] = [];
  const seed = hash32(map.globe.salt, 'spot', site);
  for (let j = Math.floor(y0 / cell); j * cell < y0 + size; j++) {
    for (let i = Math.floor(x0 / cell); i * cell < x0 + size; i++) {
      const rng = new Rng(hash32(seed, i, j));
      let [x, y] = [(i + rng.range(0.18, 0.82)) * cell, (j + rng.range(0.18, 0.82)) * cell];
      const roll = rng.next();
      if (site === 'pavement') {
        const road = ground.nearestRoad(x, y, cell * 0.8, (c) => c !== 'path');
        if (!road) continue;
        const side = (x - road.x) * -road.uy + (y - road.y) * road.ux < 0 ? -1 : 1;
        const off = (ROAD_HALF_M[road.c] + 1.25) * side;
        [x, y] = [road.x - road.uy * off, road.y + road.ux * off];
      }
      if (x < x0 || x >= x0 + size || y < y0 || y >= y0 + size || !isFree(ground, x, y, site)) continue;
      out.push({ x, y, site, roll, seed: rng.int(0, 2 ** 31) });
    }
  }
  return out;
}

function isFree(ground: Ground, x: number, y: number, site: Site): boolean {
  if (Math.hypot(x, y) > ground.radiusM - 11 || ground.inHouse(x, y, site === 'green' ? 2 : 1.3)) return false;
  if (ground.water.inside(x, y) || ground.water.borderDistance(x, y, 2.5) < 2.5) return false;
  if (ground.onRoad(x, y, site === 'pavement' ? 0.7 : 2.2, () => true)) return false;
  const inPark = ground.parks.inside(x, y);
  if ((site === 'green') !== inPark) return false;
  if (inPark && ground.parks.borderDistance(x, y, 2.5) < 2.5) return false;
  return placesNear(ground.map, { x, y }, PLACE_FREE_M).length === 0;
}
