/** Puts houses along the streets of a block: in rows, with front gardens, never on a street and never into each other. */
import type { Rng, Vec2 } from '@game/core';
import type { Box, Line } from '../geometry.ts';
import { boxOf, distanceToSegment } from '../geometry.ts';
import type { Block, Side } from './block.ts';
import type { Curve } from './curve.ts';
import type { Plan, Street } from './plan.ts';

type Range = readonly [min: number, max: number];

export interface HomeStyle {
  /** Along the street, away from the street, between two houses, and between the street and the door. In metres. */
  front: Range;
  depth: Range;
  gap: Range;
  garden: Range;
  height: Range;
  /** Outlines to choose from. A name that appears twice is chosen twice as often. */
  shapes: readonly Shape[];
  /** Share of places that stay empty, for trees and gardens. */
  empty: number;
}

export type Shape = 'box' | 'ell' | 'court' | 'cross' | 'tee';

export const HOMES = {
  terrace: {
    front: [24, 44],
    depth: [9, 11],
    gap: [4, 7],
    garden: [2, 4],
    height: [7, 11],
    shapes: ['box', 'box', 'ell'],
    empty: 0.06,
  },
  detached: {
    front: [10, 15],
    depth: [8, 11],
    gap: [10, 17],
    garden: [6, 10],
    height: [5, 8],
    shapes: ['box', 'box', 'box', 'ell', 'ell', 'tee'],
    empty: 0.14,
  },
  villa: {
    front: [15, 20],
    depth: [11, 14],
    gap: [16, 26],
    garden: [9, 15],
    height: [7, 10],
    shapes: ['ell', 'tee', 'box'],
    empty: 0.2,
  },
  apartment: {
    front: [30, 46],
    depth: [13, 19],
    gap: [12, 20],
    garden: [6, 9],
    height: [12, 19],
    shapes: ['court', 'ell', 'box', 'court'],
    empty: 0.1,
  },
  shop: {
    front: [13, 22],
    depth: [10, 13],
    gap: [1.8, 4],
    garden: [1.5, 2.5],
    height: [8, 12],
    shapes: ['box', 'box', 'ell'],
    empty: 0.03,
  },
  shed: {
    front: [4, 5.5],
    depth: [3, 4.5],
    gap: [12, 20],
    garden: [2, 4],
    height: [2, 3],
    shapes: ['box'],
    empty: 0.2,
  },
} as const satisfies Record<string, HomeStyle>;

export interface Plot {
  /** Middle, and unit vector along the front. */
  x: number;
  y: number;
  along: Vec2;
  front: number;
  depth: number;
}

/**
 * Remembers what is already taken inside a block. For one town it is asked half a million times whether there is room
 * for a house, so the answer is found without making any objects.
 */
export class Plots {
  private readonly plan: Plan;
  /** Houses stay `room` metres away from the middle of a street. The box is as much bigger. */
  private readonly streets: Array<{ line: Line; room: number; box: Box }>;
  private readonly taken: Plot[] = [];

  constructor(plan: Plan, block: Block, inner: readonly Street[] = []) {
    this.plan = plan;
    this.streets = [...block.sides, ...inner.map((s) => ({ curve: s.curve, street: s }))].map((s) => {
      const room = s.street.half + 1;
      return { line: s.curve.points, room, box: boxOf(s.curve.points, room) };
    });
  }

  /** Keeps houses away, for example from a garden. */
  reserve(plot: Plot): void {
    this.taken.push(plot);
  }

  isFree(plot: Plot, room = 3): boolean {
    const { x, y } = plot;
    const reach = diagonal(plot) / 2;
    for (const { line, room: away, box } of this.streets) {
      const isFar = x < box.left - reach || x > box.right + reach || y < box.bottom - reach || y > box.top + reach;
      if (!isFar && comesNear(plot, line, away)) return false;
    }
    for (const other of this.taken) if (overlap(plot, other, room)) return false;
    return true;
  }

  build(plot: Plot, height: number, shape: Shape, rng: Rng): void {
    this.taken.push(plot);
    this.plan.buildings.push({ h: Math.round(height), p: outlineOf(plot, shape, rng) });
  }
}

/** Fills one side of a street. `left`: seen in the direction in which the curve runs. */
export function buildAlong(
  plots: Plots,
  { curve, half, from, to, left }: { curve: Curve; half: number; from: number; to: number; left: boolean },
  style: HomeStyle,
  rng: Rng,
): void {
  const pick = ([min, max]: Range): number => rng.range(min, max);
  const turn = left ? 1 : -1;
  let walked = Math.min(from, to) + 2;
  const end = Math.max(from, to) - 2;
  let house = { front: pick(style.front), depth: pick(style.depth), garden: pick(style.garden) };
  while (walked + house.front < end) {
    const middle = walked + house.front / 2;
    const p = curve.at(middle);
    const along = curve.direction(middle);
    const off = (half + house.garden + house.depth / 2) * turn;
    const plot = { x: p.x - along.y * off, y: p.y + along.x * off, along, front: house.front, depth: house.depth };
    if (!plots.isFree(plot, Math.min(3, style.gap[0]))) {
      walked += 3;
      continue;
    }
    // the back of the house points away from the street
    const facing = left ? plot : { ...plot, along: { x: -along.x, y: -along.y } };
    if (!rng.chance(style.empty)) plots.build(facing, pick(style.height), rng.pick(style.shapes), rng);
    walked += house.front + pick(style.gap);
    house = { front: pick(style.front), depth: pick(style.depth), garden: pick(style.garden) };
  }
}

export function buildAround(plots: Plots, sides: readonly Side[], style: HomeStyle, rng: Rng): void {
  for (const side of sides) {
    const { curve, from, to } = side;
    buildAlong(plots, { curve, half: side.street.half, from, to, left: from < to }, style, rng);
  }
}

