/** Where somebody appears who comes to the player: walk-by creatures, guests of the trail, walk-by wells. */

import type { Vec2 } from '@game/core';
import { BALANCE, distance, Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { GlobeMap } from '../types.ts';
import type { Ground } from './ground.ts';
import { groundOf, ROAD_HALF_M, SIDEWALK_M } from './ground.ts';
import { placesNear } from './places.ts';

const NEAR_M = 12;
const FAR_M = 28;
const TRIES = 48;
/** Two figures closer than this would stand inside each other. */
const APART_M = 7;
const FORBIDDEN = 100;
/** Somebody else stands there already. */
const CROWDED = FORBIDDEN / 2;
/** For every step of the way through a quiet place. As much as the whole whim, so that it decides. */
const QUIET_STEP = 2;

/**
 * First close by, then a longer way for whoever is squeezed in by houses or water, or stands in a garden. Only far away from
 * every street and park, on the beach or in the middle of a field, somebody comes to where the family already is.
 */
const SEARCHES: ReadonlyArray<readonly [farM: number, tries: number, anywhere: boolean]> = [
  [FAR_M, TRIES, false],
  // still close enough to say hello from here
  [BALANCE.reach.interactM, TRIES * 2, false],
  [FAR_M * 2.5, TRIES * 3, false],
  [FAR_M, TRIES, true],
];

interface Found {
  pos: Vec2;
  cost: number;
}

/** 12-28 m from the player on public ground, on this side of a major road. The same seed finds the same place. */
export const personalPlace = (map: GlobeMap, player: Vec2, placeSeed: number): Vec2 =>
  placeAround(map, player, placeSeed, []);

/** Like personalPlace, but keeps away from everybody who is already there. */
export function placeAround(map: GlobeMap, player: Vec2, placeSeed: number, taken: readonly Vec2[]): Vec2 {
  const ground = groundOf(map);
  const rng = new Rng(placeSeed);
  let best: Found | null = null;
  for (const [far, tries, anywhere] of SEARCHES) {
    const found = bestAround(ground, player, rng, taken, far, tries, anywhere);
    if (found && found.cost < CROWDED) return found.pos;
    if (found && found.cost < (best?.cost ?? FORBIDDEN)) best = found;
  }
  if (best) return best.pos;
  const known = placesNear(map, player, 2 * map.radiusM + hypot(player.x, player.y));
  return (known.find((p) => !ground.crossesMajor(player.x, player.y, p.pos.x, p.pos.y)) ?? known[0])?.pos ?? player;
}

function bestAround(
  ground: Ground,
  player: Vec2,
  rng: Rng,
  taken: readonly Vec2[],
  far: number,
  tries: number,
  anywhere: boolean,
): Found | null {
  let best: Found | null = null;
  let lowest = FORBIDDEN;
  for (let i = 0; i < tries; i++) {
    const angle = rng.next() * Math.PI * 2;
    const d = rng.range(NEAR_M + 1, far - 1);
    const whim = rng.next() * 2;
    const [x, y] = [player.x + Math.cos(angle) * d, player.y + Math.sin(angle) * d];
    const green = ground.openLand || ground.parks.inside(x, y);
    for (const c of [toPublicGround(ground, x, y), green || anywhere ? { x, y, cost: green ? 1 : 6 } : null]) {
      if (!c) continue;
      const away = hypot(c.x - player.x, c.y - player.y);
      if (away < NEAR_M || away > far || c.cost + whim >= lowest || !ground.standable(c.x, c.y)) continue;
      const cost =
        c.cost + whim + wayCost(ground, player, c) + (taken.some((t) => distance(t, c) < APART_M) ? CROWDED : 0);
      if (cost >= lowest) continue;
      lowest = cost;
      best = { pos: { x: c.x, y: c.y }, cost };
    }
  }
  return best;
}

/** The closest point on a footpath or beside a street. */
export function toPublicGround(ground: Ground, x: number, y: number): (Vec2 & { cost: number }) | null {
  const road = ground.nearestRoad(x, y, 14, (c) => c !== 'major');
  if (!road) return null;
  if (road.c === 'path') return { x: road.x, y: road.y, cost: 0 };
  const side = (x - road.x) * -road.uy + (y - road.y) * road.ux < 0 ? -1 : 1;
  const off = (ROAD_HALF_M.street + SIDEWALK_M) * side;
  return { x: road.x - road.uy * off, y: road.y + road.ux * off, cost: 1.5 };
}

/**
 * Houses and water in between mean a detour; a major road in between is out of the question. A child runs straight to whoever it sees, and a
 * quiet place may be the edge of a cliff: whoever stands beside it meets somebody on this side, where the way out of it is shorter.
 */
function wayCost(ground: Ground, from: Vec2, to: Vec2): number {
  const steps = Math.ceil(distance(from, to) / 2.5);
  let cost = 0;
  let street = false;
  let blocked = false;
  // whoever is just crossing a big road may go on to both of its sides
  let crossing = ground.onRoad(from.x, from.y, -0.5, (c) => c === 'major');
  for (let i = 1; i < steps; i++) {
    const [x, y] = [from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps];
    if (!ground.onRoad(x, y, -0.5, (c) => c === 'major')) crossing = false;
    else if (!crossing) return FORBIDDEN;
    street ||= ground.onRoad(x, y, -0.5, (c) => c === 'street');
    if (ground.isQuiet(x, y)) cost += QUIET_STEP;
    blocked ||= !ground.walkable(x, y) && hypot(x, y) < ground.radiusM;
  }
  return cost + (street ? 1.5 : 0) + (blocked ? 4 : 0);
}
