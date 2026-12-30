import { clamp, lerp, smooth } from './math.ts';

/** Helpers shared by all shape generators: how many segments, where the rows go, ribs and cuts. */

export type Row = number[];

/** Ribs, pleats, piped cream, petals around a lathe, tube or ring. */
export interface Flute {
  n: number;
  a: number;
  from?: number;
  to?: number;
  edge?: number;
  twist?: number;
  phase?: number;
  sharp?: number;
  crest?: boolean | number;
  grow?: number;
  fade?: number;
  fine?: number;
}

/**
 * Segments around a shape of a given radius: about the same distance to the true curve everywhere, but never
 * so few that the corners show.
 */
export const segmentsAround = (radius: number, quality: number): number =>
  Math.round(clamp((8 + 34 * Math.max(radius, 0.004) ** 0.68) * quality, 6, 60));

/** Over budget, small parts give up detail first; with triangles to spare, big silhouettes gain the most. */
export const tuneQuality = (quality: number, radius: number): number =>
  quality ** (quality < 1 ? lerp(1.7, 0.5, smooth(0.05, 0.4, radius)) : lerp(0.5, 1.4, smooth(0.05, 0.4, radius)));

/** Explicit segment counts are written for quality 1 and follow it, like the automatic ones. */
export const segments = (wanted: number | undefined, automatic: number, quality: number, least = 5): number =>
  Math.max(least, wanted === undefined ? automatic : Math.round(wanted * quality));

/**
 * Rows of a rounded edge or of the end of a tube. Over budget they go first: a bevel of two rows looks like one of four,
 * while an outline that loses half of its points has corners.
 */
export const roundings = (full: number, quality: number, least = 1): number =>
  Math.max(least, Math.min(full, Math.ceil(full * quality - 0.25)));

/** Columns that all ribs need together: `each` for every one at full detail, fewer in pairs of crest and valley. */
export const aroundRibs = ({ n }: Flute, each: number, quality: number): number =>
  n * (quality < 1 ? 2 * Math.max(1, Math.round((each * Math.sqrt(quality)) / 2)) : each);

/** Ribs only stay crisp when the grid is a multiple of their number. */
export const onRibs = (flute: Flute | undefined, n: number): number =>
  flute && flute.n > 5 ? Math.max(2, Math.round(n / flute.n)) * flute.n : n;

/** Adds duplicated rows at the requested v, so that colour bands stay crisp. */
export function withCuts(rows: Row[], vs: number[], cuts: readonly number[] | undefined): [Row[], number[]] {
  if (!cuts?.length) return [rows, vs];
  const outRows = rows.slice();
  const outVs = vs.slice();
  for (const cut of [...new Set(cuts)].filter((c) => c > 0.001 && c < 0.999)) {
    let j = 0;
    while (j < outVs.length - 2 && outVs[j + 1] < cut) j++;
    const f = (cut - outVs[j]) / (outVs[j + 1] - outVs[j] || 1);
    const row = outRows[j].map((x, k) => lerp(x, outRows[j + 1][k], f));
    outRows.splice(j + 1, 0, row, row.slice());
    outVs.splice(j + 1, 0, cut - 1e-5, cut + 1e-5);
  }
  return [outRows, outVs];
}

/** Superellipse radius multiplier: 2 round, 4 squircle, 8 almost square. */
export const squircle = (c: number, s: number, e: number): number =>
  e === 2 ? 1 : (Math.abs(c) ** e + Math.abs(s) ** e) ** (-1 / e);

