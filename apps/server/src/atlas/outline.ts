/**
 * The outline of a country, and the squares of the map in it. Geofabrik offers such a file beside every extract:
 * https://wiki.openstreetmap.org/wiki/Osmosis/Polygon_Filter_File_Format
 */
import type { Vec2 } from '@game/core';
import { PlainError } from '../lib/plain-error.ts';
import { boxOf, clipRing, signedArea } from './geometry.ts';
import { MARGIN_M } from './osm/query.ts';
import type { Tile } from './tile.ts';
import { boundsOf, TILES, tileAt } from './tile.ts';

interface Ring {
  hole: boolean;
  /** In degrees: x is the longitude, y the latitude. */
  points: Vec2[];
}
export interface Outline {
  name: string;
  rings: readonly Ring[];
}

export function readOutline(text: string): Outline {
  const lines = text
    .split('\n')
    .map((line, i) => ({ words: line.trim(), number: i + 1 }))
    .filter(({ words }) => words);
  const broken = (number: number, why: string) => new PlainError(`Line ${number} of the outline: ${why}`);
  const rings: Ring[] = [];
  let ring: Ring | null = null;
  for (const { words, number } of lines.slice(1)) {
    if (words === 'END') {
      if (!ring) return { name: lines[0]!.words, rings };
      if (ring.points.length < 3) throw broken(number, 'a ring has at least three points');
      rings.push(ring);
      ring = null;
    } else if (!ring) {
      ring = { hole: words.startsWith('!'), points: [] };
    } else {
      const [x = Number.NaN, y = Number.NaN, ...more] = words.split(/\s+/).map(Number);
      if (more.length || !(Math.abs(x) <= 180 && Math.abs(y) <= 90))
        throw broken(number, `"${words}" is not a point. Expected are two numbers, the longitude first`);
      ring.points.push({ x, y });
    }
  }
  throw broken(lines.at(-1)?.number ?? 1, 'the file ends too early. Behind the last ring stands one more END');
}

export interface Squares {
  /** Everything that a question for them can bring lies in the outline. */
  inside: Tile[];
  /** The outline cuts them, or they lie beside such a square. */
  edge: Tile[];
}

/** Share of a square that may get lost in rounding. */
const TOLERANCE = 1e-6;
const AROUND = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => [dx, dy] as const));

export function squaresOf({ rings }: Outline): Squares {
  const inside: Tile[] = [];
  const cut: Tile[] = [];
  const { bottom, top } = boxOf(rings.flatMap(({ points }) => points));
  for (let y = 0; y < TILES; y++) {
    const [south, , north] = boundsOf(tileAt(0, y), MARGIN_M);
    if (north < bottom || south > top) continue;
    // a whole row first, and only then its squares: a country has thousands of points and thousands of squares
    const row = rings
      .map(({ hole, points }) => ({
        sign: hole ? -1 : 1,
        points: clipRing(points, { left: -180, bottom: south, right: 180, top: north }),
      }))
      .filter(({ points }) => points.length);
    const { left, right } = boxOf(row.flatMap(({ points }) => points));
    for (let x = Math.max(0, columnOf(left) - 1); x <= Math.min(TILES - 1, columnOf(right) + 1); x++) {
      const tile = tileAt(x, y);
      const [, west, , east] = boundsOf(tile, MARGIN_M);
      const square = { left: west, bottom: south, right: east, top: north };
      const covered = row.reduce((sum, r) => sum + r.sign * Math.abs(signedArea(clipRing(r.points, square))), 0);
      const share = covered / ((east - west) * (north - south));
      // more than the whole square: two rings lie on top of each other, and nobody knows how much of it is outside
      if (Math.abs(share - 1) < TOLERANCE) inside.push(tile);
      else if (share > TOLERANCE) cut.push(tile);
    }
  }
  const edge = new Map(cut.map((tile) => [tile.id, tile]));
  const known = new Set(inside.map(({ id }) => id));
  for (const { x, y } of cut)
    for (const [dx, dy] of AROUND) {
      if (y + dy < 0 || y + dy >= TILES) continue;
      const beside = tileAt((x + dx + TILES) % TILES, y + dy);
      if (!known.has(beside.id)) edge.set(beside.id, beside);
    }
  return { inside, edge: [...edge.values()] };
}

const columnOf = (longitude: number): number => Math.floor(((longitude + 180) / 360) * TILES);
