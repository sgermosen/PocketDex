/** The way of the butterflies: from one resting place to the next, always a little drunk. Pure. */
import { hash01 } from '@game/core';
import type { V3 } from '../math.ts';
import { clamp, distance, mix, smooth } from '../math.ts';
import type { Garden } from './garden-places.ts';
import { BASKET, POT } from './garden-places.ts';

export interface Flight {
  at: V3;
  /** Degrees. */
  yaw: number;
  /** How far the wings are lifted, degrees. */
  wings: number;
}
const SIT_S = 3.6;
const FLY_S = 5.4;
const OVER_OUR_HEADS = 0.95;

/** They are large enough to be seen from the other end of the garden. Right in front of our eyes one of them would hide a whole friend. */
const FAR = 6;
/** Scale of a butterfly: on the screen it never gets larger than from so far away. */
export const sizeSeenFrom = (eye: V3, at: V3): number => clamp(distance(eye, at) / FAR, 0.01, 1);

/** Mushrooms, the basket and the edges of the pots. */
export const perchesOf = ({ pots, mushrooms }: Garden): V3[] => [
  ...mushrooms.map(({ x, z, size }): V3 => [x, 0.26 * size, z]),
  [BASKET.x, 0.43, BASKET.z],
  ...pots.map(({ x, z }): V3 => [x - 0.2, POT.rim + 0.2, z + 0.2]),
];

/** Butterfly number `i` after so many seconds. `still` = it stays where it sits. */
export function flight(i: number, time: number, perches: readonly V3[], still = false): Flight {
  const perch = (n: number): V3 => perches[Math.floor(hash01('butterfly', i, n) * perches.length)]!;
  const turns = still ? i : time / (SIT_S + FLY_S) + i * 0.41;
  const n = Math.floor(turns);
  const [from, to] = [perch(n), perch(n + 1)];
  const yaw = hash01('look', i, n) * 360;
  const flown = still ? 0 : ((turns - n) * (SIT_S + FLY_S) - SIT_S) / FLY_S;
  if (flown <= 0) return { at: from, yaw, wings: 48 + 30 * Math.sin(time * 1.6 + i) };
  const share = smooth(0, 1, flown);
  const up = Math.sin(Math.PI * flown);
  return {
    at: [
      mix(from[0], to[0], share) + Math.sin(time * 1.9 + i * 2) * 0.22 * up,
      mix(from[1], to[1], share) + (OVER_OUR_HEADS + Math.sin(time * 5.3 + i) * 0.09) * up,
      mix(from[2], to[2], share) + Math.cos(time * 1.5 + i) * 0.22 * up,
    ],
    yaw: mix(yaw, (Math.atan2(to[0] - from[0], to[2] - from[2]) * 180) / Math.PI, smooth(0, 0.15, flown)),
    wings: 26 + 52 * Math.sin(time * 21 + i),
  };
}
