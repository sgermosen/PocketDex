/** Flat coordinate lists: [x0, y0, x1, y1, ...]. */

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Two phones may calculate the last digits of a sine or of Math.hypot differently. Coordinates that are rounded to
 * 1/256 m are the same on both, and with plain arithmetic and square roots everything that is made of them as well.
 */
export const exact = (v: number): number => Math.round(v * 256) / 256 || 0;

export const hypot = (x: number, y: number): number => Math.sqrt(x * x + y * y);

/** Share 0-1 along a→b that is closest to the point. */
export function shareOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return 0;
  const t = ((px - ax) * dx + (py - ay) * dy) / l2;
  if (t < 0) return 0;
  return Math.min(t, 1);
}

export function distanceToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const t = shareOnSegment(px, py, ax, ay, bx, by);
  const x = px - ax - t * (bx - ax);
  const y = py - ay - t * (by - ay);
  return Math.sqrt(x * x + y * y);
}

/** Do the segments a-b and c-d cross in their interiors? Returns the share along a-b, or -1. */
export function crossing(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): number {
  const rx = bx - ax;
  const ry = by - ay;
  const sx = dx - cx;
  const sy = dy - cy;
  const cross = rx * sy - ry * sx;
  if (Math.abs(cross) < 1e-9) return -1;
  const t = ((cx - ax) * sy - (cy - ay) * sx) / cross;
  const u = ((cx - ax) * ry - (cy - ay) * rx) / cross;
  return t > 0 && t < 1 && u > 0 && u < 1 ? t : -1;
}

export function lengthOf(p: readonly number[]): number {
  let sum = 0;
  for (let i = 2; i < p.length; i += 2) sum += hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!);
  return sum;
}

/** Marks the points of from..to that differ more than the tolerance from a straight line (Douglas-Peucker). */
function markNeeded(p: readonly number[], keep: Uint8Array, from: number, to: number, tolerance: number): void {
  const stack = [from, to];
  while (stack.length) {
    const b = stack.pop()!;
    const a = stack.pop()!;
    let worst = tolerance;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distanceToSegment(p[i * 2]!, p[i * 2 + 1]!, p[a * 2]!, p[a * 2 + 1]!, p[b * 2]!, p[b * 2 + 1]!);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (at < 0) continue;
    keep[at] = 1;
    stack.push(a, at, at, b);
  }
}

/** Fewer points for the same line. The first and the last point stay. */
export function simplify(p: readonly number[], tolerance: number): number[] {
  const n = p.length / 2;
  if (n < 3) return [...p];
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  markNeeded(p, keep, 0, n - 1, tolerance);
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2]!, p[i * 2 + 1]!);
  return out;
}

/** The same for a closed outline without a repeated last point. Starts at its lowest point, which is always a corner. */
export function simplifyRing(ring: readonly number[], tolerance: number): number[] {
  const n = ring.length / 2;
  if (n < 4) return [...ring];
  let low = 0;
  for (let i = 1; i < n; i++) {
    const dy = ring[i * 2 + 1]! - ring[low * 2 + 1]!;
    if (dy < 0 || (dy === 0 && ring[i * 2]! < ring[low * 2]!)) low = i;
  }
  const p: number[] = [];
  for (let k = 0; k <= n; k++) p.push(ring[((low + k) % n) * 2]!, ring[((low + k) % n) * 2 + 1]!);
  let far = 1;
  let best = -1;
  for (let i = 1; i < n; i++) {
    const d = hypot(p[i * 2]! - p[0]!, p[i * 2 + 1]! - p[1]!);
    if (d > best) {
      best = d;
      far = i;
    }
  }
  const keep = new Uint8Array(n + 1);
  keep[0] = 1;
  keep[far] = 1;
  markNeeded(p, keep, 0, far, tolerance);
  markNeeded(p, keep, far, n, tolerance);
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2]!, p[i * 2 + 1]!);
  return out;
}

/** Cuts a line into the pieces for which `share` returns a range of every segment. */
function cut(
  p: readonly number[],
  range: (ax: number, ay: number, bx: number, by: number) => readonly [number, number] | null,
): number[][] {
  const out: number[][] = [];
  let run: number[] = [];
  const finish = (): void => {
    if (run.length >= 4) out.push(run);
    run = [];
  };
  for (let i = 2; i < p.length; i += 2) {
    const ax = p[i - 2]!;
    const ay = p[i - 1]!;
    const bx = p[i]!;
    const by = p[i + 1]!;
    const r = range(ax, ay, bx, by);
    if (!r) {
      finish();
      continue;
    }
    if (r[0] > 0) finish();
    if (!run.length) run.push(ax + (bx - ax) * r[0], ay + (by - ay) * r[0]);
    if (r[1] > r[0]) run.push(ax + (bx - ax) * r[1], ay + (by - ay) * r[1]);
    if (r[1] < 1) finish();
  }
  finish();
  return out;
}

/** The parts of a line inside the disc around 0, 0. */
export const cutLineToDisc = (p: readonly number[], radius: number): number[][] =>
  cut(p, (ax, ay, bx, by) => {
    const dx = bx - ax;
    const dy = by - ay;
    const a = dx * dx + dy * dy;
    const c = ax * ax + ay * ay - radius * radius;
    if (a === 0) return c <= 0 ? [0, 1] : null;
    const b = ax * dx + ay * dy;
    const root = b * b - a * c;
    if (root <= 0) return null;
    const s = Math.sqrt(root);
    const from = Math.max(0, (-b - s) / a);
    const to = Math.min(1, (-b + s) / a);
    return from < to ? [from, to] : null;
  });

/** The parts of a line inside a box (Liang-Barsky). */
export const cutLineToBox = (p: readonly number[], box: Box): number[][] =>
  cut(p, (ax, ay, bx, by) => {
    let from = 0;
    let to = 1;
    const side = (d: number, q: number): boolean => {
      if (d === 0) return q >= 0;
      const t = q / d;
      if (d < 0) from = Math.max(from, t);
      else to = Math.min(to, t);
      return from <= to;
    };
    const dx = bx - ax;
    const dy = by - ay;
    return side(-dx, ax - box.x0) && side(dx, box.x1 - ax) && side(-dy, ay - box.y0) && side(dy, box.y1 - ay)
      ? [from, to]
      : null;
  });
