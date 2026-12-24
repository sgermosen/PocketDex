/** A piece of land between four streets, and how to cut it into smaller ones with new streets. */
import type { RoadClass, Vec2 } from '@game/core';
import type { Curve } from './curve.ts';
import type { Plan, Street } from './plan.ts';

/** The part of a street that borders a block, walked so that the block is on the left. from > to means backwards. */
export class Side {
  readonly street: Street;
  /** The street as seen from this neighbourhood. */
  readonly curve: Curve;
  readonly from: number;
  readonly to: number;

  constructor(street: Street, from = 0, to = street.curve.length, curve = street.curve) {
    this.street = street;
    this.from = from;
    this.to = to;
    this.curve = curve;
  }

  get length(): number {
    return Math.abs(this.to - this.from);
  }
  /** Distance along the street for a share of the way, 0 to 1. */
  walked(share: number): number {
    return this.from + (this.to - this.from) * share;
  }
  at(share: number): Vec2 {
    return this.curve.at(this.walked(share));
  }
  points(): Vec2[] {
    return this.curve.part(this.from, this.to);
  }
  part(from: number, to: number): Side {
    return new Side(this.street, this.walked(from), this.walked(to), this.curve);
  }
  backwards(): Side {
    return new Side(this.street, this.to, this.from, this.curve);
  }
  /** Remembers that another street meets this one here. */
  join(share: number): Vec2 {
    this.street.joints.push(this.walked(share));
    return this.at(share);
  }
}

export interface Cut {
  c: RoadClass;
  /** Sideways bend in the middle, in metres. */
  bow?: number;
}

export class Block {
  /** Walked around the block: south side to the east, east side to the north, north side to the west, west side south. */
  readonly south: Side;
  readonly east: Side;
  readonly north: Side;
  readonly west: Side;
  /** South-west, south-east, north-east, north-west. */
  private readonly corners: readonly [Vec2, Vec2, Vec2, Vec2];

  constructor(south: Side, east: Side, north: Side, west: Side) {
    this.south = south;
    this.east = east;
    this.north = north;
    this.west = west;
    this.corners = [south.at(0), east.at(0), north.at(0), west.at(0)];
  }

  get sides(): readonly [Side, Side, Side, Side] {
    return [this.south, this.east, this.north, this.west];
  }
  get width(): number {
    return (this.south.length + this.north.length) / 2;
  }
  get depth(): number {
    return (this.east.length + this.west.length) / 2;
  }

