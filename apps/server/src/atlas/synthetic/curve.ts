import type { Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { distanceBetween, nearestOnSegment } from '../geometry.ts';

/** A bent line on which places are found by the distance walked from its start. */
export class Curve {
  readonly points: Line;
  readonly length: number;
  private readonly walked: number[] = [0];

  constructor(points: Line) {
    this.points = points;
    for (let i = 1; i < points.length; i++) {
      this.walked.push(this.walked[i - 1]! + distanceBetween(points[i - 1]!, points[i]!));
    }
    this.length = this.walked[points.length - 1]!;
  }

  at(distance: number): Vec2 {
    const i = this.pieceAt(distance);
    const a = this.points[i]!;
    const b = this.points[i + 1]!;
    const size = this.walked[i + 1]! - this.walked[i]!;
    const share = size === 0 ? 0 : Math.max(0, Math.min(1, (distance - this.walked[i]!) / size));
    return share === 1 ? b : { x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share };
  }

  /** Unit vector along the line, averaged over a few metres so that houses do not jump at a bend. */
  direction(distance: number): Vec2 {
    const a = this.at(Math.max(0, distance - 4));
    const b = this.at(Math.min(this.length, distance + 4));
    const size = distanceBetween(a, b) || 1;
    return { x: (b.x - a.x) / size, y: (b.y - a.y) / size };
  }

  nearest(p: Vec2): { walked: number; distance: number } {
    let best = { walked: 0, distance: Number.POSITIVE_INFINITY };
    for (let i = 1; i < this.points.length; i++) {
      const found = nearestOnSegment(p, this.points[i - 1]!, this.points[i]!);
      if (found.distance >= best.distance) continue;
      const size = this.walked[i]! - this.walked[i - 1]!;
      best = { walked: this.walked[i - 1]! + size * found.share, distance: found.distance };
    }
    return best;
  }

  /** Points between two distances. Walks backwards when from > to. */
  part(from: number, to: number): Vec2[] {
    if (from > to) return this.part(to, from).reverse();
    const inner = this.points.filter((_, i) => this.walked[i]! > from + 0.01 && this.walked[i]! < to - 0.01);
    return [this.at(from), ...inner, this.at(to)];
  }

  moved(by: Vec2): Curve {
    return new Curve(this.points.map((p) => ({ x: p.x + by.x, y: p.y + by.y })));
  }

  private pieceAt(distance: number): number {
    let low = 0;
    let high = this.points.length - 2;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (this.walked[middle]! <= distance) low = middle;
      else high = middle - 1;
    }
    return low;
  }
}

/** Line from a to b that leaves and arrives in the given directions (cubic Hermite). */
export function bend(a: Vec2, leave: Vec2, b: Vec2, arrive: Vec2, steps: number): Vec2[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    const pa = u * u * (1 + 2 * t);
    const pl = t * u * u;
    const pb = t * t * (3 - 2 * t);
    const pr = -t * t * u;
    return i === 0
      ? a
      : i === steps
        ? b
        : {
            x: a.x * pa + leave.x * pl + b.x * pb + arrive.x * pr,
            y: a.y * pa + leave.y * pl + b.y * pb + arrive.y * pr,
          };
  });
}

/** Round line through all points and back to the first one, which is repeated at the end. */
export function roundTrip(points: Line, steps = 4): Vec2[] {
  const n = points.length;
  const at = (i: number): Vec2 => points[(i + n) % n]!;
  const slope = (i: number): Vec2 => ({ x: (at(i + 1).x - at(i - 1).x) / 2, y: (at(i + 1).y - at(i - 1).y) / 2 });
  const out: Vec2[] = [at(0)];
  for (let i = 0; i < n; i++) out.push(...bend(at(i), slope(i), at(i + 1), slope(i + 1), steps).slice(1));
  return out;
}
