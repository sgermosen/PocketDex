/** Noise colours. Everything breathy, brushed, rainy or sandy starts here. */
import type { Mono } from './basics.ts';
import { samples } from './basics.ts';
import type { Random } from './random.ts';

export function whiteNoise(seconds: number, random: Random): Mono {
  const out = new Float32Array(samples(seconds));
  for (let i = 0; i < out.length; i++) out[i] = random.next() * 2 - 1;
  return out;
}

/** Equal energy per octave: softer and more natural than white. */
export function pinkNoise(seconds: number, random: Random): Mono {
  const out = new Float32Array(samples(seconds));
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  for (let i = 0; i < out.length; i++) {
    const w = random.next() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + w * 0.5362) * 0.2;
  }
  return out;
}

/**
 * A slow random line between -1 and 1 that passes smoothly through `perSecond` new values each second.
 * With `loop` it returns to its first value at the end, so that it can control a sound that repeats.
 */
export function drift(random: Random, seconds: number, perSecond: number, loop = false): (seconds: number) => number {
  const count = Math.max(2, Math.round(seconds * perSecond));
  const points = Array.from({ length: count + 4 }, () => random.next() * 2 - 1);
  const at = (i: number): number =>
    points[loop ? ((i % count) + count) % count : Math.min(points.length - 1, Math.max(0, i))]!;
  return (t) => {
    const x = (t / seconds) * count;
    const i = Math.floor(x);
    const f = x - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };
}
