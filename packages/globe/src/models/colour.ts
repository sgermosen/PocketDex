/** Colours in linear light, mixed in OKLab: mixtures of two bright colours stay bright instead of turning grey. */
import { hexToLinear } from '@game/glb';

/** Linear red, green, blue, 0-1. */
export type Colour = readonly [number, number, number];
type Lab = [number, number, number];

export const colour = (hex: string): Colour => {
  const [r, g, b] = hexToLinear(hex);
  return [r, g, b];
};

function toLab([r, g, b]: Colour): Lab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromLab([L, a, b]: Lab): Colour {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clamp = (v: number): number => Math.min(1, Math.max(0, v));
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

export function mix(a: Colour, b: Colour, share: number): Colour {
  const [p, q] = [toLab(a), toLab(b)];
  return fromLab([p[0] + (q[0] - p[0]) * share, p[1] + (q[1] - p[1]) * share, p[2] + (q[2] - p[2]) * share]);
}

/** Lighter (up to 1) or darker (down to -1), and more or less colourful. */
export function tone(c: Colour, light: number, vivid = 1): Colour {
  const [L, a, b] = toLab(c);
  return fromLab([Math.min(0.99, Math.max(0.05, L + light)), a * vivid, b * vivid]);
}

/** Lightness as the eye sees it, 0-1. */
export const lightness = (c: Colour): number => toLab(c)[0];

/** The same hue at a wished lightness. */
export const atLightness = (c: Colour, light: number, vivid = 1): Colour => tone(c, light - lightness(c), vivid);

/** How different two colours look: 0.02 = hardly at all, 0.1 = clearly. */
export function difference(a: Colour, b: Colour): number {
  const [p, q] = [toLab(a), toLab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** The same colour, made as much lighter or darker as it takes to stand out from all the others. */
export function apartFrom(c: Colour, others: readonly Colour[], least: number): Colour {
  const clear = (v: Colour): boolean => others.every((o) => difference(v, o) >= least);
  for (let step = 0; step <= 0.4; step += 0.01) {
    for (const light of [step, -step]) {
      const v = tone(c, light);
      if (clear(v)) return v;
    }
  }
  return c;
}
