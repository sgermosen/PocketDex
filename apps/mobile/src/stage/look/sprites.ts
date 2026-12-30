/** The little pictures that particles, glows and signs are made of, drawn with formulas: white, so that they can take any colour. */
import { clamp, smooth } from '../math.ts';
import { encodePng } from './png.ts';

/** Answers how much of the point is covered (0-1), and how bright it is when that is not simply white. x right, y up, -1 to 1. */
type Drawing = (x: number, y: number, blur: number) => number | [amount: number, light: number];

const edge = (distance: number, blur: number): number => clamp(0.5 - distance / blur, 0, 1);
const line = (x: number, y: number, x1: number, y1: number, x2: number, y2: number): number => {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - x1 - dx * t, y - y1 - dy * t);
};
const oval = (x: number, y: number, rx: number, ry: number): number =>
  (Math.hypot(x / rx, y / ry) - 1) * Math.min(rx, ry);
const fan = (x: number, y: number, arms: number): [number, number] => {
  const [step, r] = [(Math.PI * 2) / arms, Math.hypot(x, y)];
  const angle = Math.abs(((((Math.atan2(x, y) + step / 2) % step) + step) % step) - step / 2);
  return [Math.sin(angle) * r, Math.cos(angle) * r];
};

const DRAWINGS = {
  /** Round light without an edge. */
  glow: (x, y) => {
    const r = Math.hypot(x, y);
    return clamp(1 - r, 0, 1) ** 2 * (0.35 + 0.65 * Math.exp(-r * r * 9));
  },
  dot: (x, y, blur) => edge(Math.hypot(x, y) - 0.72, blur * 3),
  spark: (x, y) => {
    const r = Math.hypot(x, y);
    const rays =
      Math.exp(-Math.abs(x) * 26) * clamp(1 - Math.abs(y), 0, 1) ** 2 +
      Math.exp(-Math.abs(y) * 26) * clamp(1 - Math.abs(x), 0, 1) ** 2;
    return clamp(rays + Math.exp(-r * r * 40) + 0.25 * clamp(1 - r * 1.6, 0, 1) ** 2, 0, 1);
  },
  heart: (x, y, blur) => {
    const [px, py] = [Math.abs(x) * 1.12, y * 1.1 + 0.62];
    const d =
      px + py > 1
        ? Math.hypot(px - 0.25, py - 0.75) - Math.SQRT2 / 4
        : Math.min(Math.hypot(px, py - 1), Math.hypot(px - Math.max(px + py, 0) / 2, py - Math.max(px + py, 0) / 2)) *
          Math.sign(px - py);
    return [edge(d - 0.04, blur * 2), 0.86 + 0.14 * smooth(-0.6, 0.6, y - x * 0.4)];
  },
  petal: (x, y, blur) => {
    const width = 0.5 * Math.sin(clamp((y + 0.85) / 1.7, 0, 1) ** 0.8 * Math.PI);
    return [edge(Math.max(Math.abs(x) - width, Math.abs(y) - 0.85), blur * 3), 0.78 + 0.22 * smooth(-0.8, 0.7, y)];
  },
  leaf: (x, y, blur) => {
    const width = 0.46 * Math.sin(clamp((y + 0.9) / 1.8, 0, 1) * Math.PI) ** 0.8;
    const vein =
      smooth(0.09, 0.02, Math.abs(x)) * 0.25 +
      smooth(0.06, 0.02, Math.abs(((y - Math.abs(x) * 0.9 + 3) % 0.36) - 0.18)) * 0.12;
    return [edge(Math.max(Math.abs(x) - width, Math.abs(y) - 0.9), blur * 2), 0.95 - vein];
  },
  flake: (x, y, blur) => {
    const [a, b] = fan(x, y, 6);
    const arm = line(a, b, 0, 0, 0, 0.86);
    const twigs = Math.min(line(a, b, 0, 0.36, 0.2, 0.56), line(a, b, 0, 0.58, 0.15, 0.74));
    return edge(Math.min(arm, twigs) - 0.055, blur * 3);
  },
  bubble: (x, y, blur) => {
    const r = Math.hypot(x, y);
    const rim = smooth(0.45, 0.82, r) * edge(r - 0.84, blur * 2) * 0.75;
    const shine =
      Math.exp(-((x + 0.36) ** 2 + (y - 0.38) ** 2) * 28) + 0.5 * Math.exp(-((x - 0.42) ** 2 + (y + 0.42) ** 2) * 60);
    return clamp(rim + shine + 0.08 * edge(r - 0.84, blur * 2), 0, 1);
  },
  crumb: (x, y, blur) => {
    const angle = Math.atan2(y, x);
    const r = Math.hypot(x, y) / (0.6 + 0.09 * Math.sin(angle * 3 + 1) + 0.07 * Math.sin(angle * 5));
    return [edge(r - 1, blur * 3), 0.72 + 0.28 * smooth(-0.6, 0.6, y - x * 0.5)];
  },
  paper: (x, y, blur) => [
    edge(Math.max(Math.abs(x) - 0.42, Math.abs(y) - 0.7), blur * 2),
    0.82 + 0.18 * smooth(-0.8, 0.8, y + x),
  ],
  note: (x, y, blur) => {
    const heads = Math.min(oval(x + 0.42, y + 0.56, 0.26, 0.2), oval(x - 0.34, y + 0.42, 0.26, 0.2));
    const stems = Math.min(line(x, y, -0.2, -0.5, -0.2, 0.52), line(x, y, 0.56, -0.36, 0.56, 0.68)) - 0.055;
    return edge(Math.min(heads, stems, line(x, y, -0.2, 0.5, 0.56, 0.66) - 0.11), blur * 2);
  },
  /** The letter that rises from everybody who sleeps. */
  zed: (x, y, blur) =>
    edge(
      Math.min(
        line(x, y, -0.5, 0.58, 0.5, 0.58),
        line(x, y, 0.5, 0.58, -0.5, -0.58),
        line(x, y, -0.5, -0.58, 0.5, -0.58),
      ) - 0.17,
      blur * 2,
    ),
  star: (x, y, blur) => {
    const [a, b] = fan(x, y, 5);
    const d = a * 0.72 + b * 0.5 - 0.41;
    return [edge(d - 0.03, blur * 2), 0.85 + 0.15 * smooth(-0.6, 0.6, y - x * 0.3)];
  },
  ring: (x, y) => {
    const r = Math.hypot(x, y);
    return (
      clamp(Math.exp(-(((r - 0.78) * 17) ** 2)) + 0.3 * Math.exp(-(((r - 0.76) * 6) ** 2)), 0, 1) * smooth(1, 0.94, r)
    );
  },
  drop: (x, y, blur) => {
    const width =
      y > -0.25
        ? 0.42 * Math.sqrt(clamp(1 - (y + 0.25) / 1.1, 0, 1)) * clamp(1 - (y + 0.25) / 1.6, 0, 1)
        : Math.sqrt(Math.max(0, 0.42 ** 2 - (y + 0.25) ** 2));
    return width <= 0 ? 0 : [edge(Math.abs(x) - width, blur * 2), 0.8 + 0.2 * smooth(-0.2, 0.4, y - x)];
  },
  puff: (x, y) => {
    const r = Math.hypot(x, y);
    const wool =
      0.5 + 0.2 * (Math.sin(x * 5.1 + 1.3 * Math.sin(y * 4.3)) + Math.sin(y * 5.7 + 1.1 * Math.sin(x * 3.9 + 1)));
    return clamp(smooth(1, 0.15, r + 0.22 * wool) * (0.55 + 0.45 * wool), 0, 1);
  },
  /** Long soft streak for wind and light that runs upwards. */
  streak: (x, y) => Math.exp(-((x * 5) ** 2)) * smooth(-1, 0.2, y) * smooth(1, 0.5, y),
  step: (x, y, blur) => edge(Math.min(oval(x, y - 0.22, 0.3, 0.42), oval(x, y + 0.52, 0.22, 0.22)), blur * 4),
  paw: (x, y, blur) =>
    edge(
      Math.min(
        oval(x, y + 0.3, 0.4, 0.34),
        oval(x + 0.52, y - 0.2, 0.17, 0.22),
        oval(x + 0.19, y - 0.5, 0.17, 0.23),
        oval(x - 0.19, y - 0.5, 0.17, 0.23),
        oval(x - 0.52, y - 0.2, 0.17, 0.22),
      ),
      blur * 3,
    ),
} satisfies Record<string, Drawing>;

