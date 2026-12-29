/** The ways of travelling things: pure functions of time. */
import type { V3 } from '../math.ts';
import { clamp, mix, smooth } from '../math.ts';
import type { Spot } from './Swarm.tsx';

/** Seconds that the hearts need until the last one has arrived. */
export const GATHER_S = 1.7;
/** Heart number i of `count` circles in and melts into the middle of a creature that is `height` tall. t = seconds since the start. */
export function gather(i: number, count: number, t: number, height: number): Spot | null {
  const own = clamp((t - (i / count) * 0.6) / (GATHER_S - 0.6), 0, 1);
  if (t < 0 || own <= 0 || own >= 1) return null;
  const inward = own * own;
  const angle = (i / count) * Math.PI * 2 + own * 4.2;
  const away = mix(1.55, 0.12, inward) * height;
  return {
    at: [
      Math.sin(angle) * away,
      mix(0.25 + 0.75 * ((i * 0.618) % 1), 0.5, inward) * height,
      Math.cos(angle) * away * 0.8 + 0.25 * height * (1 - inward),
    ],
    width: 0.24 * height * smooth(0, 0.2, own) * (1 - smooth(0.82, 1, own)),
  };
}

export const CHEER_S = 0.75;
const AFTER_S = 0.55;
const GAP_S = 0.13;
/**
 * Ring number i of a cheer: grows on its way from the mouth of one friend to the other, lies around it like a hug and sinks to
 * the ground. power 0-1.
 */
export function cheerRing(i: number, t: number, from: V3, to: V3, power: number): Spot | null {
  const own = t - i * GAP_S;
  if (own <= 0 || own >= CHEER_S + AFTER_S) return null;
  const strong = mix(0.75, 1.35, clamp(power, 0, 1));
  if (own < CHEER_S) {
    const way = smooth(0, 1, own / CHEER_S);
    const arc = Math.sin(way * Math.PI) * 0.22;
    return {
      at: [mix(from[0], to[0], way), mix(from[1], to[1], way) + arc, mix(from[2], to[2], way)],
      width: mix(0.18, 0.95, way) * strong * smooth(0, 0.12, way),
    };
  }
  const rest = (own - CHEER_S) / AFTER_S;
  return {
    at: [to[0], to[1] - rest * to[1] * 0.9, to[2]],
    width: mix(0.95, 1.25, smooth(0, 0.4, rest)) * strong * (1 - smooth(0.45, 1, rest)),
  };
}
/** How many rings a cheer of this strength has, and when the last one is gone. */
export const cheerRings = (power: number): number => 2 + Math.round(clamp(power, 0, 1) * 3);
export const cheerLasts = (power: number): number => CHEER_S + AFTER_S + cheerRings(power) * GAP_S;
