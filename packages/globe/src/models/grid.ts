/**
 * Distance fields on a square grid. Positive = inside, in metres. All grids of a map lie on the same world lines, so
 * two neighbouring chunks see the same numbers on their common border and fit together without a gap.
 */
import type { Vec2 } from '@game/core';
import type { Areas, Ground } from '../map/ground.ts';

/** Extra nodes around the chunk, so that smoothing and slopes know what comes next. */
const MARGIN = 6;
/** Farther away than this from the border only "far" is known. */
const REACH_M = 9;

export type Field = Float32Array<ArrayBuffer>;

/** The lowest value of all fields at every node. */
export function least(first: Field, ...others: Field[]): Field {
  const out = first.slice();
  for (const f of others) for (let k = 0; k < out.length; k++) if (f[k]! < out[k]!) out[k] = f[k]!;
  return out;
}

/** `times` * field + `plus`. With times = -1 the inside becomes the outside. */
export function shift(f: Field, plus: number, times = 1): Field {
  const out = new Float32Array(f.length);
  for (let k = 0; k < out.length; k++) out[k] = f[k]! * times + plus;
  return out;
}

export class Grid {
  readonly x0: number;
  readonly y0: number;
  readonly size: number;
  readonly step: number;
  readonly cells: number;
  /** Nodes per side, including the margin. */
  readonly n: number;
  readonly margin = MARGIN;

  constructor(x0: number, y0: number, size: number, step: number) {
    this.x0 = x0;
    this.y0 = y0;
    this.size = size;
    this.step = step;
    this.cells = Math.round(size / step);
    this.n = this.cells + 1 + 2 * MARGIN;
  }

  x(i: number): number {
    return this.x0 + (i - MARGIN) * this.step;
  }

  y(j: number): number {
    return this.y0 + (j - MARGIN) * this.step;
  }

  make(value = 0): Field {
    return new Float32Array(this.n * this.n).fill(value);
  }

  /** A field that can be worked out for every point. */
  fill(at: (x: number, y: number) => number): Field {
    const f = this.make();
    for (let j = 0, k = 0; j < this.n; j++) for (let i = 0; i < this.n; i++, k++) f[k] = at(this.x(i), this.y(j));
    return f;
  }

  /** Distance to the edge of a disc around 0, 0. */
  disc(radiusM: number): Field {
    const f = this.make();
    for (let j = 0, k = 0; j < this.n; j++) {
      const y2 = this.y(j) ** 2;
      for (let i = 0; i < this.n; i++, k++) f[k] = radiusM - Math.sqrt(this.x(i) ** 2 + y2);
    }
    return f;
  }

  /** Index range of the nodes between two world coordinates. */
  private range(from: number, to: number, origin: number): [number, number] {
    return [
      Math.max(0, Math.ceil((from - origin) / this.step) + MARGIN),
      Math.min(this.n - 1, Math.floor((to - origin) / this.step) + MARGIN),
    ];
  }

  /**
   * Distance to the edge of all roads whose half width is not 0. Where two roads meet, the corner between them is
   * filled softly: straight borders stay exactly straight, junctions get round ones.
   */
  roads(ground: Ground, halves: readonly [major: number, street: number, path: number], soft: number): Field {
    const f = this.make(-REACH_M);
    const p = ground.pieces;
    const m = MARGIN * this.step + REACH_M;
    const byRoad = new Map<number, Set<number>>();
    ground.roads.near(this.x0 - m, this.y0 - m, this.x0 + this.size + m, this.y0 + this.size + m, (i) => {
      if (!halves[p.cls[i]!]) return;
      const pieces = byRoad.get(p.road[i]!);
      if (pieces) pieces.add(i);
      else byRoad.set(p.road[i]!, new Set([i]));
    });
    const own = this.make(-REACH_M);
    const touched: number[] = [];
    // always in the same order: the soft corners of neighbouring chunks have to be the same
    for (const road of [...byRoad.keys()].sort((a, b) => a - b)) {
      for (const i of byRoad.get(road)!) {
        const half = halves[p.cls[i]!]!;
        this.stamp(p.ax[i]!, p.ay[i]!, p.bx[i]!, p.by[i]!, half + REACH_M, (k, d) => {
          if (half - d <= own[k]!) return;
          if (own[k] === -REACH_M) touched.push(k);
          own[k] = half - d;
        });
      }
      for (const k of touched) {
        const [a, b] = [f[k]!, own[k]!];
        const close = Math.max(0, 1 - Math.abs(a - b) / soft);
        f[k] = Math.max(a, b) + (a > -REACH_M ? (close * close * soft) / 4 : 0);
        own[k] = -REACH_M;
      }
      touched.length = 0;
    }
    return f;
  }

