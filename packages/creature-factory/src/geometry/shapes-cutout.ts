import { clamp, lerp, range, steps } from './math.ts';
import { leastPoints, outline, type Point2 } from './outlines.ts';
import { Patch } from './patch.ts';
import { roundings, segments, segmentsAround, tuneQuality } from './profile.ts';
import type { SlabSpec } from './shapes-flat.ts';

/** Where all ways begin; must lie inside the outline. */
const MIDDLE = -1;

interface CutRow {
  /** Which bend of the shortest way the points of this row stand on; none = on the rim. */
  bend?: number;
  inset: number;
  z: number;
}

/**
 * A slab for outlines with necks and undercuts (puzzle pieces, hooks, keys), whose plain fan of triangles would
 * fill the gaps: here every point of the rim is reached on the shortest way through the inside. The faces stay flat.
 */
export function cutout(s: SlabSpec, quality: number): Patch {
  const size = s.size ?? [1, 1];
  const half = Math.max(...size) / 2;
  const q = tuneQuality(quality, half);
  const h = (s.depth ?? 0.1) / 2;
  const bevel = Math.min(s.bevel ?? 0.04, h);
  const least = leastPoints(s.out, s);
  const n = segments(s.nu, Math.round(clamp(segmentsAround(half, q) * 3, least, 128)), q, least);
  const rim = outline(s.out, { ...s, size }, n)
    .map(([x, y]) => [x * size[0], y * size[1]])
    .reverse();
  const core = innerRim(rim, bevel);
  const ways = shortestWays(rim, bevel * 0.15);
  const bends = Math.max(...ways.map((way) => way.length));
  const rows = cutRows(bends, h, bevel, roundings(bevel > 0.03 ? 4 : bevel < 0.015 ? 2 : 3, q), s.half ?? false);
  const patch = new Patch(
    steps(n + 1),
    rows.map((_, j) => j / (rows.length - 1)),
    { poleA: true, poleB: true },
  );
  rows.forEach(({ bend, inset, z }, j) => {
    for (let k = 0; k <= n; k++) {
      const i = k % n;
      const [x, y] =
        bend === undefined
          ? rim[i].map((from, axis) => lerp(from, core[i][axis], inset / bevel))
          : (core[ways[i][bend - 1 - bends + ways[i].length]] ?? [0, 0]);
      patch.set(k, j, x, y, z);
      const t = (j * (n + 1) + k) * 2;
      patch.uvs[t] = 0.5 + x / size[0];
      patch.uvs[t + 1] = 0.5 + y / size[1];
    }
  });
  patch.planar = true;
  patch.window = [size[0], size[1]];
  patch.fans = [bends, rows.length - 1 - bends];
  patch.backFrom = rows.findIndex(({ z }) => z < h - bevel - 1e-9);
  // the colour of the edge starts where the rounding has turned halfway to the side, as on a slab
  const steep = ({ bend, inset }: CutRow) => bend === undefined && inset <= bevel * 0.4;
  const turned = rows.findIndex(steep);
  patch.edge = [turned, rows.findIndex((row, j) => j > turned && !steep(row))];
  return patch;
}

/** From the middle of the front over the rounded rim to the middle of the back. */
function cutRows(bends: number, h: number, bevel: number, arc: number, half: boolean): CutRow[] {
  const angles = range(arc + 1).map((k) => (k / arc) * (Math.PI / 2));
  const front = range(bends + 1).map((bend) => ({ bend, inset: bevel, z: h }));
  const back = range(bends + 1).map((k) => ({ bend: bends - k, inset: bevel, z: -h }));
  const over = angles.map((a) => ({ inset: bevel * (1 - Math.sin(a)), z: h - bevel * (1 - Math.cos(a)) }));
  const under = angles
    .slice(h - bevel > 0.004 ? 0 : 1)
    .map((a) => ({ inset: bevel * (1 - Math.cos(a)), z: -h + bevel * (1 - Math.sin(a)) }));
  return [...front, ...over, ...(half ? [{ inset: 0, z: -h }] : under), ...back];
}

