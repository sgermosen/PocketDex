import type { Piece } from '../assemble.ts';
import { cross, dot, lerp, normalize, subtract, type Vec3 } from '../geometry/math.ts';
import type { Patch } from '../geometry/patch.ts';
import type { Rgb } from '../paint/color.ts';
import type { Canvas2d } from '../paint/pen.ts';
import type { Placed } from './packing.ts';

/**
 * Soft paint on the skin itself: blush and the shade around the eyes. They cannot be stickers, because the
 * engine of the app darkens everything that is half transparent.
 */
export interface Airbrush {
  hosts: readonly Piece[];
  at: Vec3;
  right: Vec3;
  up: Vec3;
  out: Vec3;
  rx: number;
  ry: number;
  color: Rgb;
  /** [distance 0..1, opacity], from the middle to the rim. */
  stops: readonly (readonly [number, number])[];
}

/** Aims at the middle of a sticker. */
export function airbrush(over: Patch, brush: Omit<Airbrush, 'at' | 'right' | 'up' | 'out'>): Airbrush {
  const { point, normal } = over.at(0.5, 0.5);
  const across = subtract(over.at(0.9, 0.5).point, over.at(0.1, 0.5).point);
  const up = normalize(cross(normal, across));
  return { ...brush, at: point, right: cross(up, normal), up, out: normal };
}

const reachOf = (b: Airbrush): number => Math.max(b.rx, b.ry);

export function touches(piece: Piece, brush: Airbrush): boolean {
  if (!brush.hosts.includes(piece)) return false;
  const box = piece.patch.bounds();
  const reach = reachOf(brush);
  return brush.at.every((v, k) => v > box[k] - reach && v < box[k + 3] + reach);
}

function opacity(stops: Airbrush['stops'], distance: number): number {
  if (distance >= 1) return 0;
  for (let i = 1; i < stops.length; i++) {
    const [d1, a1] = stops[i];
    if (distance > d1) continue;
    const [d0, a0] = stops[i - 1];
    return lerp(a0, a1, (distance - d0) / (d1 - d0 || 1));
  }
  return 0;
}

/** Colours the pixels of one area of the skin texture: every pixel looks up where it lies on the body. */
export function spray(ctx: Canvas2d, area: Placed, patch: Patch, brush: Airbrush): void {
  const { positions: p, uvs } = patch;
  const { width, height } = ctx.canvas;
  const [x0, y0] = [Math.max(0, area.x - 4), Math.max(0, area.y - 4)];
  const [w, h] = [Math.min(width, area.x + area.w + 4) - x0, Math.min(height, area.y + area.h + 4) - y0];
  const cover = new Float32Array(w * h);
  const reach = reachOf(brush) * 1.05;
  const px = (k: number) => area.x + 0.5 + uvs[k * 2] * (area.w - 1) - x0;
  const py = (k: number) => area.y + 0.5 + (1 - uvs[k * 2 + 1]) * (area.h - 1) - y0;
  const local = (k: number): Vec3 => subtract([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], brush.at);
  patch.eachTriangle((a, b, c) => {
    const corners = [local(a), local(b), local(c)];
    if (
      [0, 1, 2].some(
        (k) => Math.min(...corners.map((v) => v[k])) > reach || Math.max(...corners.map((v) => v[k])) < -reach,
      )
    ) {
      return;
    }
    if (dot(cross(subtract(corners[1], corners[0]), subtract(corners[2], corners[0])), brush.out) <= 0) return;
    const flat = corners.map((v) => [dot(v, brush.right) / brush.rx, dot(v, brush.up) / brush.ry]);
    const [ax, ay, bx, by, cx, cy] = [px(a), py(a), px(b), py(b), px(c), py(c)];
    const area2 = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
    if (Math.abs(area2) < 1e-6) return;
    const margin = Math.min(0.5, 1.5 / Math.sqrt(Math.abs(area2)));
    const bottom = Math.min(h - 1, Math.ceil(Math.max(ay, by, cy) + 1));
    const right = Math.min(w - 1, Math.ceil(Math.max(ax, bx, cx) + 1));
    for (let y = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)); y <= bottom; y++) {
      for (let x = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)); x <= right; x++) {
        const [qx, qy] = [x + 0.5, y + 0.5];
        const u = ((qx - ax) * (cy - ay) - (cx - ax) * (qy - ay)) / area2;
        const v = ((bx - ax) * (qy - ay) - (qx - ax) * (by - ay)) / area2;
        if (u < -margin || v < -margin || u + v > 1 + margin) continue;
        const s = 1 - u - v;
        const dx = flat[0][0] * s + flat[1][0] * u + flat[2][0] * v;
        const dy = flat[0][1] * s + flat[1][1] * u + flat[2][1] * v;
        const k = y * w + x;
        cover[k] = Math.max(cover[k], opacity(brush.stops, Math.hypot(dx, dy)));
      }
    }
  });
  const image = ctx.getImageData(x0, y0, w, h);
  for (let k = 0; k < cover.length; k++) {
    if (!cover[k]) continue;
    for (let i = 0; i < 3; i++) image.data[k * 4 + i] = lerp(image.data[k * 4 + i], brush.color[i] * 255, cover[k]);
  }
  ctx.putImageData(image, x0, y0);
}
