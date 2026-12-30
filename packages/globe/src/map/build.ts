/** From region packs to the map of one globe. */
import type { AtlasPack, Vec2 } from '@game/core';
import { atlasPacks, BALANCE } from '@game/core';
import { uniteRings } from '../geometry/union.ts';
import { settle } from '../placement.ts';
import type { GlobeMap, PlacedGlobe } from '../types.ts';
import { groundOf, WATER_CLEAR_M } from './ground.ts';
import type { Joined } from './join.ts';
import { joinPacks } from './join.ts';
import { inventMeadow } from './meadow.ts';
import { findPlaces } from './places.ts';

/** The place on Earth does not matter for the meadow; the salt only gives it a shape. */
const NOWHERE: PlacedGlobe = {
  center: { lat: 0, lng: 0 },
  radiusM: BALANCE.reach.defaultGlobeM,
  salt: 'TWlyYWJyaWxsYSBtZWFkbw',
};

/** With fewer places than this nobody would ever meet somebody: open sea, desert, or a pack without roads. */
const MIN_PLACES = 8;

function finish(globe: PlacedGlobe, joined: Joined, openLand = false): GlobeMap {
  const { spots, ...shapes } = joined;
  const map: GlobeMap = { globe, radiusM: globe.radiusM, ...shapes, places: [] };
  map.places = findPlaces(groundOf(map), spots, openLand);
  return map;
}

/** Cuts the region packs around the globe. Same globe and same packs = exactly the same map on every phone. */
export function buildGlobeMap(globe: PlacedGlobe, packs: AtlasPack[]): GlobeMap {
  const settled = settle(globe);
  // the order in which the packs were downloaded must not matter
  const sorted = [...packs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const joined = joinPacks(settled, sorted);
  const map = finish(settled, joined);
  return map.places.length >= MIN_PLACES ? map : emptyGlobeMap(settled);
}

/** No map: a calm meadow with paths, a pond and little woods. Without a globe it is the same one for everybody. */
export function emptyGlobeMap(globe: PlacedGlobe = NOWHERE): GlobeMap {
  const settled = settle(globe);
  const joined = inventMeadow(settled);
  const unite = { radiusM: settled.radiusM, stepM: 2, closeM: 0, minAreaM2: 40 };
  return finish(
    settled,
    { ...joined, parks: uniteRings(joined.parks, unite), water: uniteRings(joined.water, unite) },
    true,
  );
}

/** Ids of the region packs that this globe needs. */
export const packsFor = (globe: PlacedGlobe): string[] => {
  const { center, radiusM } = settle(globe);
  return atlasPacks(center, radiusM);
};

export const walkable = (map: GlobeMap, pos: Vec2): boolean => groundOf(map).walkable(pos.x, pos.y);

/**
 * For everything that children run to, such as the gate: a few big steps away from water, and not where a place is not safe. Creatures
 * and wells keep away by themselves.
 */
export function isDry(map: GlobeMap, { x, y }: Vec2): boolean {
  const ground = groundOf(map);
  const { water } = ground;
  return !ground.isQuiet(x, y) && !water.inside(x, y) && water.borderDistance(x, y, WATER_CLEAR_M) >= WATER_CLEAR_M;
}
