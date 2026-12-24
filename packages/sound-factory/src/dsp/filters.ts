/** Filters. All functions change the buffer in place and return it, so that they can be chained. */
import type { Mono } from './basics.ts';
import { clamp, SAMPLE_RATE, samples, TAU } from './basics.ts';

export interface Coefficients {
  b0: number;
  b1: number;
  b2: number;
  a1: number;
  a2: number;
}

const normalised = (b0: number, b1: number, b2: number, a0: number, a1: number, a2: number): Coefficients => ({
  b0: b0 / a0,
  b1: b1 / a0,
  b2: b2 / a0,
  a1: a1 / a0,
  a2: a2 / a0,
});

const angle = (hertz: number): number => (TAU * clamp(hertz, 1, SAMPLE_RATE * 0.49)) / SAMPLE_RATE;

/** The well-known second-order sections (Robert Bristow-Johnson's cookbook). */
export const design = {
  lowpass(hertz: number, q = Math.SQRT1_2): Coefficients {
    const w = angle(hertz);
    const alpha = Math.sin(w) / (2 * q);
    const c = Math.cos(w);
    return normalised((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + alpha, -2 * c, 1 - alpha);
  },
  highpass(hertz: number, q = Math.SQRT1_2): Coefficients {
    const w = angle(hertz);
    const alpha = Math.sin(w) / (2 * q);
    const c = Math.cos(w);
    return normalised((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + alpha, -2 * c, 1 - alpha);
  },
  /** Peak gain is 1 at the centre. */
  bandpass(hertz: number, q = 1): Coefficients {
    const w = angle(hertz);
    const alpha = Math.sin(w) / (2 * q);
    return normalised(alpha, 0, -alpha, 1 + alpha, -2 * Math.cos(w), 1 - alpha);
  },
  bell(hertz: number, decibels: number, q = 0.9): Coefficients {
    const w = angle(hertz);
    const a = 10 ** (decibels / 40);
    const alpha = Math.sin(w) / (2 * q);
    const c = Math.cos(w);
    return normalised(1 + alpha * a, -2 * c, 1 - alpha * a, 1 + alpha / a, -2 * c, 1 - alpha / a);
  },
  lowShelf(hertz: number, decibels: number): Coefficients {
    return shelf(hertz, decibels, -1);
  },
  highShelf(hertz: number, decibels: number): Coefficients {
    return shelf(hertz, decibels, 1);
  },
};

function shelf(hertz: number, decibels: number, side: 1 | -1): Coefficients {
  const w = angle(hertz);
  const a = 10 ** (decibels / 40);
  const c = Math.cos(w) * side;
  const slope = 2 * Math.sqrt(a) * (Math.sin(w) / 2) * Math.SQRT2;
  return normalised(
    a * (a + 1 + (a - 1) * c + slope),
    -2 * side * a * (a - 1 + (a + 1) * c),
    a * (a + 1 + (a - 1) * c - slope),
    a + 1 - (a - 1) * c + slope,
    2 * side * (a - 1 - (a + 1) * c),
    a + 1 - (a - 1) * c - slope,
  );
}

/** Tails that nobody can hear are cut off: numbers this small make a processor ten times slower. */
const SILENT = 1e-15;
const BLOCK = 64;

export function applyFilter(buffer: Mono, k: Coefficients): Mono {
  let z1 = 0;
  let z2 = 0;
  const { b0, b1, b2, a1, a2 } = k;
  for (let from = 0; from < buffer.length; from += BLOCK) {
    const to = Math.min(from + BLOCK, buffer.length);
    for (let i = from; i < to; i++) {
      const x = buffer[i]!;
      const y = b0 * x + z1;
      z1 = b1 * x - a1 * y + z2;
      z2 = b2 * x - a2 * y;
      buffer[i] = y;
    }
    if (Math.abs(z1) < SILENT && Math.abs(z2) < SILENT) z1 = z2 = 0;
  }
  return buffer;
}

/** Adds a filtered copy of `source` to `target` without a detour: for banks of many resonances. */
export function addFiltered(target: Mono, source: Mono, k: Coefficients, level: number): void {
  let z1 = 0;
  let z2 = 0;
  const { b0, b1, b2, a1, a2 } = k;
  for (let from = 0; from < source.length; from += BLOCK) {
    const to = Math.min(from + BLOCK, source.length);
    for (let i = from; i < to; i++) {
      const x = source[i]!;
      const y = b0 * x + z1;
      z1 = b1 * x - a1 * y + z2;
      z2 = b2 * x - a2 * y;
      target[i]! += y * level;
    }
    if (Math.abs(z1) < SILENT && Math.abs(z2) < SILENT) z1 = z2 = 0;
  }
}

export const lowpass = (b: Mono, hertz: number, q?: number): Mono => applyFilter(b, design.lowpass(hertz, q));
export const highpass = (b: Mono, hertz: number, q?: number): Mono => applyFilter(b, design.highpass(hertz, q));
export const bandpass = (b: Mono, hertz: number, q?: number): Mono => applyFilter(b, design.bandpass(hertz, q));
export const bell = (b: Mono, hertz: number, decibels: number, q?: number): Mono =>
  applyFilter(b, design.bell(hertz, decibels, q));
export const lowShelf = (b: Mono, hertz: number, decibels: number): Mono =>
  applyFilter(b, design.lowShelf(hertz, decibels));
export const highShelf = (b: Mono, hertz: number, decibels: number): Mono =>
  applyFilter(b, design.highShelf(hertz, decibels));

/** Gentle 6 dB per octave roll-off. */
export function soften(buffer: Mono, hertz: number): Mono {
  const k = 1 - Math.exp(-angle(hertz));
  let y = 0;
  for (let i = 0; i < buffer.length; i++) {
    y += (buffer[i]! - y) * k;
    if (y < SILENT && y > -SILENT) y = 0;
    buffer[i] = y;
  }
  return buffer;
}

export type SweepKind = 'low' | 'band' | 'high';

/**
 * A filter whose frequency moves without clicks (state variable filter, trapezoidal integration).
 * `hertz` is asked every 16 samples.
 */
export function sweep(buffer: Mono, kind: SweepKind, hertz: (seconds: number) => number, q = 0.8): Mono {
  let s1 = 0;
  let s2 = 0;
  let a1 = 0;
  let a2 = 0;
  let a3 = 0;
  const k = 1 / q;
  for (let i = 0; i < buffer.length; i++) {
    if (i % 16 === 0) {
      if (Math.abs(s1) < SILENT && Math.abs(s2) < SILENT) s1 = s2 = 0;
      const g = Math.tan(angle(hertz(i / SAMPLE_RATE)) / 2);
      a1 = 1 / (1 + g * (g + k));
      a2 = g * a1;
      a3 = g * a2;
    }
    const x = buffer[i]!;
    const v3 = x - s2;
    const v1 = a1 * s1 + a2 * v3;
    const v2 = s2 + a2 * s1 + a3 * v3;
    s1 = 2 * v1 - s1;
    s2 = 2 * v2 - s2;
    buffer[i] = kind === 'low' ? v2 : kind === 'band' ? v1 * k : x - k * v1 - v2;
  }
  return buffer;
}

/** Runs a filter over a loop as if the loop had already been playing. Otherwise the filter wakes up with a click. */
export function around(buffer: Mono, change: (extended: Mono) => Mono, seconds = 0.4): Mono {
  const before = Math.min(buffer.length, samples(seconds));
  const extended = new Float32Array(before + buffer.length);
  extended.set(buffer.subarray(buffer.length - before), 0);
  extended.set(buffer, before);
  buffer.set(change(extended).subarray(before, before + buffer.length));
  return buffer;
}
