/**
 * The way through the glass: between the whole snow globe on its table and the keeper in the streets. The little world folds into the ground,
 * then there is only mist, then the real streets come out of it. Pure.
 */
import { TRUE_M } from '../camera/now.ts';
import type { Shot } from '../camera/shots.ts';
import { clamp, mix, mix3, smooth, turnBetween } from '../math.ts';

/** How much of each world stands there, and how thick the mist between them is. 0 to 1. */
export interface Worlds {
  little: number;
  streets: number;
  mist: number;
}

/** Distances of the camera, in radii of the glass. While the globe stands on its table no finger brings anybody closer than the first one (view.ts). */
export const LITTLE_STANDS = 1.7;
const ONLY_MIST = 0.95;
const STREETS_STAND = 0.5;

export function worldsAt(distance: number, glass: number): Worlds {
  const away = distance / glass;
  const little = smooth(ONLY_MIST, LITTLE_STANDS, away);
  const streets = smooth(ONLY_MIST, STREETS_STAND, away);
  return { little, streets, mist: 1 - Math.max(little, streets) };
}

/**
 * The camera is so low above the streets that the crisp shadows around the keeper fill the picture. They come while everything still moves: at the end
 * of the flight everybody looks at the keeper, and would see how they jump in.
 */
export const isLow = (distance: number, glass: number): boolean =>
  distance <= TRUE_M && worldsAt(distance, glass).streets === 1;

/**
 * Metres to where the haze begins and where nothing else is left. Down in the streets it hides what is far away. From high above everybody sees
 * the whole town, and on the way between the two the haze comes and goes as evenly as the camera flies.
 */
export function hazeAt(distance: number, radiusM: number, glass: number): [begins: number, ends: number] {
  const near = distance * 0.9 + 38;
  const far = distance + 172;
  const high = smooth(0, Math.log((glass * STREETS_STAND) / TRUE_M), Math.log(distance / TRUE_M));
  return [near * (1 + (3 * radiusM) / near) ** high, far * (1 + (6 * radiusM) / far) ** high];
}

/** Where the fog begins and ends when mist comes into the clear air: from far away towards the camera, until nothing else is left. */
export function fogIn([begins, ends]: readonly [number, number], distance: number, mist: number): [number, number] {
  const from = begins * (1 - Math.sqrt(mist));
  return [from, Math.max(from + distance * 0.1, mix(ends, distance * 0.3, mist))];
}

/** Slower while the camera is in the glass: there is something to see. */
const PARTS = [
  { until: 1.8, speed: 1.5 },
  { until: 0.5, speed: 0.95 },
  { until: 0, speed: 1.9 },
] as const;
/** Shorter than this nothing starts and stops softly. */
const SHORTEST_S = 0.35;

export interface Way {
  seconds: number;
  /** Metres between the camera and what it looks at. */
  distance(seconds: number): number;
}
/** An even way from one distance to another: every second the camera comes closer by the same share, softly at both ends. */
export function wayBetween(from: number, to: number, glass: number): Way {
  const [start, end] = [Math.log(from), Math.log(to)];
  const stops = PARTS.map(({ until }) => Math.log(glass * until)).filter(
    (stop) => Math.abs(stop - start) + Math.abs(stop - end) < Math.abs(start - end) + 1e-6,
  );
  const places = [start, ...(end > start ? stops.reverse() : stops), end];
  const times = [0];
  for (let i = 1; i < places.length; i++) {
    const [a, b] = [places[i - 1]!, places[i]!];
    const middle = Math.exp((a + b) / 2) / glass;
    const { speed } = PARTS.find(({ until }) => middle >= until)!;
    times.push(times[i - 1]! + Math.max(SHORTEST_S, Math.abs(b - a) / speed));
  }
  const pace = (i: number): number => (places[i]! - places[i - 1]!) / (times[i]! - times[i - 1]!);
  // the camera never turns back between two places
  const slopes = places.map((_, i) => {
    if (i === 0 || i === places.length - 1) return 0;
    const [before, after] = [pace(i), pace(i + 1)];
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const seconds = times.at(-1)!;
  return {
    seconds,
    distance(at) {
      const t = clamp(at, 0, seconds);
      const i = Math.max(
        1,
        times.findIndex((time) => time >= t),
      );
      const long = times[i]! - times[i - 1]!;
      const s = (t - times[i - 1]!) / long;
      const [a, b, p, q] = [places[i - 1]!, places[i]!, slopes[i - 1]! * long, slopes[i]! * long];
      return Math.exp(a + (b - a) * s * s * (3 - 2 * s) + p * s * (1 - s) ** 2 - q * s * s * (1 - s));
    },
  };
}

/** The camera has gone through the place where there is nothing but mist. There it may turn at once, and nobody sees it. */
export const isThrough = (from: number, distance: number, glass: number): boolean =>
  from > glass * ONLY_MIST !== distance > glass * ONLY_MIST;

/** The camera on this way. Its ends may move meanwhile, because somebody walks. */
export function shotOnWay(from: Shot, to: Shot, distance: number, glass: number): Shot {
  const all = Math.log(from.distance / to.distance);
  const done = all ? clamp(Math.log(from.distance / distance) / all, 0, 1) : 1;
  const [near, far] = from.distance < to.distance ? [from, to] : [to, from];
  // the closer the camera is, the slower it may move sideways: so the picture glides evenly
  const aside = smooth(0, 1, (distance - near.distance) / (far.distance * 0.8 - near.distance));
  // whoever does not go through the mist turns on the way
  const turned = isThrough(from.distance, to.distance, glass)
    ? Number(isThrough(from.distance, distance, glass))
    : smooth(0, 1, done);
  return {
    target: mix3(near.target, far.target, aside),
    yaw: from.yaw + turnBetween(from.yaw, to.yaw) * turned,
    pitch: mix(from.pitch, to.pitch, done),
    distance,
    fov: mix(from.fov, to.fov, done),
  };
}

/** For calm eyes nothing flies: mist comes, and when it goes the camera is there. */
export const VEIL_S = 1.8;
export const veilAt = (seconds: number): number => smooth(1, 0.15, Math.abs((seconds / VEIL_S) * 2 - 1));