  /** Adds round areas to a field. */
  addDiscs(f: Field, centres: readonly Vec2[], radius: number): void {
    const reach = MARGIN * this.step + REACH_M;
    for (const { x, y } of centres) {
      if (
        x < this.x0 - reach ||
        y < this.y0 - reach ||
        x > this.x0 + this.size + reach ||
        y > this.y0 + this.size + reach
      )
        continue;
      this.stamp(x, y, x, y, radius + REACH_M, (k, d) => {
        if (radius - d > f[k]!) f[k] = radius - d;
      });
    }
  }

  /** Signed distance to the border of areas. */
  areas(areas: Areas): Field {
    const { n } = this;
    const f = this.make(REACH_M);
    if (!areas.count) return f.fill(-REACH_M);
    const m = MARGIN * this.step + REACH_M;
    const e = areas.edges;
    const crossings: number[][] = Array.from({ length: n }, () => []);
    const seen = new Set<number>();
    areas.buckets.near(this.x0 - m, this.y0 - m, this.x0 + this.size + m, this.y0 + this.size + m, (i) => {
      if (seen.has(i)) return;
      seen.add(i);
      const [ax, ay, bx, by] = [e[i * 4]!, e[i * 4 + 1]!, e[i * 4 + 2]!, e[i * 4 + 3]!];
      this.stamp(ax, ay, bx, by, REACH_M, (k, d) => {
        if (d < f[k]!) f[k] = d;
      });
      const [from, to] = this.range(Math.min(ay, by), Math.max(ay, by), this.y0);
      for (let j = from; j <= to; j++)
        if (ay <= this.y(j) !== by <= this.y(j)) crossings[j]!.push(ax + ((this.y(j) - ay) / (by - ay)) * (bx - ax));
    });
    crossings.forEach((xs, j) => {
      xs.sort((a, b) => a - b);
      const first = this.x(0);
      let k = 0;
      while (k < xs.length && xs[k]! <= first) k++;
      let inside = areas.inside(first, this.y(j));
      for (let i = 0; i < n; i++) {
        for (; k < xs.length && xs[k]! <= this.x(i); k++) inside = !inside;
        if (!inside) f[j * n + i]! *= -1;
      }
    });
    return f;
  }

  /** Calls `set` with the distance of every node that is closer to the line than `reach`. */
  private stamp(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    reach: number,
    set: (k: number, d: number) => void,
  ): void {
    const [i0, i1] = this.range(Math.min(ax, bx) - reach, Math.max(ax, bx) + reach, this.x0);
    const [j0, j1] = this.range(Math.min(ay, by) - reach, Math.max(ay, by) + reach, this.y0);
    const dx = bx - ax;
    const dy = by - ay;
    const l2 = dx * dx + dy * dy || 1;
    for (let j = j0; j <= j1; j++) {
      const py = this.y(j) - ay;
      for (let i = i0; i <= i1; i++) {
        const px = this.x(i) - ax;
        const t = Math.min(1, Math.max(0, (px * dx + py * dy) / l2));
        const d = Math.sqrt((px - t * dx) ** 2 + (py - t * dy) ** 2);
        if (d < reach) set(j * this.n + i, d);
      }
    }
  }

