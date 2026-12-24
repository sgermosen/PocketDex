/**
 * Plucked strings: a travelling wave in a loop that loses a little brightness on every round trip
 * (Karplus and Strong, extended by Jaffe and Smith). The body of the instrument is played *into* the string.
 */
import type { Mono } from './basics.ts';
import { clamp, decayPerSample, SAMPLE_RATE, samples, TAU } from './basics.ts';

export interface StringShape {
  hertz: number;
  /** Seconds until the fundamental is 60 dB quieter. */
  ring: number;
  /** The same for the partials around 3 kHz: small = nylon and gut, large = steel. */
  brightRing: number;
  /** Where it is plucked, as a share of its length. 0.5 = round and hollow, 0.1 = thin and bright. */
  position: number;
}

/** Sends `excitation` through a string and returns `seconds` of it. */
export function pluck(excitation: Mono, shape: StringShape, seconds: number): Mono {
  const out = new Float32Array(samples(seconds));
  const w = (TAU * shape.hertz) / SAMPLE_RATE;
  const { damping, keep } = losses(shape, w);
  // the damping filter delays the wave a little; the rest of the round trip is the delay line
  const filterDelay = Math.atan2(damping * Math.sin(w), 1 - damping * Math.cos(w)) / w;
  const total = SAMPLE_RATE / shape.hertz - filterDelay;
  let whole = Math.floor(total);
  let part = total - whole;
  if (part < 0.3) {
    whole -= 1;
    part += 1;
  }
  const allpass = Math.sin(((1 - part) * w) / 2) / Math.sin(((1 + part) * w) / 2);
  const line = new Float64Array(Math.max(2, whole));
  const comb = Math.max(1, Math.round((SAMPLE_RATE / shape.hertz) * clamp(shape.position, 0.02, 0.5)));
  let at = 0;
  let low = 0;
  let apIn = 0;
  let apOut = 0;
  for (let i = 0; i < out.length; i++) {
    const x = (excitation[i] ?? 0) - (i >= comb ? (excitation[i - comb] ?? 0) * 0.92 : 0);
    const back = line[at]!;
    // fractional delay
    const tuned = allpass * back + apIn - allpass * apOut;
    apIn = back;
    apOut = tuned;
    low = (1 - damping) * tuned + damping * low;
    const y = x + low * keep;
    line[at] = y;
    at = at + 1 === line.length ? 0 : at + 1;
    out[i] = y;
  }
  return out;
}

/** Finds the damping filter that gives the wanted ring times at the fundamental and at 3 kHz. */
function losses(shape: StringShape, w: number): { damping: number; keep: number } {
  const perTrip = (ring: number): number => decayPerSample(ring) ** (SAMPLE_RATE / shape.hertz);
  const wHigh = (TAU * Math.max(3000, shape.hertz * 3)) / SAMPLE_RATE;
  const wanted = perTrip(Math.min(shape.brightRing, shape.ring * 0.98)) / perTrip(shape.ring);
  const size = (a: number, at: number): number => (1 - a) / Math.sqrt(1 - 2 * a * Math.cos(at) + a * a);
  let lowEnd = 0;
  let highEnd = 0.98;
  for (let i = 0; i < 40; i++) {
    const a = (lowEnd + highEnd) / 2;
    if (size(a, wHigh) / size(a, w) > wanted) lowEnd = a;
    else highEnd = a;
  }
  const damping = (lowEnd + highEnd) / 2;
  return { damping, keep: Math.min(0.99995, perTrip(shape.ring) / size(damping, w)) };
}
