/**
 * The 3D engine ends every frame with a film curve (Hable, on the brightness, then gamma). Colours that must arrive on
 * the screen exactly as written in the content (sky, fog, flat signs) are bent the other way first.
 */

/** Values of the engine: A to F of the Hable curve, exposure in stops and the brightness that becomes white. */
const [A, B, C, D, E, F] = [0.15, 0.5, 0.1, 0.2, 0.02, 0.3];
const EXPOSURE = 1.5;
const WHITE = 5;

const curve = (x: number): number => Math.max((x * (A * x + C * B) + D * E) / (x * (A * x + B) + D * F) - E / F, 0);
const WHITE_LEVEL = curve(WHITE);

export type Rgb = [number, number, number];

export const luminance = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;

/** Brightness on the screen (linear, 0-1) of a brightness in the scene. */
export const toneOf = (light: number): number => Math.min(1, curve(light * 2 ** EXPOSURE) / WHITE_LEVEL);

/** Brightness in the scene that ends up as this brightness on the screen. */
export function untone(shown: number): number {
  const wanted = Math.min(0.985, Math.max(0, shown));
  let low = 0;
  let high = 8;
  for (let i = 0; i < 40; i++) {
    const middle = (low + high) / 2;
    if (toneOf(middle) < wanted) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

const toLinear = (c: number): number => c ** 2.2;

/** '#rrggbb' as the linear light that looks like exactly this colour after the film curve. */
export function sceneLight(hex: string): Rgb {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Not a colour: ${hex}`);
  const n = Number.parseInt(hex.slice(1), 16);
  const shown: Rgb = [toLinear(((n >> 16) & 255) / 255), toLinear(((n >> 8) & 255) / 255), toLinear((n & 255) / 255)];
  const bright = luminance(shown);
  if (bright <= 1e-5) return shown;
  const factor = untone(bright) / bright;
  return [shown[0] * factor, shown[1] * factor, shown[2] * factor];
}
