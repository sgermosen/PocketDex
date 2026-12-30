/**
 * Ribbon shapes and how a finger drawing is judged. The drawing happens on the glass, over a creature
 * that sits still, without a timer. Accuracy only changes the sparkle: a wobbly ribbon is drawn again.
 */

import { BALANCE } from './balance.ts';
import type { Vec2 } from './geo.ts';
import { distance } from './geo.ts';
import type { SealId } from './ids.ts';

const TAU = Math.PI * 2;
const curve = (f: (t: number) => Vec2, n = 72): Vec2[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

const polyline = (corners: Vec2[], n = 72): Vec2[] => {
  const lengths = corners.slice(1).map((c, i) => Math.hypot(c.x - corners[i]!.x, c.y - corners[i]!.y));
  const total = lengths.reduce((a, b) => a + b, 0);
  return curve((t) => {
    let left = t * total;
    for (let i = 0; i < lengths.length; i++) {
      const len = lengths[i]!;
      if (left <= len || i === lengths.length - 1) {
        const k = Math.min(1, left / len);
        const a = corners[i]!;
        const b = corners[i + 1]!;
        return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      }
      left -= len;
    }
    return corners[corners.length - 1]!;
  }, n);
};

const star = (): Vec2[] => {
  const p = (i: number, r: number): Vec2 => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    return { x: 0.5 + Math.cos(a) * r, y: 0.52 + Math.sin(a) * r };
  };
  return polyline([...Array.from({ length: 10 }, (_, i) => p(i, i % 2 ? 0.2 : 0.46)), p(0, 0.46)], 100);
};

/**
 * Every shape as a dense line in a 1 x 1 box, y pointing down like on a screen.
 * The first point is where the glowing dot starts.
 */
export const SEAL_PATHS: Record<SealId, Vec2[]> = {
  circle: curve((t) => ({ x: 0.5 + Math.sin(t * TAU) * 0.42, y: 0.5 - Math.cos(t * TAU) * 0.42 })),
  wave: curve((t) => ({ x: 0.06 + t * 0.88, y: 0.5 - Math.sin(t * TAU * 1.5) * 0.26 })),
  zigzag: polyline([
    { x: 0.06, y: 0.72 },
    { x: 0.28, y: 0.26 },
    { x: 0.5, y: 0.72 },
    { x: 0.72, y: 0.26 },
    { x: 0.94, y: 0.72 },
  ]),
  drop: curve((t) => {
    const a = t * TAU;
    const pinch = Math.sin(a / 2) ** 1.6;
    return { x: 0.5 + Math.sin(a) * 0.34 * pinch * 1.05, y: 0.5 - Math.cos(a) * 0.43 };
  }),
  triangle: polyline([
    { x: 0.5, y: 0.1 },
    { x: 0.92, y: 0.84 },
    { x: 0.08, y: 0.84 },
    { x: 0.5, y: 0.1 },
  ]),
  heart: curve((t) => {
    const a = t * TAU;
    const x = 16 * Math.sin(a) ** 3;
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    return { x: 0.5 + x / 38, y: 0.46 - y / 38 };
  }, 90),
  moon: curve((t) => {
    // outer arc down, inner arc back up
    if (t < 0.58) {
      const a = -Math.PI * 0.62 - (t / 0.58) * Math.PI * 1.36 + Math.PI * 0.02;
      return { x: 0.56 + Math.cos(a) * 0.42, y: 0.5 + Math.sin(a) * 0.42 };
    }
    const k = (t - 0.58) / 0.42;
    const from = { x: 0.56 + Math.cos(-Math.PI * 1.96) * 0.42, y: 0.5 + Math.sin(-Math.PI * 1.96) * 0.42 };
    const to = { x: 0.56 + Math.cos(-Math.PI * 0.6) * 0.42, y: 0.5 + Math.sin(-Math.PI * 0.6) * 0.42 };
    const bend = Math.sin(k * Math.PI) * 0.36;
    const x = from.x + (to.x - from.x) * k;
    const y = from.y + (to.y - from.y) * k;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const l = Math.hypot(dx, dy) || 1;
    return { x: x + (dy / l) * bend, y: y - (dx / l) * bend };
  }, 90),
  spiral: curve((t) => {
    const a = t * TAU * 2.25;
    const r = 0.05 + t * 0.39;
    return { x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r };
  }, 110),
  infinity: curve((t) => {
    const a = t * TAU + Math.PI / 2;
    const d = 1 + Math.sin(a) ** 2;
    return { x: 0.5 + (Math.cos(a) * 0.46) / d, y: 0.5 + (Math.sin(a) * Math.cos(a) * 0.62) / d };
  }, 100),
  star: star(),
};