  /** Place inside the block, 0 to 1 eastwards and northwards (a Coons patch: it follows the bends of all four sides). */
  at(u: number, v: number): Vec2 {
    const s = this.south.at(u);
    const n = this.north.at(1 - u);
    const w = this.west.at(1 - v);
    const e = this.east.at(v);
    const [sw, se, ne, nw] = this.corners;
    const [a, b, c, d] = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];
    return {
      x: (1 - v) * s.x + v * n.x + (1 - u) * w.x + u * e.x - (a * sw.x + b * se.x + c * ne.x + d * nw.x),
      y: (1 - v) * s.y + v * n.y + (1 - u) * w.y + u * e.y - (a * sw.y + b * se.y + c * ne.y + d * nw.y),
    };
  }

  /** New street from the south side to the north side. The shares count eastwards. */
  cutNorthwards(plan: Plan, south: number, north: number, cut: Cut): [west: Block, east: Block, street: Street] {
    const middle = (t: number): number => south + (north - south) * t;
    const street = this.newStreet(plan, cut, this.south.join(south), this.north.join(1 - north), (t) =>
      this.at(middle(t), t),
    );
    const line = new Side(street);
    return [
      new Block(this.south.part(0, south), line, this.north.part(1 - north, 1), this.west),
      new Block(this.south.part(south, 1), this.east, this.north.part(0, 1 - north), line.backwards()),
      street,
    ];
  }

  /** New street from the west side to the east side. The shares count northwards. */
  cutEastwards(plan: Plan, west: number, east: number, cut: Cut): [south: Block, north: Block, street: Street] {
    const middle = (t: number): number => west + (east - west) * t;
    const street = this.newStreet(plan, cut, this.west.join(1 - west), this.east.join(east), (t) =>
      this.at(t, middle(t)),
    );
    const line = new Side(street);
    return [
      new Block(this.south, this.east.part(0, east), line.backwards(), this.west.part(1 - west, 1)),
      new Block(line, this.east.part(east, 1), this.north, this.west.part(0, 1 - west)),
      street,
    ];
  }

  private newStreet(plan: Plan, { c, bow = 0 }: Cut, from: Vec2, to: Vec2, at: (t: number) => Vec2): Street {
    const steps = 14;
    const size = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const across = { x: -(to.y - from.y) / size, y: (to.x - from.x) / size };
    const points = Array.from({ length: steps + 1 }, (_, i) => {
      if (i === 0) return from;
      if (i === steps) return to;
      const p = at(i / steps);
      const push = bow * Math.sin((Math.PI * i) / steps);
      return { x: p.x + across.x * push, y: p.y + across.y * push };
    });
    return plan.street(c, points);
  }

  /**
   * Outline of the land itself: `gap` metres away from the edge of each street, with round corners. Sides may have
   * different gaps, in the order south, east, north, west.
   */
  outline(gap: number | readonly [number, number, number, number], radius: number): Vec2[] {
    const lines = this.sides.map((side, i) => {
      const off = side.street.half + (typeof gap === 'number' ? gap : gap[i]!);
      const count = Math.max(2, Math.ceil(side.length / 18));
      return Array.from({ length: count + 1 }, (_, k) => {
        const walked = side.walked(k / count);
        const d = side.curve.direction(walked);
        const turn = side.from > side.to ? -1 : 1;
        const p = side.curve.at(walked);
        return { x: p.x - d.y * off * turn, y: p.y + d.x * off * turn };
      });
    });
    const corners = lines.map((line, i) => crossingOf(lines[(i + 3) % 4]!, line));
    const out: Vec2[] = [];
    lines.forEach((line, i) => {
      const start = corners[i]!;
      const end = corners[(i + 1) % 4]!;
      const size = Math.hypot(end.x - start.x, end.y - start.y);
      const r = Math.min(radius, size * 0.45);
      const inner = line.filter(
        (p) => distance(p, start) > r * 1.05 && distance(p, end) > r * 1.05 && between(p, start, end),
      );
      const first = towards(start, inner[0] ?? end, r);
      const last = towards(end, inner[inner.length - 1] ?? start, r);
      const before = lines[(i + 3) % 4]!;
      const cornerFrom = towards(start, before[before.length - 2] ?? start, r);
      if (r > 1) for (const t of [0, 0.25, 0.5, 0.75]) out.push(arc(cornerFrom, start, first, t));
      out.push(first, ...inner, last);
    });
    return out;
  }
}

const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Quadratic curve that cuts a corner. */
const arc = (a: Vec2, corner: Vec2, b: Vec2, t: number): Vec2 => ({
  x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * corner.x + t * t * b.x,
  y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * corner.y + t * t * b.y,
});

function towards(from: Vec2, to: Vec2, metres: number): Vec2 {
  const size = distance(from, to) || 1;
  return { x: from.x + ((to.x - from.x) * metres) / size, y: from.y + ((to.y - from.y) * metres) / size };
}

/** Does p lie between the two corners, seen along the line that connects them? */
function between(p: Vec2, a: Vec2, b: Vec2): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const share = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  return share > 0 && share < 1;
}

/** Where the end of one shifted side meets the start of the next one. */
function crossingOf(before: Vec2[], after: Vec2[]): Vec2 {
  const [a, b] = [before[before.length - 2]!, before[before.length - 1]!];
  const [c, d] = [after[0]!, after[1]!];
  const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  const cross = ux * vy - uy * vx;
  if (Math.abs(cross) < 1e-6) return { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const t = ((c.x - a.x) * vy - (c.y - a.y) * vx) / cross;
  return { x: a.x + ux * t, y: a.y + uy * t };
}
