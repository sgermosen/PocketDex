/**
 * The main streets and rivers of the invented world: one endless net of soft lines, about 800 m apart. Every corner and
 * line depends only on its number, so all tiles agree about them and a town never ends at the edge of a tile.
 */
import type { Vec2 } from '@game/core';
import { hash01 } from '@game/core';
import { TILES, tileAt } from '../tile.ts';
import { bend, Curve } from './curve.ts';
import type { Street } from './plan.ts';
import { HALF_WIDTH } from './plan.ts';

/** Side of a neighbourhood. Its real size differs by a few per cent, so that whole ones fit into a tile. */
export const CELL = 800;
/** Metres from the river's edge to the middle of the path beside it. The bank between them is green. */
const BANK = 12;
/** Metres between the end of a river and the street where the net breaks. */
const SPRING = 80;
const STEPS = 24;

export const cellsPerTile = (y: number): number => Math.max(1, Math.round(tileAt(0, y).width / CELL));

/**
 * Numbers of a corner. n: neighbourhoods per tile side in this part of the world. column counts eastwards around the
 * globe, line counts southwards from the pole.
 */
export interface Corner {
  n: number;
  column: number;
  line: number;
}

/** The number of a column is the same one after a way around the globe. */
export const aroundEarth = (c: Corner): number => ((c.column % (TILES * c.n)) + TILES * c.n) % (TILES * c.n);
export const isRiver = (c: Corner): boolean => aroundEarth(c) % 6 === 4;
const isMajor = (index: number): boolean => index % 3 === 0;

/** Further north or south, more or fewer neighbourhoods fit into a tile. There, streets meet at one straight line. */
function isBreak({ n, line }: Corner): boolean {
  if (line % n !== 0) return false;
  const below = line / n;
  return below <= 0 || below >= TILES || cellsPerTile(below - 1) !== n || cellsPerTile(below) !== n;
}

/** How far a corner stands from its place in the plain square net. */
function shift(c: Corner): Vec2 {
  if (isBreak(c)) return { x: 0, y: 0 };
  const swing = (what: string, reach: number): number =>
    (hash01('town', what, c.n, aroundEarth(c), c.line) - 0.5) * 2 * reach * CELL;
  return { x: swing('x', isRiver(c) ? 0.25 : 0.14), y: swing('y', 0.14) };
}

const neighbour = (c: Corner, columns: number, lines: number): Corner => ({
  n: c.n,
  column: c.column + columns,
  line: c.line + lines,
});

/** Directions in which the lines through a corner run, as long as one neighbourhood. */
function eastwards(c: Corner): Vec2 {
  const [a, b] = [shift(neighbour(c, -1, 0)), shift(neighbour(c, 1, 0))];
  return { x: CELL + (b.x - a.x) / 2, y: (b.y - a.y) / 2 };
}
function northwards(c: Corner): Vec2 {
  if (isBreak(c)) return { x: 0, y: CELL };
  const [a, b] = [shift(neighbour(c, 0, 1)), shift(neighbour(c, 0, -1))];
  return { x: (b.x - a.x) / 2, y: CELL + (b.y - a.y) / 2 };
}

const plus = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });

/** Main street from a corner to the next one in the east. Metres count from the plain place of the corner. */
export function eastLine(c: Corner): Street {
  const next = neighbour(c, 1, 0);
  const points = bend(shift(c), eastwards(c), plus(shift(next), { x: CELL, y: 0 }), eastwards(next), STEPS);
  return lattice(isMajor(c.line) ? 'major' : 'street', points);
}

/** Main street from a corner to the next one in the north. */
export function northLine(c: Corner): Street {
  return lattice(isMajor(aroundEarth(c)) ? 'major' : 'street', northPoints(c));
}

const lattice = (c: 'major' | 'street' | 'path', points: Vec2[]): Street => ({
  c,
  half: HALF_WIDTH[c],
  curve: new Curve(points),
  joints: [],
});

function northPoints(c: Corner): Vec2[] {
  const next = neighbour(c, 0, -1);
  return bend(shift(c), northwards(c), plus(shift(next), { x: 0, y: CELL }), northwards(next), STEPS);
}

export interface River {
  water: Vec2[];
  /** Meadows between the water and the paths. */
  banks: Vec2[][];
  /** Paths on both sides, from the bridge in the south to the bridge in the north. */
  west: Street;
  east: Street;
}

const riverWidth = (c: Corner): number => 22 + 14 * hash01('river', c.n, aroundEarth(c), c.line);

