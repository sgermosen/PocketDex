/**
 * Nobody waits close to a cliff, a wall, a weir, on a bridge or on steps. Phones know circles in which nobody waits, and whoever may
 * stand somewhere asks them: Brumigos, visitors, wells and the gate. So an edge becomes a row of circles, and people still walk there.
 */
import type { QuietCircle, Vec2 } from '@game/core';
import { boxOf, distanceBetween, Grid, simplifyLine } from '../geometry.ts';
import type { Tile } from '../tile.ts';
import type { Edge } from './types.ts';

/** Metres by which an edge may move to save circles. */
const TOLERANCE_M = 1;
/** The middle of a circle is written down in whole metres. */
const ROUNDED_M = 0.71;
/** From one circle to the next, as a share of the distance to keep. Further apart they save little and take away more. */
const STEP = 1.2;

const radiusFor = (reach: number): number => Math.ceil(Math.hypot(reach, (reach * STEP) / 2) + TOLERANCE_M + ROUNDED_M);

/** All circles that touch the tile, also those whose middle lies in the one beside it. In whole metres. */
export function circlesAround(edges: readonly Edge[], { width, height }: Tile): QuietCircle[] {
  const circles = new Map<string, QuietCircle>();
  for (const { line, reach } of edges) {
    const r = radiusFor(reach);
    for (const p of beads(line, reach * STEP)) {
      const [x, y] = [Math.round(p.x) + 0, Math.round(p.y) + 0];
      if (Math.hypot(Math.max(0, -x, x - width), Math.max(0, -y, y - height)) >= r) continue;
      const key = `${x}:${y}`;
      if ((circles.get(key)?.r ?? 0) < r) circles.set(key, { x, y, r });
    }
  }
  return [...circles.values()];
}

/** Every corner of a line, and enough points in between. */
function* beads(line: readonly Vec2[], step: number): Generator<Vec2> {
  const corners = simplifyLine(line, TOLERANCE_M);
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