/** The outline moved inwards by the bevel; where a tip is too thin for that, its points meet in one place. */
function innerRim(rim: Point2[], bevel: number): Point2[] {
  const n = rim.length;
  const core = rim.map(([x, y], i) => {
    const [ax, ay] = rim[(i + n - 1) % n];
    const [bx, by] = rim[(i + 1) % n];
    const length = Math.hypot(bx - ax, by - ay) || 1;
    return [x + ((by - ay) / length) * bevel, y - ((bx - ax) / length) * bevel];
  });
  for (let round = 0; round < 24; round++) {
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      const reversed =
        (rim[k][0] - rim[i][0]) * (core[k][0] - core[i][0]) + (rim[k][1] - rim[i][1]) * (core[k][1] - core[i][1]) < 0;
      if (reversed) core[i] = core[k] = [(core[i][0] + core[k][0]) / 2, (core[i][1] + core[k][1]) / 2];
    }
  }
  return core;
}

const distance = (a: Point2, b: Point2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Positive when a, b, c turn to the left. */
const turn = (a: Point2, b: Point2, c: Point2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);

/** For every point of a clockwise outline the corners around which the shortest way from the middle bends. */
function shortestWays(rim: Point2[], tolerance: number): number[][] {
  const n = rim.length;
  const place = (i: number): Point2 => (i === MIDDLE ? [0, 0] : rim[i]);
  // a way only bends around corners that point into the shape
  const corners = range(n).filter((i) => turn(rim[(i + n - 1) % n], rim[i], rim[(i + 1) % n]) > 1e-9);
  const length = new Map<number, number>([[MIDDLE, 0]]);
  const before = new Map<number, number>();
  const open = new Set(corners);
  for (let nearest: number | undefined = MIDDLE; nearest !== undefined; ) {
    for (const corner of open) {
      const way = length.get(nearest)! + distance(place(nearest), rim[corner]);
      if (way < (length.get(corner) ?? Infinity) && sees(rim, nearest, corner)) {
        length.set(corner, way);
        before.set(corner, nearest);
      }
    }
    nearest = [...open].filter((c) => length.has(c)).sort((a, b) => length.get(a)! - length.get(b)!)[0];
    if (nearest !== undefined) open.delete(nearest);
  }
  const ways = rim.map((point, i) => {
    let last = MIDDLE;
    let best = Infinity;
    for (const [corner, way] of length) {
      const whole = way + distance(place(corner), point);
      if (corner !== i && whole < best && sees(rim, corner, i)) {
        best = whole;
        last = corner;
      }
    }
    const way: number[] = [];
    for (let k = last; k !== MIDDLE; k = before.get(k)!) way.unshift(k);
    return straighten([MIDDLE, ...way, i], place, tolerance).slice(1, -1);
  });
  // the last point before a corner takes the longer way too: the triangles of a grid all lean to the same side
  return ways.map((way, i) => (ways[(i + 1) % n].length > way.length ? ways[(i + 1) % n] : way));
}

/** Whether the straight line between two points of the outline (or its middle) stays inside. */
function sees(rim: Point2[], from: number, to: number): boolean {
  const n = rim.length;
  if (from !== MIDDLE && ((from + 1) % n === to || (to + 1) % n === from)) return true;
  const a = from === MIDDLE ? [0, 0] : rim[from];
  const b = rim[to];
  const [x, y] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let odd = false;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    const p = rim[i];
    const r = rim[k];
    if (p[1] > y !== r[1] > y && x < ((r[0] - p[0]) * (y - p[1])) / (r[1] - p[1]) + p[0]) odd = !odd;
    if (i === from || i === to || k === from || k === to) continue;
    if (turn(a, b, p) * turn(a, b, r) < 0 && turn(p, r, a) * turn(p, r, b) < 0) return false;
  }
  return odd;
}

/** Leaves out the corners of a rounding that the way only brushes. */
function straighten(way: number[], place: (i: number) => Point2, tolerance: number): number[] {
  const [a, b] = [place(way[0]), place(way[way.length - 1])];
  const aside = way.map((k) => Math.abs(turn(a, b, place(k))) / (distance(a, b) || 1));
  const widest = aside.indexOf(Math.max(...aside));
  if (aside[widest] < tolerance) return [way[0], way[way.length - 1]];
  return [
    ...straighten(way.slice(0, widest + 1), place, tolerance).slice(0, -1),
    ...straighten(way.slice(widest), place, tolerance),
  ];
}
