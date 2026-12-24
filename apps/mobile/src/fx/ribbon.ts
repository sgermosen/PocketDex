/** Geometry of a satin ribbon: a line of points becomes a band that turns around itself. All functions run on the UI thread. */

export interface RibbonPoint {
  x: number;
  y: number;
}
/** A stretch of band that shows the same side, as two edges. front = the shiny side looks up. */
export interface RibbonRun {
  front: boolean;
  left: RibbonPoint[];
  right: RibbonPoint[];
}

/** Adds a point only when the finger has really moved. Keeps the newest `most` points. */
export function addPoint(points: readonly RibbonPoint[], next: RibbonPoint, gap = 5, most = 160): RibbonPoint[] {
  'worklet';
  const last = points[points.length - 1];
  if (last && Math.hypot(next.x - last.x, next.y - last.y) < gap) return points as RibbonPoint[];
  // a light pull towards the last point takes the shaking out of small hands
  const calm = last ? { x: last.x + (next.x - last.x) * 0.82, y: last.y + (next.y - last.y) * 0.82 } : next;
  return [...points.slice(Math.max(0, points.length + 1 - most)), calm];
}

/** The same line with points at even distances, so that the turns are even too. */
export function evenly(points: readonly RibbonPoint[], step: number): RibbonPoint[] {
  'worklet';
  const first = points[0];
  if (!first) return [];
  const out: RibbonPoint[] = [first];
  let rest = step;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    let at = rest;
    while (at <= length) {
      const s = at / length;
      out.push({ x: a.x + (b.x - a.x) * s, y: a.y + (b.y - a.y) * s });
      at += step;
    }
    rest = at - length;
  }
  return out;
}

/** Rounds the corners of a hand-drawn line (Chaikin). The ends stay where they are. */
export function smooth(points: readonly RibbonPoint[], rounds = 2): RibbonPoint[] {
  'worklet';
  let line = points as RibbonPoint[];
  for (let round = 0; round < rounds && line.length > 2; round++) {
    const next: RibbonPoint[] = [line[0]!];
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!;
      const b = line[i]!;
      if (i > 1) next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      if (i < line.length - 1) next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    next.push(line[line.length - 1]!);
    line = next;
  }
  return line;
}

export interface BandOptions {
  width: number;
  /** Points between two half turns. */
  turnEvery: number;
  /** Moves the turns along the ribbon while it hangs in the air. */
  phase: number;
}
/** Even seen from the side, satin has a body. */
const THIN = 0.2;

/** Width of the band at a place, signed: negative shows the back. Thin at both ends. */
export function bandWidth(at: number, total: number, { width, turnEvery, phase }: BandOptions): number {
  'worklet';
  const end = Math.min(1, Math.max(0, Math.min(at, total - at) / (width * 1.5)));
  const turn = Math.cos((at / turnEvery) * Math.PI + phase);
  // lies flat most of the way and turns quickly
  const open = Math.min(1, Math.abs(turn) ** 0.6 * 1.12);
  return width * (0.1 + 0.9 * Math.sin((end * Math.PI) / 2)) * (THIN + (1 - THIN) * open) * (turn < 0 ? -1 : 1);
}

/** Turns the line into stretches of band. Neighbours share their last two corners, so there is never a gap. */
export function band(points: readonly RibbonPoint[], step: number, options: BandOptions): RibbonRun[] {
  'worklet';
  const n = points.length;
  if (n < 2) return [];
  const total = (n - 1) * step;
  const runs: RibbonRun[] = [];
  let run: RibbonRun | null = null;
  for (let i = 0; i < n; i++) {
    const before = points[Math.max(0, i - 1)]!;
    const after = points[Math.min(n - 1, i + 1)]!;
    const here = points[i]!;
    const length = Math.hypot(after.x - before.x, after.y - before.y) || 1;
    const half = bandWidth(i * step, total, options) / 2;
    const nx = (-(after.y - before.y) / length) * Math.abs(half);
    const ny = ((after.x - before.x) / length) * Math.abs(half);
    const left = { x: here.x + nx, y: here.y + ny };
    const right = { x: here.x - nx, y: here.y - ny };
    const front = half >= 0;
    if (!run || run.front !== front) {
      run?.left.push(left);
      run?.right.push(right);
      run = { front, left: [], right: [] };
      runs.push(run);
    }
    run.left.push(left);
    run.right.push(right);
  }
  return runs;
}

/** The first part of a line, for a ribbon that draws itself. share 0-1. */
export function partOf(points: readonly RibbonPoint[], share: number): RibbonPoint[] {
  'worklet';
  const n = points.length;
  if (share >= 1 || n < 2) return points as RibbonPoint[];
  if (share <= 0) return [];
  const at = share * (n - 1);
  const whole = Math.floor(at);
  const a = points[whole]!;
  const b = points[Math.min(n - 1, whole + 1)]!;
  return [...points.slice(0, whole + 1), { x: a.x + (b.x - a.x) * (at - whole), y: a.y + (b.y - a.y) * (at - whole) }];
}
