import { TAU } from '../geometry/math.ts';
import type { Canvas2d } from './pen.ts';

/** Drawing helpers for faces. The box of an eye or a mouth is -1..1 in both axes with y down. */
export function ellipse(c: Canvas2d, x: number, y: number, rx: number, ry: number, turn = 0): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, turn, 0, TAU);
}

export function trace(c: Canvas2d, points: readonly (readonly number[])[]): void {
  c.beginPath();
  points.forEach(([x, y], i) => {
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  c.closePath();
}

/** Stroke along a quadratic curve [x0, y0, cx, cy, x1, y1] whose width changes from w0 through w1 to w2. */
export function brush(c: Canvas2d, curve: readonly number[], w0: number, w1: number, w2: number): void {
  const [x0, y0, cx, cy, x1, y1] = curve;
  const left: number[][] = [];
  const right: number[][] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1;
    const y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const dx = 2 * u * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * u * (cy - y0) + 2 * t * (y1 - cy);
    const l = Math.hypot(dx, dy) || 1;
    const w = (u * u * w0 + 2 * u * t * w1 + t * t * w2) / 2;
    left.push([x - (dy / l) * w, y + (dx / l) * w]);
    right.push([x + (dy / l) * w, y - (dx / l) * w]);
  }
  trace(c, [...left, ...right.reverse()]);
  c.fill();
  for (const [x, y, w] of [
    [x0, y0, w0],
    [x1, y1, w2],
  ]) {
    ellipse(c, x, y, w / 2, w / 2);
    c.fill();
  }
}

/** Four-pointed twinkle, the family signature of the game. */
export function sparkle(c: Canvas2d, x: number, y: number, r: number, k = 0.55): void {
  const points: number[][] = [];
  for (let i = 0; i <= 40; i++) {
    const a = (i / 40) * TAU;
    const p = Math.cos(a);
    const q = Math.sin(a);
    const m = r * (Math.abs(p) ** k + Math.abs(q) ** k) ** (-1 / k);
    points.push([x + p * m, y + q * m]);
  }
  trace(c, points);
}
