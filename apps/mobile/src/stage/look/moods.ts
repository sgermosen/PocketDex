/** Weather, time of day and light of a scene, worked out from the colours of its globe. Pure data, no engine. */
import type { RealmTheme } from '@game/core';
import type { V3 } from '../math.ts';
import { clamp, mix, smooth } from '../math.ts';
import type { Studio } from './studio.ts';
import type { Rgb } from './tone.ts';

export type AirKind = RealmTheme['particles'] | 'none';

export interface Mood {
  /** Same name = same light: the engine keeps what it has computed for it. */
  name: string;
  sky: {
    top: string;
    low: string;
    stars: number;
    /** How high the lower colour climbs: 1 = a wide real sky, 0.4 = a small painted one, seen from below. */
    reach: number;
    /** Reflections of the big glass that we live under, 0-1. */
    glass: number;
    /** Where the sun or the moon stands. */
    sun: V3;
    sunColor: string;
    sunGlow: number;
  };
  /** Metres from the camera where the fog begins and where it is strongest. */
  fog: { color: string; from: number; to: number; most: number };
  key: { color: string; intensity: number; from: V3; shadow: number };
  studio: Studio;
  air: AirKind;
}

const parse = (hex: string): Rgb => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
/** Mixes two '#rrggbb' colours as the eye expects it. */
export function mixHex(a: string, b: string, t: number): string {
  const [p, q] = [parse(a), parse(b)];
  return `#${p
    .map((v, i) =>
      Math.round(clamp(mix(v, q[i]!, t), 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}
const light = (hex: string, strength: number): Rgb => parse(hex).map((v) => (v / 255) ** 2.2 * strength) as Rgb;
export const lightness = (hex: string): number => {
  const [r, g, b] = light(hex, 1);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** Compass direction (0 = south, 90 = east) and height of a light in degrees -> the direction it stands in. */
export const lampAt = (azimuth: number, elevation: number): V3 => {
  const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
  return unit([Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]);
};

/** Big window, cool strip on the other side and a soft line from behind: vinyl loves it. */
function studioOf(
  top: string,
  horizon: string,
  floor: string,
  base: number,
  windows: { color: string; strength: number; azimuth: number },
): Studio {
  return {
    top: light(top, base),
    horizon: light(horizon, base),
    floor: light(floor, base * 0.75),
    boxes: [
      {
        azimuth: windows.azimuth,
        elevation: 48,
        width: 54,
        height: 34,
        soft: 5,
        light: light(windows.color, windows.strength),
      },
      {
        azimuth: windows.azimuth - 108,
        elevation: 24,
        width: 16,
        height: 62,
        soft: 5,
        light: light('#cfe2ff', windows.strength * 0.42),
      },
      {
        azimuth: windows.azimuth + 150,
        elevation: 34,
        width: 86,
        height: 14,
        soft: 5,
        light: light(mixHex(windows.color, '#ffffff', 0.5), windows.strength * 0.4),
      },
    ],
  };
}

const NIGHT = '#1b2350';

/** 0-1: the ground is snow or ink. In the light of a warm evening it would look like sand. */
function coldness({ floor, ground }: RealmTheme): number {
  const colours = (floor?.colours ?? [ground]).map(parse);
  const blue = colours.reduce((sum, [r, , b]) => sum + b - r, 0) / colours.length;
  return clamp(blue / 40, 0, 1);
}

/** Outdoors. daylight 1 = the walk has just begun, 0 = the sun has set. */
export function outdoors(
  theme: RealmTheme,
  daylight: number,
  options: { near?: number; far?: number; most?: number; reach?: number; id: string },
): Mood {
  // steps, so that the light is computed only a few times during a walk
  const day = Math.round(clamp(daylight, 0, 1) * 8) / 8;
  const evening = 1 - smooth(0.1, 0.55, day);
  const [top, low] = theme.sky;
  const warm = mixHex(low, '#ff9a5a', 0.55);
  const skyTop = mixHex(mixHex(top, '#ffffff', 0.12), mixHex(top, NIGHT, 0.55), evening);
  const skyLow = mixHex(low, warm, evening * 0.85);
  const haze = mixHex(theme.fog, low, 0.25);
  // out in the streets far away is cooler and lighter than near by: the hills stand out from the ground
  const wide = options.near === undefined;
  const cool = mixHex(haze, mixHex(top, '#ffffff', 0.76), 0.45);
  const cold = coldness(theme);
  const fog = mixHex(wide ? cool : haze, mixHex(warm, theme.fog, 0.35), evening * (wide ? mix(0.7, 0.35, cold) : 1));
  const height = mix(17, 52, smooth(0, 0.8, day));
  const azimuth = mix(-62, 38, smooth(0, 0.8, day));
  const sunColor = mixHex('#fff0d2', '#ffb066', evening);
  // the ground keeps its own colours until the end of the day: they say which globe this is
  const onTheGround = wide ? mixHex('#fff0d2', mixHex('#ffbe88', '#ffd2ca', cold), evening) : sunColor;
  const brightness = mix(0.62, 0.86, 1 - evening);
  return {
    name: `out-${options.id}-${Math.round(day * 8)}`,
    sky: {
      top: skyTop,
      low: skyLow,
      stars: smooth(0.25, 0, day),
      reach: options.reach ?? 1,
      glass: 1,
      sun: lampAt(azimuth + 180, mix(4, 34, day)),
      sunColor,
      sunGlow: mix(0.5, 1, evening),
    },
    fog: { color: fog, from: options.near ?? 45, to: options.far ?? 170, most: options.most ?? (wide ? 0.84 : 1) },
    key: { color: onTheGround, intensity: mix(430, 560, 1 - evening), from: lampAt(azimuth, height), shadow: 0.62 },
    studio: studioOf(
      mixHex(skyTop, '#ffffff', 0.35),
      mixHex(fog, '#ffffff', 0.2),
      mixHex(theme.ground, '#ffffff', 0.1),
      brightness,
      { color: '#fff1da', strength: mix(1.7, 2.4, 1 - evening), azimuth },
    ),
    air: theme.particles,
  };
}

/**
 * A small stage with the colours of a globe: encounter, showcase, match. `clear` = metres from the camera that stay free of fog:
 * whoever stands on the stage must be in the clear part.
 */
export function miniature(
  theme: RealmTheme,
  id: string,
  options: { dim?: number; clear?: number; deep?: number } = {},
): Mood {
  const near = options.clear ?? 5.5;
  const mood = outdoors(theme, 0.7, {
    id: `mini-${id}`,
    near,
    far: near + (options.deep ?? 13.5),
    most: 0.94,
    reach: 0.22,
  });
  const dim = options.dim ?? 0;
  if (dim === 0) return mood;
  const dark = (hex: string, amount: number): string => mixHex(hex, NIGHT, amount * dim);
  return {
    ...mood,
    name: `${mood.name}-dim${Math.round(dim * 100)}`,
    sky: {
      ...mood.sky,
      top: dark(mood.sky.top, 0.9),
      low: dark(mood.sky.low, 0.75),
      stars: Math.max(mood.sky.stars, dim * 0.6),
    },
    fog: { ...mood.fog, color: dark(mood.fog.color, 0.75) },
    key: { ...mood.key, intensity: mood.key.intensity * mix(1, 0.55, dim) },
    studio: {
      top: scaleLight(mood.studio.top, mix(1, 0.35, dim)),
      horizon: scaleLight(mood.studio.horizon, mix(1, 0.32, dim)),
      floor: scaleLight(mood.studio.floor, mix(1, 0.3, dim)),
      boxes: mood.studio.boxes.map((box) => ({ ...box, light: scaleLight(box.light, mix(1, 0.6, dim)) })),
    },
  };
}
const scaleLight = (c: readonly number[], f: number): Rgb => [c[0]! * f, c[1]! * f, c[2]! * f];

/** Night with a fire in the middle. */
export function campNight(theme: RealmTheme | null): Mood {
  const top = mixHex(theme?.sky[0] ?? '#24306b', '#141a42', 0.72);
  const low = mixHex(theme?.sky[1] ?? '#f2a65a', '#3a3f86', 0.72);
  return {
    name: `camp-${top}-${low}`,
    sky: { top, low, stars: 1, reach: 0.6, glass: 0.7, sun: lampAt(205, 30), sunColor: '#dfe8ff', sunGlow: 0.75 },
    fog: { color: mixHex(low, '#232a63', 0.35), from: 7, to: 26, most: 0.96 },
    key: { color: '#9fb4ff', intensity: 190, from: lampAt(-150, 46), shadow: 0.5 },
    studio: {
      top: light('#33408c', 0.42),
      horizon: light('#4a4a92', 0.4),
      floor: light('#ff9a4d', 0.55),
      boxes: [
        { azimuth: 200, elevation: 46, width: 60, height: 22, soft: 6, light: light('#a9bdff', 1.1) },
        { azimuth: 10, elevation: 40, width: 40, height: 20, soft: 6, light: light('#6c7ac9', 0.7) },
      ],
    },
    air: 'fireflies',
  };
}

/** No walk today yet: the globe sleeps under a blanket of stars, and only windows and lanterns shine. */
export function asleep(theme: RealmTheme, options: { near?: number; far?: number; id: string }): Mood {
  const top = mixHex(theme.sky[0], '#161c4e', 0.74);
  const low = mixHex(mixHex(theme.sky[0], theme.sky[1], 0.35), '#3d4796', 0.62);
  const fog = mixHex(mixHex(theme.fog, low, 0.6), '#39427f', 0.55);
  return {
    name: `sleep-${options.id}`,
    sky: { top, low, stars: 1, reach: 0.3, glass: 1, sun: lampAt(196, 9), sunColor: '#dfe8ff', sunGlow: 0.85 },
    fog: { color: fog, from: options.near ?? 45, to: options.far ?? 170, most: 1 },
    key: { color: '#aebfff', intensity: 330, from: lampAt(-148, 48), shadow: 0.55 },
    studio: {
      top: light('#5563b8', 0.6),
      horizon: light(mixHex(fog, '#8a93d6', 0.4), 0.62),
      floor: light(mixHex(theme.ground, '#4a4f92', 0.6), 0.4),
      boxes: [
        { azimuth: 200, elevation: 46, width: 60, height: 24, soft: 6, light: light('#c4d2ff', 1.5) },
        { azimuth: 40, elevation: 30, width: 40, height: 30, soft: 8, light: light('#8d9be6', 0.8) },
      ],
    },
    air: 'fireflies',
  };
}

export type RoomLight = 'dim' | 'normal' | 'bright';
const ROOM_LIGHT: Record<RoomLight, { all: number; window: number; shadow: number }> = {
  dim: { all: 0.34, window: 0.8, shadow: 0.3 },
  normal: { all: 0.72, window: 1.7, shadow: 0.42 },
  bright: { all: 0.98, window: 2.4, shadow: 0.5 },
};
/** 1000 = a normal room. `before` holds on a little: a cloud in front of the sun must not switch the light on and off. */
export function roomLightOf(measured: number, before: RoomLight): RoomLight {
  const [low, high] = [before === 'dim' ? 520 : 420, before === 'bright' ? 1250 : 1450];
  return measured < low ? 'dim' : measured > high ? 'bright' : 'normal';
}
/** The light of a real room. No colour of a globe: the wall behind a friend has a colour of its own, and nobody knows it. */
export function realRoom(level: RoomLight): Pick<Mood, 'name' | 'studio'> & { key: Mood['key'] } {
  const { all, window, shadow } = ROOM_LIGHT[level];
  return {
    name: `room-${level}`,
    key: { color: '#fff4e2', intensity: 540, from: lampAt(32, 58), shadow },
    studio: studioOf('#f6f4f1', '#ded9d3', '#a89a8c', all, { color: '#fff6e8', strength: window, azimuth: 32 }),
  };
}

/** Nana's attic. The lantern is the only warm light. */
export function attic(lit: boolean): Mood {
  const warm = lit ? 1 : 0.12;
  return {
    name: `attic-${lit ? 'lit' : 'dark'}`,
    sky: {
      top: '#131834',
      low: '#1d2145',
      stars: 0,
      reach: 1,
      glass: 0,
      sun: lampAt(150, 40),
      sunColor: '#9db4ff',
      sunGlow: 0,
    },
    fog: { color: lit ? '#2a2246' : '#171a3a', from: 3.2, to: 9, most: 0.92 },
    key: { color: '#aebfff', intensity: lit ? 150 : 210, from: lampAt(128, 44), shadow: 0.72 },
    studio: {
      top: light('#2c3570', 0.34),
      horizon: light(lit ? '#6b4a5c' : '#2f3568', lit ? 0.5 : 0.36),
      floor: light(lit ? '#c9763f' : '#2a2a52', lit ? 0.42 : 0.24),
      boxes: [
        { azimuth: 128, elevation: 42, width: 34, height: 34, soft: 4, light: light('#b9c9ff', 1.5) },
        { azimuth: -20, elevation: 22, width: 46, height: 30, soft: 8, light: light('#ffb566', 1.25 * warm) },
      ],
    },
    air: 'dust',
  };
}
