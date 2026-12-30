/**
 * How the engine has to be asked, so that all particles really come out. It loses some of them in silence (VROParticleEmitter.cpp): a steady
 * stream loses one in every second, so a slow one stays empty. Nothing comes in the first frame of a round, and nothing at all when the
 * second one is later than its end. So everything comes in small portions, and rounds are long. Pure.
 */
import { clamp } from '../math.ts';

/** On most phones that is every other frame. */
const PORTIONS_PER_S = 30;
const ROUND_S = 10;
/** So late everything may still come after a hiccup. */
const LATE_MS = 2000;

export interface Stream {
  /** Milliseconds of one round. */
  duration: number;
  emissionBurst: [{ time: 0; min: number; max: number; cycles: number; cooldownPeriod: number }];
  emissionRatePerSecond: [0, 0];
}

/** `count` particles within `seconds` (0 = all at once), one time or again and again. */
export function streamOf(count: number, seconds: number, endless = false): Stream {
  const portions = clamp(Math.floor(seconds * PORTIONS_PER_S), 1, count);
  const each = Math.ceil(count / portions);
  const cycles = Math.ceil(count / each);
  const over = seconds * 1000;
  const times = endless ? Math.max(1, Math.ceil(ROUND_S / seconds)) : 1;
  return {
    duration: endless ? over * times : over + LATE_MS,
    emissionBurst: [{ time: 0, min: each, max: each, cycles: cycles * times, cooldownPeriod: over / cycles }],
    emissionRatePerSecond: [0, 0],
  };
}
