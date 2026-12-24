/** Where somebody appears who comes to the player: walk-by creatures, guests of the trail, walk-by wells. */

import type { Vec2 } from '@game/core';
import { distance, Rng } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { GlobeMap } from '../types.ts';
import type { Ground } from './ground.ts';
import { groundOf, ROAD_HALF_M } from './ground.ts';
import { placesNear } from './places.ts';

const NEAR_M = 12;
const FAR_M = 28;
const TRIES = 48;
/** Two figures closer than this would stand inside each other. */
const APART_M = 7;
const SIDEWALK_M = 1.8;
const FORBIDDEN = 100;

/** 12-28 m from the player on walkable ground, on this side of a major road. The same seed finds the same place. */
export const personalPlace = (map: GlobeMap, player: Vec2, placeSeed: number): Vec2 =>
  placeAround(map, player, placeSeed, []);

/** Like personalPlace, but keeps away from everybody who is already there. */
export function placeAround(map: GlobeMap, player: Vec2, placeSeed: number, taken: readonly Vec2[]): Vec2 {
  const ground = groundOf(map);
  const rng = new Rng(placeSeed);
  const close = bestAround(ground, player, rng, taken, NEAR_M, FAR_M, TRIES);
  if (close) return close;
  // squeezed in by houses or water, or outside the globe: a longer way, but still no dangerous road
  const wide = bestAround(ground, player, rng, taken, NEAR_M, FAR_M * 2.5, TRIES * 3);
  if (wide) return wide;
  const known = placesNear(map, player, 2 * map.radiusM + hypot(player.x, player.y));
  return (known.find((p) => !ground.crossesMajor(player.x, player.y, p.pos.x, p.pos.y)) ?? known[0])?.pos ?? player;
}

function bestAround(
  ground: Ground,
  player: Vec2,
  rng: Rng,
  taken: readonly Vec2[],
  near: number,
  far: number,
  tries: number,
): Vec2 | null {
  let best: Vec2 | null = null;
  let lowest = FORBIDDEN;
  for (let i = 0; i < tries; i++) {
    const angle = rng.next() * Math.PI * 2;
    const d = rng.range(near + 1, far - 1);
    const whim = rng.next() * 2;
    const [x, y] = [player.x + Math.cos(angle) * d, player.y + Math.sin(angle) * d];
    for (const c of [
      toPublicGround(ground, x, y),
      { x, y, cost: ground.parks.inside(x, y) || !ground.map.attribution ? 1 : 6 },
    ]) {
      if (!c) continue;
      const away = hypot(c.x - player.x, c.y - player.y);
      if (away < near || away > far || c.cost + whim >= lowest || !ground.standable(c.x, c.y)) continue;
      const cost =
        c.cost + whim + wayCost(ground, player, c) + (taken.some((t) => distance(t, c) < APART_M) ? FORBIDDEN / 2 : 0);
      if (cost >= lowest) continue;
      lowest = cost;
      best = { x: c.x, y: c.y };
    }
  }
  return best;
}

/** The closest point on a footpath or beside a street. */
function toPublicGround(ground: Ground, x: number, y: number): (Vec2 & { cost: number }) | null {
  const road = ground.nearestRoad(x, y, 14, (c) => c !== 'major');
  if (!road) return null;
  if (road.c === 'path') return { x: road.x, y: road.y, cost: 0 };
  const side = (x - road.x) * -road.uy + (y - road.y) * road.ux < 0 ? -1 : 1;
  const off = (ROAD_HALF_M.street + SIDEWALK_M) * side;
  return { x: road.x - road.uy * off, y: road.y + road.ux * off, cost: 1.5 };
}

/** Houses and water in between mean a detour; a major road in between is out of the question. */
function wayCost(ground: Ground, from: Vec2, to: Vec2): number {
  const steps = Math.ceil(distance(from, to) / 2.5);
  let cost = 0;
  let blocked = false;
  for (let i = 1; i < steps; i++) {
    const [x, y] = [from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps];
    if (ground.onRoad(x, y, -0.5, (c) => c === 'major')) return FORBIDDEN;
    if (!cost && ground.onRoad(x, y, -0.5, (c) => c === 'street')) cost = 1.5;
    blocked ||= !ground.walkable(x, y) && hypot(x, y) < ground.radiusM;
  }
  return cost + (blocked ? 4 : 0);
}