export type SpriteName = keyof typeof DRAWINGS;
export const SPRITES = Object.keys(DRAWINGS) as SpriteName[];

/** shine = adds its light to what is behind it, cover = lies on top like paint. */
export type Blend = 'shine' | 'cover';

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const onScreen = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/**
 * Paint, and everything that flies as a particle, is clear around its shape. A flat sign that shines is black there and clear nowhere:
 * Android multiplies the colours of a picture with its transparency when it loads it, and the engine does it once more, so halos and
 * beams came out thin and dark.
 */
export function drawSprite(name: SpriteName, blend: Blend, size = 64): Uint8Array {
  const pixels = new Uint8Array(size * size * 4);
  const draw: Drawing = DRAWINGS[name];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const seen = draw(((column + 0.5) / size) * 2 - 1, 1 - ((row + 0.5) / size) * 2, 2 / size);
      const [amount, light] = typeof seen === 'number' ? [seen, 1] : seen;
      const [much, bright] = [clamp(amount, 0, 1), clamp(light, 0, 1)];
      const at = (row * size + column) * 4;
      pixels.fill(Math.round((blend === 'shine' ? onScreen(linear(bright) * much) : bright) * 255), at, at + 3);
      pixels[at + 3] = blend === 'shine' ? 255 : Math.round(much * 255);
    }
  }
  return encodePng(size, size, pixels);
}
