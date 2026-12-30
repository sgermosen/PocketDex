/**
 * Nobody waits close to a cliff, a wall, a weir, on a bridge or on steps. Phones know circles in which nobody waits, and whoever may
 * stand somewhere asks them: Brumigos, visitors, wells and the gate. So an edge becomes a row of circles, and people still walk there.
 */
import type { QuietCircle, Vec2 } from '@game/core';
import type { Box } from '../geometry.ts';
import { boxOf, distanceBetween, distanceToRing, Grid, sharedBox, simplifyLine } from '../geometry.ts';
import type { Tile } from '../tile.ts';
import { isInside } from './areas.ts';
import type { Edge, Hazard } from './types.ts';

/** Metres by which an edge may move to save circles. */
export const EDGE_TOLERANCE_M = 1;
/** The middle of a circle is written down in whole metres. */
const ROUNDED_M = 0.71;
/** From one circle to the next, as a share of the distance to keep. Further apart they save little and take away more. */
const STEP = 1.2;

const radiusFor = (reach: number): number =>
  Math.ceil(Math.hypot(reach, (reach * STEP) / 2) + EDGE_TOLERANCE_M + ROUNDED_M);

/** All circles that touch the tile, also those whose middle lies in the one beside it. In whole metres. */
export function circlesAround(
  { edges, hazards }: { edges: readonly Edge[]; hazards: readonly Hazard[] },
  { width, height }: Tile,
): QuietCircle[] {
  const circles = new Map<string, QuietCircle>();
  const add = (p: Vec2, r: number): void => {
    const [x, y] = [Math.round(p.x) + 0, Math.round(p.y) + 0];
    if (Math.hypot(Math.max(0, -x, x - width), Math.max(0, -y, y - height)) >= r) return;
    const key = `${x}:${y}`;
    if ((circles.get(key)?.r ?? 0) < r) circles.set(key, { x, y, r });
  };
  for (const { line, reach } of edges) for (const p of beads(line, reach * STEP)) add(p, radiusFor(reach));
  for (const hazard of hazards) for (const { x, y, r } of filling(hazard)) add({ x, y }, r);
  return [...circles.values()];
}

/** Whatever the circles along the border leave free inside of an area: big ones in the middle, small ones beside the border. */
function* filling({ area, reach }: Hazard): Generator<QuietCircle> {
  const rings = [area.outer, ...area.holes];
  const box = boxOf(area.outer);
  // so small that the middle of a square always lies inside when the border does not already protect all of it
  const smallest = (reach - EDGE_TOLERANCE_M) * Math.SQRT2;
  const wanted = Math.max(box.right - box.left, box.top - box.bottom);
  function* squares(left: number, bottom: number, size: number): Generator<QuietCircle> {
    const square: Box = { left, bottom, right: left + size, top: bottom + size };
    if (!sharedBox(square, box)) return;
    const middle = { x: left + size / 2, y: bottom + size / 2 };
    const corner = size * Math.SQRT1_2;
    const isIn = isInside(middle, area);
    const isWhole = Math.min(...rings.map((ring) => distanceToRing(middle, ring))) >= corner;
    if (isWhole || size <= smallest) {
      if (isIn) yield { ...middle, r: Math.ceil(corner + ROUNDED_M) };
      return;
    }
    const half = size / 2;
    for (const x of [left, left + half]) for (const y of [bottom, bottom + half]) yield* squares(x, y, half);
  }
  yield* squares(box.left, box.bottom, smallest * 2 ** Math.max(0, Math.ceil(Math.log2(wanted / smallest))));
}

/** Every corner of a line, and enough points in between. */
function* beads(line: readonly Vec2[], step: number): Generator<Vec2> {
  const corners = simplifyLine(line, EDGE_TOLERANCE_M);
  for (const [i, b] of corners.entries()) {
    const a = corners[i - 1] ?? b;
    const count = Math.ceil(distanceBetween(a, b) / step);
    for (let k = 1; k < count; k++) yield { x: a.x + ((b.x - a.x) * k) / count, y: a.y + ((b.y - a.y) * k) / count };
    yield b;
  }
}

/** Is a place in one of the circles? */
export function insideOf(circles: readonly QuietCircle[]): (p: Vec2) => boolean {
  const grid = new Grid<QuietCircle>(40);
  for (const circle of circles) grid.add(boxOf([circle], circle.r), circle);
  return (p) => [...grid.near(boxOf([p]))].some((circle) => distanceBetween(p, circle) < circle.r);
}
