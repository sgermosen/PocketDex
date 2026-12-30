/** Small colour helpers without dependencies. Colours are '#rrggbb' strings everywhere in the app. */

export interface Hsl {
  /** 0-360 */
  h: number;
  /** 0-1 */
  s: number;
  /** 0-1 */
  l: number;
}
type Rgb = [red: number, green: number, blue: number];

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

export function toRgb(hex: string): Rgb {
  const body = hex.replace('#', '');
  const full = body.length === 3 ? [...body].map((c) => c + c).join('') : body.slice(0, 6);
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export const toHex = ([r, g, b]: Rgb): string =>
  `#${[r, g, b]
    .map((v) =>
      Math.round(Math.min(255, Math.max(0, v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;

/** 0 = a, 1 = b. */
export function mix(a: string, b: string, share: number): string {
  const from = toRgb(a);
  const to = toRgb(b);
  return toHex(from.map((v, i) => v + (to[i]! - v) * share) as Rgb);
}

/** '#rrggbb' with an opacity, as rgba() text. */
export function alpha(hex: string, opacity: number): string {
  const [r, g, b] = toRgb(hex);
  return `rgba(${r},${g},${b},${Math.round(clamp01(opacity) * 1000) / 1000})`;
}

export function toHsl(hex: string): Hsl {
  const [r, g, b] = toRgb(hex).map((v) => v / 255) as Rgb;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: clamp01(s), l };
}

export function fromHsl({ h, s, l }: Hsl): string {
  const c = (1 - Math.abs(2 * clamp01(l) - 1)) * clamp01(s);
  const hue = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hue % 2) - 1));
  const m = clamp01(l) - c / 2;
  const rgb: Rgb =
    hue < 1
      ? [c, x, 0]
      : hue < 2
        ? [x, c, 0]
        : hue < 3
          ? [0, c, x]
          : hue < 4
            ? [0, x, c]
            : hue < 5
              ? [x, 0, c]
              : [c, 0, x];
  return toHex(rgb.map((v) => (v + m) * 255) as Rgb);
}

/** Relative luminance as in WCAG 2. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1-21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Moves a colour towards its shadow the way paint does: yellow gets orange, green gets teal, red gets plum.
 * Plain darkening would turn a warm toy grey.
 */
export function shadow(hex: string, strength: number): string {
  const { h, s, l } = toHsl(hex);
  const towards = h > 75 && h < 280 ? 1 : -1;
  const shift = s < 0.12 ? 0 : 26 * strength * towards;
  return fromHsl({ h: h + shift, s: clamp01(s * (1 + 0.1 * strength)), l: l * (1 - strength) });
}

/** Towards the light: paler and a little warmer, like lamp light on vinyl. Never neon. */
export const highlight = (hex: string, strength: number): string => mix(hex, '#fff8ea', strength);

/**
 * Darkens a colour just enough to carry text of the given colour at the wanted contrast. It keeps the strength of the
 * colour: lowering only the lightness would turn a soft coral into a traffic light.
 */
export function readableUnder(background: string, text: string, ratio: number): string {
  const { h, s, l } = toHsl(background);
  const strength = (1 - Math.abs(2 * l - 1)) * s;
  let out = background;
  for (let at = l; at > 0.05 && contrast(out, text) < ratio; at -= 0.01) {
    // pure white has no room for any strength
    const room = 1 - Math.abs(2 * at - 1);
    out = fromHsl({ h, s: room > 0 ? Math.min(Math.max(s, 0.6), (strength * 0.97) / room) : 0, l: at });
  }
  return out;
}
