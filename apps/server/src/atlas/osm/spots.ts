/** Finds the place where a child can really stand: next to a path, away from big roads, water and closed ground. */
import type { SpotKind, Vec2 } from '@game/core';
import { distanceBetween, distanceToSegment, Grid, nearestOnSegment } from '../geometry.ts';
import type { AreaIndex, LineIndex } from './areas.ts';
import { isInside } from './areas.ts';
import type { Area } from './types.ts';

export interface Candidate {
  k: SpotKind;
  p: Vec2;
  /** Outline of the park or the building, if it has one. */
  area?: Area;
}

export interface Surroundings {
  walkways: LineIndex;
  bigRoads: LineIndex;
  water: AreaIndex;
  buildings: AreaIndex;
  closed: AreaIndex;
}

/** The first ones win when two places are close to each other. */
const ORDER: readonly SpotKind[] = ['playground', 'library', 'museum', 'fountain', 'plaza', 'garden', 'sport', 'park'];
/** People walk everywhere on them, not only on paths. */
const OPEN_AIR: readonly SpotKind[] = ['plaza', 'playground'];
const NEXT_TO_PATH = 12;
/** How far the way to an entrance may be, for places without an outline and for big parks. */
const REACH = 45;
const REACH_INSIDE = 260;
const BIG_ROAD_DISTANCE = 15;
const APART = 25;
const APART_SAME_KIND = 70;

export function placeSpots(candidates: readonly Candidate[], around: Surroundings): Array<Vec2 & { k: SpotKind }> {
  const placed: Array<Vec2 & { k: SpotKind }> = [];
  const taken = new Grid<Vec2 & { k: SpotKind }>(APART_SAME_KIND);
  const sorted = [...candidates].sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k));
  for (const { k, p, area } of sorted) {
    const at = standingPlace(p, area, OPEN_AIR.includes(k) ? REACH : NEXT_TO_PATH, around);
    if (!at) continue;
    const box = { left: at.x - 70, right: at.x + 70, bottom: at.y - 70, top: at.y + 70 };
    const crowded = [...taken.near(box)].some((o) => distanceBetween(o, at) < (o.k === k ? APART_SAME_KIND : APART));
    if (crowded) continue;
    const spot = { x: at.x, y: at.y, k };
    placed.push(spot);
    taken.add({ left: at.x, right: at.x, bottom: at.y, top: at.y }, spot);
  }
  return placed;
}

function standingPlace(p: Vec2, area: Area | undefined, enough: number, around: Surroundings): Vec2 | undefined {
  const { walkways, bigRoads, water, buildings, closed } = around;
  if (closed.at(p)) return undefined;
  const isGood = (q: Vec2): boolean => {
    if (closed.at(q) || water.at(q) || buildings.at(q)) return false;
    for (const [a, b] of bigRoads.near(q, BIG_ROAD_DISTANCE)) {
      if (distanceToSegment(q.x, q.y, a, b) < BIG_ROAD_DISTANCE) return false;
    }
    return true;
  };
  const near = (radius: number): Array<Vec2 & { distance: number }> =>
    [...walkways.near(p, radius)].map(([a, b]) => nearestOnSegment(p, a, b)).sort((a, b) => a.distance - b.distance);
  const close = near(REACH);
  if (close[0] && close[0].distance <= enough && isGood(p)) return p;
  const inside = area ? near(REACH_INSIDE).find((q) => isInside(q, area) && isGood(q)) : undefined;
  return inside ?? close.find((q) => q.distance <= REACH && isGood(q)) ?? entrance(area, around, isGood);
}

/** The first good place on a path beside the outline, for parks without paths and houses set back from the street. */
function entrance(area: Area | undefined, { walkways }: Surroundings, isGood: (q: Vec2) => boolean): Vec2 | undefined {
  if (!area) return undefined;
  const found = area.outer.flatMap((p) =>
    [...walkways.near(p, REACH)].map(([a, b]) => nearestOnSegment(p, a, b)).filter((q) => q.distance <= REACH),
  );
  return found.sort((a, b) => a.distance - b.distance).find(isGood);
}