/** Turns [r, y, fillet?] points into a polyline with rounded corners and short enough segments. */
export function roundedProfile(
  points: readonly Row[],
  round: number,
  longest: number,
  { fine = 3, quality = 1 } = {},
): Row[] {
  const out: Row[] = [points[0].slice(0, 2)];
  const push = (p: Row): void => {
    const from = out[out.length - 1];
    const distance = Math.hypot(p[0] - from[0], p[1] - from[1]);
    if (distance < 1e-5) return;
    const n = Math.max(1, Math.round(distance / longest));
    for (let k = 1; k <= n; k++) out.push([lerp(from[0], p[0], k / n), lerp(from[1], p[1], k / n)]);
  };
  for (let i = 1; i < points.length - 1; i++) {
    const [before, corner, after] = [points[i - 1], points[i], points[i + 1]];
    const la = Math.hypot(before[0] - corner[0], before[1] - corner[1]) || 1e-6;
    const lb = Math.hypot(after[0] - corner[0], after[1] - corner[1]) || 1e-6;
    const d = Math.min(corner[2] ?? round, la * 0.49, lb * 0.49);
    if (d < 1e-4) {
      push(corner.slice(0, 2));
      continue;
    }
    const a = [corner[0] + ((before[0] - corner[0]) / la) * d, corner[1] + ((before[1] - corner[1]) / la) * d];
    const b = [corner[0] + ((after[0] - corner[0]) / lb) * d, corner[1] + ((after[1] - corner[1]) / lb) * d];
    push(a);
    const arc = roundings(d > 0.05 ? fine + 2 : fine, quality);
    for (let k = 1; k <= arc; k++) {
      const t = k / arc;
      const w = 1 - t;
      out.push([
        w * w * a[0] + 2 * w * t * corner[0] + t * t * b[0],
        w * w * a[1] + 2 * w * t * corner[1] + t * t * b[1],
      ]);
    }
  }
  push(points[points.length - 1].slice(0, 2));
  return out;
}

export function fluteAt(f: Flute, u: number, v: number): number {
  const from = f.from ?? 0;
  const to = f.to ?? 1;
  const edge = f.edge ?? 0.12;
  const turn = u + ((f.twist ?? 0) / 360) * v;
  const envelope =
    smooth(from - 1e-6, from + edge, v) *
    (1 - smooth(to - edge, to + 1e-6, v)) *
    (f.grow ? v ** f.grow : 1) *
    (f.fade ? (1 - v) ** f.fade : 1);
  let wave = Math.cos(turn * Math.PI * 2 * f.n + (f.phase ?? 0));
  if (f.sharp) wave = Math.sign(wave) * Math.abs(wave) ** (1 / f.sharp);
  // round lobes with thin valleys between them
  if (f.crest) wave = Math.abs(Math.cos(turn * Math.PI * f.n + (f.phase ?? 0))) * 2 - 1;
  return f.a * wave * envelope;
}

/** Position 0..1 of every row along the shape, by distance. */
export function lengthParameters(rows: readonly Row[]): number[] {
  const vs = [0];
  for (let j = 1; j < rows.length; j++) {
    const d = rows[j].slice(0, 3).map((x, k) => x - rows[j - 1][k]);
    vs.push(vs[j - 1] + Math.hypot(...d));
  }
  const total = vs[vs.length - 1] || 1;
  return vs.map((x) => x / total);
}

/** Like lengthParameters, but every radian of turning counts as `bend` units of length. */
function turnParameters(points: readonly Row[], bend: number): number[] {
  const vs = [0];
  let before: number[] | null = null;
  for (let j = 1; j < points.length; j++) {
    const d = points[j].map((x, k) => x - points[j - 1][k]);
    const l = Math.hypot(...d) || 1e-9;
    const direction = d.map((x) => x / l);
    const cosine = before ? direction.reduce((sum, x, k) => sum + x * (before as number[])[k], 0) : 1;
    vs.push(vs[j - 1] + l + Math.acos(clamp(cosine, -1, 1)) * bend);
    before = direction;
  }
  return vs.map((x) => x / vs[vs.length - 1]);
}

/** n points along a polyline, evenly spaced; with `bend` > 0 they crowd where the line turns. */
export function resample(points: readonly Row[], n: number, bend = 0): Row[] {
  const t = bend ? turnParameters(points, bend) : lengthParameters(points);
  const out: Row[] = [];
  let k = 0;
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1);
    while (k < points.length - 2 && t[k + 1] < x) k++;
    const f = clamp((x - t[k]) / (t[k + 1] - t[k] || 1));
    out.push(points[k].map((a, c) => lerp(a, points[k + 1][c], f)));
  }
  return out;
}