  /**
   * Rounds corners: every pass averages with the neighbours, `side` is the share of each of them. Straight borders
   * stay where they are, thin lines get thinner by about 2 * side * step per pass.
   */
  blur(f: Field, passes: number, side = 1 / 3): Field {
    const { n } = this;
    const own = 1 - 2 * side;
    let from = f;
    let to = new Float32Array(n * n);
    for (let pass = 0; pass < passes * 2; pass++) {
      const next = pass % 2 ? n : 1;
      for (let j = 0, k = 0; j < n; j++) {
        for (let i = 0; i < n; i++, k++) {
          const at = pass % 2 ? j : i;
          const a = at > 0 ? from[k - next]! : from[k]!;
          const b = at < n - 1 ? from[k + next]! : from[k]!;
          to[k] = (a + b) * side + from[k]! * own;
        }
      }
      [from, to] = [to, from === f ? new Float32Array(n * n) : from];
    }
    return from;
  }

  /** All groups of neighbouring nodes that belong together. */
  private *groups(isOne: (k: number) => boolean): Generator<readonly number[]> {
    const { n } = this;
    const seen = new Uint8Array(n * n);
    const group: number[] = [];
    for (let start = 0; start < seen.length; start++) {
      if (seen[start] || !isOne(start)) continue;
      group.length = 0;
      group.push(start);
      seen[start] = 1;
      for (let at = 0; at < group.length; at++) {
        const k = group[at]!;
        const i = k % n;
        for (const next of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) {
          if (next < 0 || next >= seen.length || seen[next] || !isOne(next)) continue;
          seen[next] = 1;
          group.push(next);
        }
      }
      yield group;
    }
  }

  /**
   * Fills up islands of only a few nodes: scraps between two streets that would only look like dirt. The margin is
   * wider than `most` nodes, also after smoothing, so that neighbouring chunks agree about every scrap at their border.
   */
  dropScraps(f: Field, most = MARGIN - 2): Field {
    for (const group of this.groups((k) => f[k]! > 0)) if (group.length <= most) for (const k of group) f[k] = -0.5;
    return f;
  }

  /**
   * Closes holes that are at most so many metres long and wide. Where several ways meet, slivers of bare ground are left between them. Such a
   * hole ends before the margin does, so neighbouring chunks agree about every one at their border.
   */
  closeHoles(f: Field, longestM: number): Field {
    const { n } = this;
    const most = Math.min(MARGIN - 2, Math.floor(longestM / this.step));
    for (const group of this.groups((k) => f[k]! <= 0)) {
      if (group.length > most * most) continue;
      const columns = group.map((k) => k % n);
      const rows = group.map((k) => Math.floor(k / n));
      const [i0, i1, j0, j1] = [Math.min(...columns), Math.max(...columns), Math.min(...rows), Math.max(...rows)];
      // whatever touches the end of the grid may go on behind it
      if (i0 === 0 || j0 === 0 || i1 === n - 1 || j1 === n - 1 || i1 - i0 >= most || j1 - j0 >= most) continue;
      for (const k of group) f[k] = 0.5;
    }
    return f;
  }

  /** Value between the nodes. */
  sample(f: Field, x: number, y: number): number {
    const u = Math.min(this.n - 1.001, Math.max(0, (x - this.x0) / this.step + MARGIN));
    const v = Math.min(this.n - 1.001, Math.max(0, (y - this.y0) / this.step + MARGIN));
    const i = Math.floor(u);
    const j = Math.floor(v);
    const k = j * this.n + i;
    const [s, t] = [u - i, v - j];
    return (f[k]! * (1 - s) + f[k + 1]! * s) * (1 - t) + (f[k + this.n]! * (1 - s) + f[k + this.n + 1]! * s) * t;
  }
}
