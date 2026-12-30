import { clamp, lerp } from '../geometry/math.ts';
import type { ColorRef } from '../look/types.ts';

/** Colours are sRGB triplets in 0..1, so that JSON hex values, canvas and textures agree. */
export type Rgb = readonly [number, number, number];
export type ColorLookup = (ref: ColorRef | Rgb) => Rgb;

export function hexToRgb(hex: string): Rgb {
  let digits = hex.replace('#', '');
  if (digits.length === 3) digits = [...digits].map((c) => c + c).join('');
  const n = Number.parseInt(digits.slice(0, 6), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const rgbToHex = (c: Rgb): string =>
  `#${c
    .map((v) =>
      Math.round(clamp(v) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

export const css = (c: Rgb, alpha = 1): string =>
  `rgba(${c.map((v) => Math.round(clamp(v) * 255)).join(',')},${Math.round(alpha * 1000) / 1000})`;

export const mix = (a: Rgb, b: Rgb, t: number): Rgb => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/** amount > 0 lightens, < 0 darkens towards a richer, slightly shifted hue (never towards grey). */
export function shade(c: Rgb, amount: number): Rgb {
  if (amount >= 0) return mix(c, [1, 1, 0.98], amount);
  const k = 1 + amount;
  const l = luminance(c);
  const one = (v: number, shift: number) => clamp((l + (v - l) * (1 - amount * 0.55)) * k - shift * amount);
  return [one(c[0], 0.012), one(c[1], -0.004), one(c[2], 0.016)];
}

/** Darker skin swallows dark lines: nobody would see that an eye is closed, or that a mouth smiles. */
const DARK = 0.33;

/** Light colour for the lines of a face on dark skin, `undefined` wherever its ink is seen. */
export const chalkOn = (skin: Rgb, ink: Rgb): Rgb | undefined =>
  Math.max(luminance(skin), luminance(ink)) < DARK ? mix(skin, [1, 1, 1], 0.7) : undefined;

/** Any number of shades may follow a colour ("b-12+30"): kit parts add their own to the one of the recipe. */
const REFERENCE =
  /^(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3}|[a-zA-Z_]+)(?:\*(#[0-9a-fA-F]{6}|[a-zA-Z_]+?)(\d+)?)?((?:[+-]\d+)*)$/;

export function makePalette(palette: Record<string, string>): ColorLookup {
  const known = new Map<string, Rgb>();
  const base = (key: string): Rgb => {
    if (key.startsWith('#')) return hexToRgb(key);
    if (palette[key]) return hexToRgb(palette[key]);
    throw new Error(`Unknown colour "${key}": the palette has ${Object.keys(palette).join(', ')}`);
  };
  return (ref) => {
    if (typeof ref !== 'string') return ref;
    const hit = known.get(ref);
    if (hit) return hit;
    const m = REFERENCE.exec(ref);
    if (!m) throw new Error(`Cannot read the colour "${ref}"`);
    let c = base(m[1]);
    if (m[2]) c = mix(c, base(m[2]), (m[3] ? Number(m[3]) : 50) / 100);
    for (const step of m[4].match(/[+-]\d+/g) ?? []) c = shade(c, Number(step) / 100);
    known.set(ref, c);
    return c;
  };
}

const channelToLinear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const channelToSrgb = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const toLinear = (c: Rgb): Rgb => [channelToLinear(c[0]), channelToLinear(c[1]), channelToLinear(c[2])];
export const toSrgb = (c: Rgb): Rgb => [channelToSrgb(c[0]), channelToSrgb(c[1]), channelToSrgb(c[2])];
