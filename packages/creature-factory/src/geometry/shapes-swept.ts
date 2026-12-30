import {
  clamp,
  cross,
  dot,
  normalize,
  range,
  splineAt,
  splinePointAt,
  steps,
  subtract,
  TAU,
  type Vec3,
} from './math.ts';
import { outline } from './outlines.ts';
import { Patch } from './patch.ts';
import {
  type Flute,
  fluteAt,
  lengthParameters,
  type Row,
  resample,
  roundings,
  segments,
  segmentsAround,
  squircle,
  tuneQuality,
  withCuts,
} from './profile.ts';

export interface TubeSpec {
  path: number[][];
  r?: number | number[];
  asp?: number[];
  up?: number[] | 'out';
  coils?: number;
  caps?: number[];
  capSeg?: number;
  sec?: number;
  flute?: Flute;
  nu?: number;
  nv?: number;
  cuts?: number[];
}

/**
 * Swept tube through path points. r: radius or list of radii spread evenly along the path.
 * asp: [width, thickness] multipliers of the section, up: direction of the thickness axis ([x,y,z], or
 * "out" for ribbons that curl: the flat side faces away from the middle of each turn),
 * caps: roundness of both ends (1 = hemisphere), sec: section squareness.
 */
export function tube(s: TubeSpec, quality: number): Patch {
  const path = s.path.map((p) => (p.length === 2 ? [p[0], p[1], 0] : p));
  const radii = Array.isArray(s.r) ? s.r : [s.r ?? 0.1];
  const dense = Math.max(64, path.length * 12);
  const fine = range(dense + 1).map((i) => splinePointAt(path, i / dense));
  const total = fine.reduce((sum, p, i) => (i ? sum + Math.hypot(...subtract(p, fine[i - 1])) : 0), 0);
  const mean = radii.reduce((a, b) => a + b, 0) / radii.length;
  const q = tuneQuality(quality, Math.max(mean, total * 0.2));
  const [ax, ay] = s.asp ?? [1, 1];
  const automatic = clamp((total / Math.max(mean, 0.04)) * 1.5 + path.length, 4, 26);
  const m = segments(s.nv, Math.round(automatic * Math.sqrt(q)), q, 3);
  const points = resample(fine, m + 1, s.up === 'out' ? 0 : mean * 2.2);
  const rows = sweepRows(points, radii, s);
  const caps = s.caps ?? [1, 1];
  const capRows = s.capSeg ?? roundings(mean > 0.12 ? 4 : mean > 0.04 ? 3 : 2, q, 2);
  const cap = (row: Row, direction: number, amount: number): Row[] =>
    range(capRows).map((i) => {
      const a = ((i + 1) / capRows) * (Math.PI / 2);
      const o = row[3] * amount * Math.sin(a) * direction;
      return [
        row[0] + row[10] * o,
        row[1] + row[11] * o,
        row[2] + row[12] * o,
        i === capRows - 1 ? 0 : row[3] * Math.cos(a),
        ...row.slice(4),
      ];
    });
  const joined = [...cap(rows[0], -1, caps[0]).reverse(), ...rows, ...cap(rows[m], 1, caps[1])];
  const [all, vs] = withCuts(joined, lengthParameters(joined), s.cuts);
  const nu = segments(s.nu, segmentsAround(Math.max(...radii) * Math.max(ax, ay) * 0.9, q), q, 6) + 1;
  const us = steps(nu);
  const patch = new Patch(us, vs, { poleA: true, poleB: true });
  const e = s.sec ?? 2;
  all.forEach((row, j) => {
    for (let i = 0; i < nu; i++) {
      const a = us[i] * TAU;
      const c = Math.cos(a);
      const n = Math.sin(a);
      const g = row[3] * squircle(c, n, e) * (s.flute ? 1 + fluteAt(s.flute, us[i], vs[j]) : 1);
      const x = c * g * ay;
      const y = n * g * ax;
      patch.set(
        i,
        j,
        row[0] + row[4] * x + row[7] * y,
        row[1] + row[5] * x + row[8] * y,
        row[2] + row[6] * x + row[9] * y,
      );
    }
  });
  return patch;
}

