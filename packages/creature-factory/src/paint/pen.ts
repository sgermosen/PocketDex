import { randomFrom, TAU } from '../geometry/math.ts';
import { type OutlineOptions, outline } from '../geometry/outlines.ts';
import { type Arguments, type Values, withDefaults } from '../look/arguments.ts';
import type { PaintLayer } from '../look/types.ts';
import { type ColorLookup, css, type Rgb } from './color.ts';

export type Canvas2d = OffscreenCanvasRenderingContext2D;

/**
 * Draws on the skin of one part. Positions are surface coordinates: u 0..1 around the part (0.5 = front),
 * v 0..1 from bottom to top. Sizes are world units, so a round spot stays round.
 */
export class Pen {
  readonly ctx: Canvas2d;
  readonly w: number;
  readonly h: number;
  readonly color: ColorLookup;
  /** Pixels per world unit across and along. */
  readonly kx: number;
  readonly ky: number;

  constructor(ctx: Canvas2d, w: number, h: number, girth: number, length: number, color: ColorLookup) {
    this.ctx = ctx;
    this.w = w;
    this.h = h;
    this.color = color;
    this.kx = w / girth;
    this.ky = h / length;
  }

  x(u: number): number {
    return u * this.w;
  }

  y(v: number): number {
    return (1 - v) * this.h;
  }

  fill(color: string | Rgb, alpha = 1): void {
    this.ctx.fillStyle = css(this.color(color), alpha);
  }

  stroke(color: string | Rgb, width: number, alpha = 1): void {
    this.ctx.strokeStyle = css(this.color(color), alpha);
    this.ctx.lineWidth = width;
  }

  line(x0: number, y0: number, x1: number, y1: number): void {
    this.ctx.beginPath();
    this.ctx.moveTo(x0, y0);
    this.ctx.lineTo(x1, y1);
    this.ctx.stroke();
  }

  polygon(points: readonly (readonly number[])[]): void {
    this.ctx.beginPath();
    points.forEach(([x, y], i) => {
      if (i) this.ctx.lineTo(x, y);
      else this.ctx.moveTo(x, y);
    });
    this.ctx.closePath();
  }

  /** Runs a drawing again on the other side, so that it survives the seam at the back. */
  wrap(u: number, reach: number, draw: (x: number) => void): void {
    draw(this.x(u));
    if (u - reach < 0) draw(this.x(u + 1));
    if (u + reach > 1) draw(this.x(u - 1));
  }

  /** Round spot with a hand-cut edge. */
  blob(u: number, v: number, radius: number, wobble = 0, seed = 1, squash = 1): void {
    const random = randomFrom(seed);
    const [a, b, c] = [random() * TAU, random() * TAU, random() * TAU];
    this.wrap(u, (radius * this.kx) / this.w + 0.05, (x) => {
      const points: number[][] = [];
      for (let i = 0; i < 40; i++) {
        const t = (i / 40) * TAU;
        const wave = 0.5 * Math.sin(2 * t + a) + 0.32 * Math.sin(3 * t + b) + 0.18 * Math.sin(5 * t + c);
        const k = radius * (1 + wobble * wave);
        points.push([x + Math.cos(t) * k * this.kx, this.y(v) + Math.sin(t) * k * squash * this.ky]);
      }
      this.polygon(points);
      this.ctx.fill();
    });
  }

  /** Any outline of the slab family as a flat print. */
  shape(name: string, u: number, v: number, size: number, roll = 0, options: Partial<OutlineOptions> = {}): void {
    const points = outline(name, { ...options, size: [1, 1] }, 48);
    const c = Math.cos(roll);
    const s = Math.sin(roll);
    this.wrap(u, (size * this.kx) / this.w, (x) => {
      this.polygon(
        points.map(([a, b]) => [x + (a * c - b * s) * size * this.kx, this.y(v) - (a * s + b * c) * size * this.ky]),
      );
      this.ctx.fill();
    });
  }
}

export interface Paint {
  about: string;
  args: Arguments;
  example: PaintLayer;
  draw(pen: Pen, layer: PaintLayer): void;
}

export function definePaint<A extends Arguments>(definition: {
  about: string;
  args: A;
  example: Record<string, unknown>;
  draw(pen: Pen, args: Values<A>): void;
}): Paint {
  return {
    about: definition.about,
    args: definition.args,
    example: definition.example as PaintLayer,
    draw: (pen, layer) => definition.draw(pen, withDefaults(definition.args, layer)),
  };
}