/** Distance from the middle of a bridge to the path beside the river, walked on the street that crosses it. */
export function bridgeReach(c: Corner): number {
  const [a, b] = [eastwards(c), northwards(c)];
  const sine = Math.abs(a.x * b.y - a.y * b.x) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y));
  return (riverWidth(c) / 2 + BANK) / sine;
}

/**
 * River from a corner to the next one in the north. The four crossing streets are needed for the ends of the paths:
 * south and north, each to the west and to the east of the corner.
 */
export function river(
  c: Corner,
  crossing: Record<'southWest' | 'southEast' | 'northWest' | 'northEast', Street>,
): River {
  const next = neighbour(c, 0, -1);
  const middle = new Curve(northPoints(c));
  const [startW, endW] = [riverWidth(c), riverWidth(next)];
  // where the net breaks the river comes out of a round spring, or flows into a last basin
  const from = isBreak(c) ? SPRING : 0;
  const to = middle.length - (isBreak(next) ? SPRING : 0);

  const beside = (walked: number, side: number, off: number, narrowing = 1): Vec2 => {
    const share = walked / middle.length;
    const swell = 5 * Math.sin(share * Math.PI) ** 2;
    const p = middle.at(walked);
    const along = tangent(middle, walked, c, next);
    const distance = side * (((startW + (endW - startW) * share + swell) / 2) * narrowing + off);
    return { x: p.x - along.y * distance, y: p.y + along.x * distance };
  };
  const line = (side: number, off: number, a: number, b: number, count = STEPS): Vec2[] =>
    Array.from({ length: count + 1 }, (_, i) => beside(a + ((b - a) * i) / count, side, off));

  const ends = [0, 2, 6, 12, 19, 26];
  const steps = [...ends.map((d) => from + d), ...ends.map((d) => to - d)];
  for (let i = 1; i < STEPS; i++) steps.push(from + ((to - from) * i) / STEPS);
  steps.sort((a, b) => a - b);
  const shore = (side: number): Vec2[] =>
    steps.map((walked) => {
      const narrowing = Math.min(from > 0 ? round(walked - from) : 1, to < middle.length ? round(to - walked) : 1);
      return beside(walked, side, 0, narrowing);
    });

  const path = (side: 1 | -1, south: Vec2, north: Vec2): Street => {
    const inner = line(side, BANK, 0, middle.length).slice(2, -2);
    return lattice('path', [south, ...inner, north]);
  };
  const atWest = (street: Street, corner: Corner): Vec2 => street.curve.at(street.curve.length - bridgeReach(corner));
  const atEast = (street: Street, corner: Corner): Vec2 => street.curve.at(bridgeReach(corner));

  const bank = (side: 1 | -1): Vec2[] => [
    ...line(side, 1, 22, middle.length - 22),
    ...line(side, BANK - 3.5, 22, middle.length - 22).reverse(),
  ];
  const banks = [bank(1), bank(-1)];
  // a lawn around the spring
  for (const [low, high] of [
    from > 0 ? [22, from + 30] : [],
    to < middle.length ? [to - 30, middle.length - 22] : [],
  ]) {
    if (low !== undefined && high !== undefined)
      banks.push([...line(-1, 1, low, high, 3), ...line(1, 1, low, high, 3).reverse()]);
  }
  return {
    water: [...shore(-1), ...shore(1).reverse()],
    banks,
    west: path(
      1,
      plus(atWest(crossing.southWest, c), { x: -CELL, y: 0 }),
      plus(atWest(crossing.northWest, next), { x: -CELL, y: CELL }),
    ),
    east: path(-1, atEast(crossing.southEast, c), plus(atEast(crossing.northEast, next), { x: 0, y: CELL })),
  };
}

/** Quarter circle: 0 at the tip of a spring, 1 after 26 m. */
const round = (d: number): number => (d <= 0 ? 0 : d >= 26 ? 1 : Math.sqrt(1 - (1 - d / 26) ** 2));

/** Exactly the direction of the net at both ends, so that the next piece of the river fits without a step. */
function tangent(middle: Curve, walked: number, south: Corner, north: Corner): Vec2 {
  if (walked < 0.01 || walked > middle.length - 0.01) {
    const d = northwards(walked < 0.01 ? south : north);
    const size = Math.hypot(d.x, d.y);
    return { x: d.x / size, y: d.y / size };
  }
  return middle.direction(walked);
}
