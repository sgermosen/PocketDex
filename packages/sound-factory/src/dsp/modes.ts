/**
 * Struck and plucked things that ring: bars, tines, bells, glass, pots. A thing is a list of modes, and each mode is a
 * sine that fades out. Nature picks the ratios, the mallet picks which of them wake up.
 */
import type { Mono } from './basics.ts';
import { decayPerSample, SAMPLE_RATE, samples, TAU } from './basics.ts';

export interface Mode {
  hertz: number;
  /** Factor, not decibels. */
  level: number;
  /** Seconds until it is 60 dB quieter. */
  ring: number;
}

/**
 * Adds ringing modes to `out`.
 * @param contact how long mallet and bar touch, in seconds: the sound rises during that time.
 */
export function ring(out: Mono, modes: readonly Mode[], contact: number, start = 0): Mono {
  const first = samples(start);
  const touch = Math.max(8, samples(contact));
  for (const { level, ...mode } of modes) {
    if (mode.hertz < 20 || mode.hertz > SAMPLE_RATE * 0.42 || Math.abs(level) < 1e-5) continue;
    const r = decayPerSample(mode.ring);
    const w = (TAU * mode.hertz) / SAMPLE_RATE;
    const k1 = 2 * r * Math.cos(w);
    const k2 = -r * r;
    // from audible to 90 dB down
    const length = Math.min(out.length - first, samples(mode.ring * 1.5));
    let y1 = 0;
    let y2 = (-Math.sin(w) * level) / r;
    for (let i = 0; i < length; i++) {
      const y = k1 * y1 + k2 * y2;
      y2 = y1;
      y1 = y;
      out[first + i]! += i < touch ? y * (0.5 - 0.5 * Math.cos((Math.PI * i) / touch)) : y;
    }
  }
  return out;
}

/**
 * How much of a frequency survives a touch that has the shape of half a sine and lasts `contact` seconds.
 * A soft mallet touches longer and wakes fewer high modes.
 */
export function contactLoss(hertz: number, contact: number): number {
  const x = 2 * hertz * contact;
  const near = Math.abs(1 - x * x);
  if (near < 1e-3) return Math.PI / 4;
  // the zeros of the exact spectrum sound hollow, so the lobes are joined by their envelope
  const exact = Math.abs(Math.cos((Math.PI * x) / 2) / near);
  return x < 1 ? exact : Math.max(exact, 0.6 / (1 + x * x));
}
