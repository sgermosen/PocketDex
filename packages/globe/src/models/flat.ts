/**
 * The same ground seen straight from above, as flat shapes and colours for phones that cannot show the 3D picture: whoever changes the
 * phone recognises the globe. Every call is a small piece of work.
 */
import type { RealmTheme } from '@game/core';
import { hash32, Rng } from '@game/core';
import { groundOf } from '../map/ground.ts';
import type { GlobeMap } from '../types.ts';
import type { Colour } from './colour.ts';
import { tone } from './colour.ts';
import { between, contour, refined } from './contour.ts';
import { TREE_SHARE } from './garden.ts';
import { Grid } from './grid.ts';
import { paletteOf } from './palette.ts';
import { offPattern, patternOf } from './pattern.ts';
import { spotsIn } from './scatter.ts';

const channel = (v: number): string =>
  Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
    .toString(16)
    .padStart(2, '0');
const hex = (c: Colour): string => `#${c.map(channel).join('')}`;

/** Colours as '#rrggbb'. */
export interface FlatLook {
  /** The cloth that the pieces of the pattern lie on. */
  base: string;
  floor: string[];
  /** All of it seen from far away. */
  middle: string;
  margin: string;
  green: string;
  greenRim: string;
  shore: string;
  shallow: string;
  deep: string;
  trail: string;
  trailRim: string;
  stone: string;
  street: string;
  major: string;
  kerb: string;
  kerbSide: string;
  dash: string;
  roofs: string[];
  leaves: string[];
}

export function flatLook(theme: RealmTheme): FlatLook {
  const p = paletteOf(theme);
  const { covers, marginM } = patternOf(theme.floor?.pattern);
  return {
    base: hex(covers ? tone(p.seam, 0.02) : marginM ? p.line : p.floor[0]!),
    floor: p.floor.map(hex),
    middle: hex(p.farGround),
    margin: hex(p.margin),
    green: hex(p.green),
    greenRim: hex(p.greenRim),
    shore: hex(p.shoreTop),
    shallow: hex(p.shallow),
    deep: hex(p.deep),
    trail: hex(p.trail),
    trailRim: hex(p.trailRim),
    stone: hex(p.stone),
    street: hex(p.street),
    major: hex(p.major),
    kerb: hex(p.kerb),
    kerbSide: hex(p.kerbSide),
    dash: hex(p.dash),
    roofs: p.roofs.map(hex),
    leaves: p.leaves.slice(0, 2).map(hex),
  };
}

/** Side of the squares in which pieces and trees are asked for. */
export const FLAT_M = 128;
/** Pieces of neighbouring squares overlap this much, or a line as thin as a hair would shine through between them. */
const OVERLAP_M = 4;
/** Some corners have to lie on every piece, or it would break apart: boards are six metres wide, and what a wave leaves behind three. */
const stepOf = (theme: RealmTheme): number => (theme.floor?.pattern === 'sand' ? 2 : 3);
const TOLERANCE_M = 0.35;

export interface FlatPiece {
  /** Index into FlatLook.floor. */
  colour: number;
  /** x, y, x, y... in metres: the outline, then its holes. */
  rings: number[][];
}

/** The pieces of the pattern in one square. Column 0, row 0 begins in the middle of the globe. */
export function* flatPieces(theme: RealmTheme, column: number, row: number): Generator<FlatPiece[]> {
  const { pieces, colourAt } = patternOf(theme.floor?.pattern);
  const grid = new Grid(column * FLAT_M, row * FLAT_M, FLAT_M + OVERLAP_M, stepOf(theme));
  for (const piece of pieces) {
    const field = grid.fill(piece);
    yield [];
    const line = refined(contour(grid, field, 0, TOLERANCE_M), piece, TOLERANCE_M);
    yield between(grid, field, line, null).map(({ points, holes }) => {
      const starts = [0, ...holes, points.length / 2];
      const rings = starts.slice(1).map((end, i) => points.slice(starts[i]! * 2, end * 2));
      return { colour: colourAt(...insideOf(rings[0]!, piece)), rings };
    });
  }
}

/** A point that lies well on this piece: a little to the left of one of its sides, because outlines run counter-clockwise. */
function insideOf(ring: readonly number[], piece: (x: number, y: number) => number): [x: number, y: number] {
  let best: [number, number] = [ring[0]!, ring[1]!];
  let most = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < ring.length && most < 0.5; i += 2) {
    const j = (i + 2) % ring.length;
    const [dx, dy] = [ring[j]! - ring[i]!, ring[j + 1]! - ring[i + 1]!];
    const l = Math.hypot(dx, dy) || 1;
    const spot: [number, number] = [(ring[i]! + ring[j]!) / 2 - dy / l, (ring[i + 1]! + ring[j + 1]!) / 2 + dx / l];
    const on = piece(...spot);
    if (on > most) [best, most] = [spot, on];
  }
  return best;
}

/** Lines of warm thread that cross the sheets of a page: x, y, x, y. The other patterns have none. */
export function flatThreads(theme: RealmTheme, radiusM: number): number[][] {
  const every = patternOf(theme.floor?.pattern).marginM;
  if (!every) return [];
  const lines: number[][] = [];
  for (let u = Math.floor(1 - radiusM / every) * every; u < radiusM; u += every) {
    const half = Math.sqrt(radiusM ** 2 - u ** 2);
    lines.push([...offPattern(u, -half), ...offPattern(u, half)]);
  }
  return lines;
}

export interface FlatTree {
  x: number;
  y: number;
  /** Radius of its crown in metres. */
  r: number;
  leaves: 0 | 1;
}

/** The trees in the parks of one square, where the 3D picture has them as well. */
export function flatTrees(map: GlobeMap, column: number, row: number): FlatTree[] {
  const trees: FlatTree[] = [];
  for (const { x, y, roll, seed } of spotsIn(groundOf(map), column * FLAT_M, row * FLAT_M, FLAT_M, 'green'))
    if (roll < TREE_SHARE.green) trees.push({ x, y, r: 2.6 + (seed % 100) / 55, leaves: (seed >> 8) % 2 ? 1 : 0 });
  return trees;
}

/** Trees for the globe as a toy in the hand: only a few, and as large as `everyM` allows. */
export function* flatGroves(map: GlobeMap, everyM: number): Generator<FlatTree> {
  const ground = groundOf(map);
  const r = everyM * 0.26;
  const most = Math.floor(map.radiusM / everyM);
  for (let j = -most; j <= most; j++)
    for (let i = -most; i <= most; i++) {
      const rng = new Rng(hash32(map.globe.salt, 'grove', i, j));
      const [x, y] = [(i + rng.range(-0.25, 0.25)) * everyM, (j + rng.range(-0.25, 0.25)) * everyM];
      const size = r * rng.range(0.75, 1.1);
      if (Math.hypot(x, y) > map.radiusM - 2 * size) continue;
      const wild = ground.parks.inside(x, y) || (ground.openLand && rng.chance(0.2));
      if (!wild || ground.water.inside(x, y) || ground.onRoad(x, y, size * 0.7, () => true)) continue;
      if (ground.water.borderDistance(x, y, size) < size) continue;
      yield { x, y, r: size, leaves: rng.chance(0.5) ? 1 : 0 };
    }
}