const diagonal = (plot: Plot): number => Math.sqrt(plot.front * plot.front + plot.depth * plot.depth);

const local = (plot: Plot, p: Vec2): Vec2 => {
  const dx = p.x - plot.x;
  const dy = p.y - plot.y;
  return { x: dx * plot.along.x + dy * plot.along.y, y: dy * plot.along.x - dx * plot.along.y };
};

/** Does a line come closer to a rectangle than `room`? */
function comesNear(plot: Plot, line: Line, room: number): boolean {
  const hx = plot.front / 2;
  const hy = plot.depth / 2;
  const reach = Math.sqrt(hx * hx + hy * hy) + room;
  for (let i = 1; i < line.length; i++) {
    if (distanceToSegment(plot.x, plot.y, line[i - 1]!, line[i]!) >= reach) continue;
    // the smallest distance to a box is found at an end of the line, at a corner of the box or where they cross
    const a = local(plot, line[i - 1]!);
    const b = local(plot, line[i]!);
    if (outsideBox(a, hx, hy) < room || outsideBox(b, hx, hy) < room) return true;
    if (distanceToSegment(-hx, -hy, a, b) < room || distanceToSegment(hx, -hy, a, b) < room) return true;
    if (distanceToSegment(-hx, hy, a, b) < room || distanceToSegment(hx, hy, a, b) < room) return true;
    if (crossesBox(a, b, hx, hy)) return true;
  }
  return false;
}

function outsideBox(p: Vec2, hx: number, hy: number): number {
  const dx = Math.max(0, Math.abs(p.x) - hx);
  const dy = Math.max(0, Math.abs(p.y) - hy);
  return Math.sqrt(dx * dx + dy * dy);
}

/** Share of the way from a to b at which the line is between -half and half, one direction after the other. */
function crossesBox(a: Vec2, b: Vec2, hx: number, hy: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if ((dx === 0 && Math.abs(a.x) > hx) || (dy === 0 && Math.abs(a.y) > hy)) return false;
  let from = 0;
  let to = 1;
  if (dx !== 0) {
    const p = (-hx - a.x) / dx;
    const q = (hx - a.x) / dx;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  if (dy !== 0) {
    const p = (-hy - a.y) / dy;
    const q = (hy - a.y) / dy;
    from = Math.max(from, Math.min(p, q));
    to = Math.min(to, Math.max(p, q));
  }
  return from <= to;
}

/** Do two rectangles come closer than `room`? (separating axes) */
function overlap(a: Plot, b: Plot, room: number): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const reach = (diagonal(a) + diagonal(b)) / 2 + room;
  if (dx * dx + dy * dy > reach * reach) return false;
  const cos = Math.abs(a.along.x * b.along.x + a.along.y * b.along.y);
  const sin = Math.abs(a.along.x * b.along.y - a.along.y * b.along.x);
  return !isApart(a, b, dx, dy, cos, sin, room) && !isApart(b, a, dx, dy, cos, sin, room);
}

/** Is there a gap between them along one of the sides of the first one? */
function isApart(on: Plot, other: Plot, dx: number, dy: number, cos: number, sin: number, room: number): boolean {
  const x = Math.abs(dx * on.along.x + dy * on.along.y);
  const y = Math.abs(dy * on.along.x - dx * on.along.y);
  const front = other.front * cos + other.depth * sin;
  const depth = other.front * sin + other.depth * cos;
  return x > (on.front + front) / 2 + room || y > (on.depth + depth) / 2 + room;
}

type Corners = Array<[number, number]>;

/** Corners around the middle of a plot, counter-clockwise. x and y are half of its size, y points to the back garden. */
const SHAPES: Record<Shape, (x: number, y: number, wide: number, deep: number) => Corners> = {
  box: (x, y) => [
    [-x, -y],
    [x, -y],
    [x, y],
    [-x, y],
  ],
  ell: (x, y, wide, deep) => [
    [-x, -y],
    [x, -y],
    [x, y - deep],
    [x - wide, y - deep],
    [x - wide, y],
    [-x, y],
  ],
  tee: (x, y, wide, deep) => {
    const a = wide * 0.5;
    return [
      [-x, -y + deep],
      [-a, -y + deep],
      [-a, -y],
      [a, -y],
      [a, -y + deep],
      [x, -y + deep],
      [x, y],
      [-x, y],
    ];
  },
  court: (x, y) => {
    const a = x - Math.min(11, x * 2 * 0.3);
    const b = y - y * 2 * 0.45;
    return [
      [-x, -y],
      [x, -y],
      [x, y],
      [a, y],
      [a, b],
      [-a, b],
      [-a, y],
      [-x, y],
    ];
  },
  cross: (x, y) => {
    const a = x * 2 * 0.14;
    const b = y * 2 * 0.24;
    const c = a + x * 2 * 0.2;
    return [
      [-x, -b],
      [a, -b],
      [a, -y],
      [c, -y],
      [c, -b],
      [x, -b],
      [x, b],
      [c, b],
      [c, y],
      [a, y],
      [a, b],
      [-x, b],
    ];
  },
};

function outlineOf(plot: Plot, shape: Shape, rng: Rng): Vec2[] {
  const wide = plot.front * rng.range(0.36, 0.5);
  const deep = plot.depth * rng.range(0.32, 0.42);
  const mirrored = rng.chance(0.5) ? -1 : 1;
  const corners = SHAPES[shape](plot.front / 2, plot.depth / 2, wide, deep);
  if (mirrored < 0) corners.reverse();
  const { x, y, along } = plot;
  return corners.map(([px, b]) => {
    const a = px * mirrored;
    return { x: x + a * along.x - b * along.y, y: y + a * along.y + b * along.x };
  });
}
