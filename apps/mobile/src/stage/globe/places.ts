/**
 * Where the lantern of home and the gate stand: next to the middle of the globe, never on a street, and away from water and steep
 * edges: children run to them. Pure.
 */
import type { Vec2 } from '@game/core';
import type { GlobeMap } from '@game/globe';
import { isDry, walkable } from '@game/globe';

/** A free round place is needed: this many metres around it have to be walkable as well. */
const ROOM_M = 3;
const RINGS = 14;
const STEP_M = 5;
/** Dry ground is worth more than free room on all sides. */
const DRY = 10;

export function homePlace(map: GlobeMap, from: Vec2 = { x: 0, y: 0 }, room = ROOM_M): Vec2 {
  const free = (x: number, y: number): number => {
    let score = 0;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      if (walkable(map, { x: x + Math.cos(a) * room, y: y + Math.sin(a) * room })) score++;
    }
    if (!walkable(map, { x, y })) return -1;
    return isDry(map, { x, y }) ? score + DRY : score;
  };
  let best = { x: from.x, y: from.y };
  let bestScore = -1;
  for (let ring = 0; ring < RINGS; ring++) {
    const many = ring === 0 ? 1 : 6 * ring;
    for (let i = 0; i < many; i++) {
      const a = (i / many) * Math.PI * 2 + ring;
      const [x, y] = [from.x + Math.cos(a) * ring * STEP_M, from.y + Math.sin(a) * ring * STEP_M];
      const score = free(x, y);
      if (score > bestScore) [best, bestScore] = [{ x, y }, score];
    }
    if (bestScore === 6 + DRY) break;
  }
  return best;
}

/** Metres from the lantern to the gate. The first one with a good place wins: between a wall and a canal it takes a few steps more. */
const TO_GATE_M = [9, 12, 15, 18];

/** The gate stands a few steps from the lantern and looks to it. */
export function gatePlace(map: GlobeMap, home: Vec2): { pos: Vec2; yaw: number } {
  const around = (away: number): Vec2[] =>
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return { x: home.x + Math.sin(a) * away, y: home.y - Math.cos(a) * away };
    });
  const isFree = (spot: Vec2): boolean =>
    [0, 1, 2, 3].every((i) => walkable(map, { x: spot.x + [2.6, -2.6, 0, 0][i]!, y: spot.y + [0, 0, 2.6, -2.6][i]! }));
  let pos: Vec2 | undefined;
  for (const away of TO_GATE_M) {
    const dry = around(away).filter((spot) => isDry(map, spot) && walkable(map, spot));
    pos ??= dry.find(isFree) ?? dry[0];
  }
  const closest = around(TO_GATE_M[0]!);
  pos ??= closest.find((spot) => walkable(map, spot)) ?? closest[0]!;
  // the front of a model looks to the south
  return { pos, yaw: (Math.atan2(home.x - pos.x, -(home.y - pos.y)) * 180) / Math.PI };
}
