/** What the glass of the wardrobe looks like around the globe. Pure. */
import type { CosmeticDef } from '@game/core';
import { toRgb } from '../../ui/theme/colour-math.ts';
import type { V3 } from '../math.ts';
import { mix3 } from '../math.ts';

export interface GlassLook {
  /** Light, 0 to 1. */
  rgb: V3;
  /** 1 = clear glass. Everything stays readable through it. */
  dense: number;
  /** What floats in it: how many at once on a good phone, and how large, in shares of the radius of the glass. */
  inside: { kind: 'leaves' | 'stars' | 'snow'; amount: number; size: number; colors?: [string, string] } | null;
  /** Somebody has drawn a face on it with a finger. */
  face: boolean;
  /** The glass swings slowly between its colour and this one. */
  second: V3 | null;
}

export const CLEAR_GLASS: GlassLook = { rgb: [0.85, 0.93, 1], dense: 1, inside: null, face: false, second: null };
/** Seconds from one colour to the other and back. */
export const SWING_S = 9;

const light = (hex: string): V3 => {
  const [r, g, b] = toRgb(hex);
  return [r / 255, g / 255, b / 255];
};

type Make = (first: V3, second: V3) => Partial<GlassLook>;
const GLASSES: Record<string, Make | undefined> = {
  clear: () => CLEAR_GLASS,
  tint: (first, second) => ({ rgb: mix3(first, second, 0.75), dense: 3.2 }),
  leaves: (first, second) => ({
    rgb: mix3(first, second, 0.7),
    dense: 2.6,
    // the engine shows them much lighter: this becomes red and gold
    inside: { kind: 'leaves', amount: 130, size: 0.1, colors: ['#b80a04', '#ff7a05'] },
  }),
  frost: (first, second) => ({
    rgb: mix3(first, second, 0.25),
    dense: 3.4,
    inside: { kind: 'snow', amount: 40, size: 0.055 },
    face: true,
  }),
  aurora: (first, second) => ({ rgb: first, dense: 3.2, second }),
  stars: (first) => ({ rgb: first, dense: 3.8, inside: { kind: 'stars', amount: 90, size: 0.075 } }),
};

/** Whatever this version of the app does not know is clear. */
export function glassLook(style: CosmeticDef['style'] | undefined): GlassLook {
  const make = GLASSES[style?.fx ?? ''];
  if (!make || !style?.colors?.length) return CLEAR_GLASS;
  const first = light(style.colors[0]!);
  return { ...CLEAR_GLASS, ...make(first, light(style.colors[1] ?? style.colors[0]!)) };
}

/**
 * From close by the edge fills the whole picture and shines by itself: the same colour as light, or the dark blue of the stars would
 * lie over the map like dirt.
 */
export const edgeLight = (rgb: V3): V3 => {
  const most = Math.max(...rgb, 0.01);
  return [rgb[0] / most, rgb[1] / most, rgb[2] / most];
};

/** The colour at a moment. Without time it stands still in the middle. */
export function glassColour({ rgb, second }: GlassLook, seconds: number | null): V3 {
  if (!second) return rgb;
  return mix3(rgb, second, seconds === null ? 0.5 : 0.5 - 0.5 * Math.cos((seconds / SWING_S) * Math.PI * 2));
}
export const KNOWN_GLASSES: readonly string[] = Object.keys(GLASSES);