/** The outside of the curl at every point, seen over a third of a turn, and how much it curls there: 0 is straight. */
function turnsOf(points: Row[], coils: number): { side: Vec3; bend: number }[] {
  const m = points.length - 1;
  const w = Math.max(1, Math.round(m / coils / 6));
  return points.map((_, i) => {
    const k = Math.min(m - w, Math.max(w, i));
    const [a, b, c] = [points[k - w], points[k + w], points[k]];
    const bow: Vec3 = [2 * c[0] - a[0] - b[0], 2 * c[1] - a[1] - b[1], 2 * c[2] - a[2] - b[2]];
    const straight = Math.hypot(...subtract(b, a)) || 1;
    return { side: normalize(bow), bend: Math.min(1, (Math.hypot(...bow) / straight) * 8) };
  });
}

/** Rows of [point, radius, thickness axis, width axis, tangent] with as little twist as possible. */
function sweepRows(points: Row[], radii: number[], s: TubeSpec): Row[] {
  const m = points.length - 1;
  const along = lengthParameters(points);
  const turns = s.up === 'out' ? turnsOf(points, s.coils ?? 3) : [];
  const flat = Math.min(...(s.asp ?? [1])) < Math.max(...(s.asp ?? [1])) / 2;
  const rows: Row[] = [];
  let normal: Vec3 | null = null;
  for (let i = 0; i <= m; i++) {
    const tangent = normalize(subtract(points[Math.min(m, i + 1)], points[Math.max(0, i - 1)]));
    let reference: readonly number[] =
      s.up && s.up !== 'out' ? s.up : (normal ?? (Math.abs(tangent[2]) < 0.9 ? [0, 0, -1] : [0, 1, 0]));
    if (s.up === 'out') {
      const { side, bend } = turns[i];
      if (normal) {
        // where a flat ribbon curls the other way, its other side is the outside: turning it round would pinch it
        const other = flat && dot(normal, side) < 0 ? -bend : bend;
        reference = normalize([normal[0] + side[0] * other, normal[1] + side[1] * other, normal[2] + side[2] * other]);
      } else {
        reference = turns.find((t) => t.bend > 0.2 && Math.abs(dot(t.side, tangent)) < 0.9)?.side ?? reference;
      }
    }
    const d = dot(reference, tangent);
    normal = normalize([reference[0] - tangent[0] * d, reference[1] - tangent[1] * d, reference[2] - tangent[2] * d]);
    const side = cross(tangent, normal);
    rows.push([...points[i], Math.max(0.002, splineAt(radii, along[i])), ...normal, ...side, ...tangent]);
  }
  return rows;
}

export interface LoopSpec {
  out: string | number[][];
  size?: number[];
  r: number;
  asp?: number[];
  nu?: number;
  nv?: number;
  [option: string]: unknown;
}

/** Tube that follows a closed outline in the xy plane: piping, trims, frames. */
export function loop(s: LoopSpec, quality: number): Patch {
  const size = s.size ?? [1, 1];
  const half = Math.max(...size) / 2;
  const q = tuneQuality(quality, half);
  const n = segments(s.nu, Math.round(clamp(segmentsAround(half, q) * 1.5, 12, 72)), q, 10);
  const points = outline(s.out, { ...s, size }, n)
    .map(([x, y]) => [x * size[0], y * size[1]])
    .reverse();
  const nv = segments(s.nv, 7, q, 5) + 1;
  const vs = steps(nv);
  const patch = new Patch(steps(n + 1), vs, { wrapV: true });
  const [ax, ay] = s.asp ?? [1, 1];
  for (let i = 0; i <= n; i++) {
    const c = points[i % n];
    const a = points[(i + n - 1) % n];
    const b = points[(i + 1) % n];
    const t = normalize([b[0] - a[0], b[1] - a[1], 0]);
    // outward for a clockwise loop
    const o = [-t[1], t[0]];
    for (let j = 0; j < nv; j++) {
      const w = vs[j] * TAU;
      const d = Math.cos(w) * s.r * ax;
      patch.set(i, j, c[0] + o[0] * d, c[1] + o[1] * d, -Math.sin(w) * s.r * ay);
    }
  }
  return patch;
}
