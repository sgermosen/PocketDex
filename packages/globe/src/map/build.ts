/** From region packs to the map of one globe. */
import type { AtlasPack, Vec2 } from '@game/core';
import { atlasPacks, BALANCE } from '@game/core';
import { uniteSteps } from '../geometry/union.ts';
import { settle } from '../placement.ts';
import type { Steps } from '../steps.ts';
import { finish } from '../steps.ts';
import type { GlobeMap, PlacedGlobe } from '../types.ts';
import { groundOf, groundSteps, WATER_CLEAR_M } from './ground.ts';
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

function* settleIn(globe: PlacedGlobe, joined: Joined, openLand = false): Steps<GlobeMap> {
  const { spots, ...shapes } = joined;
  const map: GlobeMap = { globe, radiusM: globe.radiusM, ...shapes, places: [] };
  map.places = yield* findPlaces(yield* groundSteps(map), spots, openLand);
  return map;
}

/** Cuts the region packs around the globe. Same globe and same packs = exactly the same map on every phone. */
export const buildGlobeMap = (globe: PlacedGlobe, packs: readonly AtlasPack[]): GlobeMap =>
  finish(globeMapSteps(globe, packs));

/** The same with pauses: a globe of two kilometres takes an old phone several seconds. */
export function* globeMapSteps(globe: PlacedGlobe, packs: readonly AtlasPack[]): Steps<GlobeMap> {
  const settled = settle(globe);
  // the order in which the packs were downloaded must not matter
  const sorted = [...packs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const joined = yield* joinPacks(settled, sorted);
  const map = yield* settleIn(settled, joined);
  return map.places.length >= MIN_PLACES ? map : yield* meadowSteps(settled);
}

/** No map: a calm meadow with paths, a pond and little woods. Without a globe it is the same one for everybody. */
export const emptyGlobeMap = (globe: PlacedGlobe = NOWHERE): GlobeMap => finish(meadowSteps(globe));

/** The same with pauses. */
export function* meadowSteps(globe: PlacedGlobe = NOWHERE): Steps<GlobeMap> {
  const settled = settle(globe);
  const joined = inventMeadow(settled);
  yield;
  const unite = { radiusM: settled.radiusM, stepM: 2, closeM: 0, minAreaM2: 40 };
  const parks = yield* uniteSteps(joined.parks, unite);
  const water = yield* uniteSteps(joined.water, unite);
  return yield* settleIn(settled, { ...joined, parks, water }, true);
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