/** The two halves for a duet: one starts at each end and both meet in the middle. */
export function duetHalves(seal: SealId): [Vec2[], Vec2[]] {
  const p = SEAL_PATHS[seal];
  const mid = Math.floor(p.length / 2);
  return [p.slice(0, mid + 1), p.slice(mid).reverse()];
}

const together = (a: Vec2 | undefined, b: Vec2 | undefined): boolean => !!a && !!b && distance(a, b) < 0.1;

/** The same loop, beginning at the place that is farthest from where it began before. */
function turned(loop: Vec2[]): Vec2[] {
  const far = loop.reduce((best, p, i) => (distance(p, loop[0]!) > distance(loop[best]!, loop[0]!) ? i : best), 0);
  return [...loop.slice(far), ...loop.slice(1, far + 1)];
}

/**
 * One line for one finger, or two halves for two people. The first point of each is where its light waits. On a closed shape
 * both halves would begin at the same point, and two fingers have no room there: they chase each other round instead.
 */
export function strandsOf(seal: SealId, duet: boolean): Vec2[][] {
  if (!duet) return [SEAL_PATHS[seal]];
  const [first, second] = duetHalves(seal);
  if (!together(first[0], second[0])) return [first, second];
  return together(first[0], first.at(-1)) ? [turned(first), turned(second)] : [first, [...second].reverse()];
}

export interface TraceResult {
  /** Share of the line that was covered, 0-1. */
  cover: number;
  /** How closely the finger followed it, 0-1. */
  close: number;
  /** Overall 0-1. Only for the celebration. */
  quality: number;
  /** false = "a bit wobbly, let's draw it again". */
  ok: boolean;
}

/** Drops the points of a resting finger. */
const thin = (stroke: readonly Vec2[], step: number): Vec2[] => {
  const out: Vec2[] = [];
  for (const p of stroke) {
    const last = out.at(-1);
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= step) out.push(p);
  }
  return out;
};

const lengthOf = (line: readonly Vec2[]): number =>
  line.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - line[i - 1]!.x, p.y - line[i - 1]!.y) : 0), 0);

const segmentDistance = (p: Vec2, a: Vec2, b: Vec2): number => {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
};

/**
 * Compares a stroke (same 1 x 1 box) with a line. Direction does not matter.
 * @param tolerance 1 = normal, larger = more forgiving (BALANCE.purify.helper[..].tolerance)
 */
export function scoreTrace(line: readonly Vec2[], drawn: readonly Vec2[], tolerance = 1): TraceResult {
  const { ribbonWidth, ribbonStep, ribbonCover, ribbonClose, ribbonInk } = BALANCE.purify;
  const width = ribbonWidth * tolerance;
  // a touch screen may deliver nonsense when a hand rests on it
  const real = drawn.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  const stroke = thin(real, ribbonStep);
  if (stroke.length < 2 || !(width > 0)) return { cover: 0, close: 0, quality: 0, ok: false };
  let covered = 0;
  for (const p of line) {
    let best = Infinity;
    for (let i = 1; i < stroke.length && best > width; i++)
      best = Math.min(best, segmentDistance(p, stroke[i - 1]!, stroke[i]!));
    if (best <= width) covered++;
  }
  let error = 0;
  for (const q of stroke) {
    let best = Infinity;
    for (let i = 1; i < line.length; i++) best = Math.min(best, segmentDistance(q, line[i - 1]!, line[i]!));
    error += Math.min(1, best / (width * 2));
  }
  const cover = covered / line.length;
  const close = 1 - error / stroke.length;
  const quality = Math.max(0, Math.min(1, cover * (0.45 + 0.55 * close)));
  const scribble = lengthOf(stroke) > lengthOf(line) * ribbonInk;
  return { cover, close, quality, ok: cover >= ribbonCover && close >= ribbonClose && !scribble };
}

export function gradeOf(quality: number): 'nice' | 'great' | 'perfect' {
  const g = BALANCE.purify.grades;
  return quality >= g.perfect ? 'perfect' : quality >= g.great ? 'great' : 'nice';
}
