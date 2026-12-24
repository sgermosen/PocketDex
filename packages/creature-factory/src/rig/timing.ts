import { clamp, lerp, smooth, TAU } from '../geometry/math.ts';

/** All clips are written in whole frames, so that loops close and key frames can be thinned out evenly. */
export const FRAMES_PER_SECOND = 24;

/** Pose to pose: eases from key to key, [[time, value], ...]. */
export function track(t: number, keys: readonly (readonly [number, number])[]): number {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    if (t > t1) continue;
    const [t0, v0] = keys[i - 1];
    return lerp(v0, v1, smooth(t0, t1, t));
  }
  return keys[keys.length - 1][1];
}

/** 0 before `from`, 1 in between, 0 after `to`, with soft edges. */
export const during = (t: number, from: number, to: number, edge = 0.14): number =>
  smooth(from, from + edge, t) * (1 - smooth(to - edge, to, t));

export const wave = (t: number, hz: number, phase = 0): number => Math.sin((t * hz + phase) * TAU);

/** Height of a throw: 0 at both ends, 1 in the middle. */
export function arc(t: number, from: number, to: number): number {
  const p = clamp((t - from) / (to - from));
  return 4 * p * (1 - p);
}

/** Dies away after a hit at `from`: cartoon wobble. */
export const settle = (t: number, from: number, hz = 3.2, decay = 6): number =>
  t < from ? 0 : Math.exp(-(t - from) * decay) * Math.sin((t - from) * hz * TAU);

export interface Hop {
  y: number;
  squash: number;
  /** 0..1 while in the air. */
  air: number;
}

/** One hop with anticipation, stretch and a soft landing; p runs from 0 to 1. */
export function hop(p: number): Hop {
  if (p <= 0 || p >= 1) return { y: 0, squash: 0, air: 0 };
  const air = clamp((p - 0.2) / 0.46);
  const y = air > 0 && air < 1 ? 4 * air * (1 - air) : 0;
  let squash: number;
  if (p < 0.2) squash = -0.17 * Math.sin(clamp(p / 0.2) * Math.PI * 0.86);
  else if (p < 0.66) squash = 0.13 * Math.cos(air * TAU) * (air < 0.5 ? 1 : 0.8);
  else {
    const land = (p - 0.66) / 0.34;
    squash = -0.15 * Math.sin(land * Math.PI) * (1 - land * 0.476) + 0.025 * Math.sin(land * TAU);
  }
  return { y, squash, air };
}
