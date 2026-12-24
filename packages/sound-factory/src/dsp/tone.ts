/** Steady tones: overtone banks for winds and reeds, soft saws for strings and voices, and vocal tract filters. */
import type { Mono } from './basics.ts';
import { clamp, SAMPLE_RATE, TAU } from './basics.ts';
import { addFiltered, design } from './filters.ts';

/** Curves are sampled once per this many samples and connected with straight lines. */
export const CONTROL = 32;

/**
 * One voice with exact overtones. `pitch` in hertz and `force` 0 to 1, one value per CONTROL samples.
 * Soft playing is darker: overtone n follows force to the power of 1 + dull x (n - 1).
 */
export function overtones(pitch: Float32Array, force: Float32Array, levels: readonly number[], dull: number): Mono {
  const out = new Float32Array(pitch.length * CONTROL);
  let phase = 0;
  const now = new Float64Array(levels.length);
  const next = new Float64Array(levels.length);
  const fill = (target: Float64Array, c: number): void => {
    const p = clamp(force[c] ?? 0, 0, 1.4);
    const hz = pitch[c] ?? pitch[pitch.length - 1]!;
    for (let h = 0; h < levels.length; h++) {
      const room = clamp((15_000 - hz * (h + 1)) / 3000, 0, 1);
      target[h] = p <= 0 ? 0 : levels[h]! * p ** (1 + dull * h) * room;
    }
  };
  fill(now, 0);
  for (let c = 0; c < pitch.length; c++) {
    fill(next, c + 1);
    const a = pitch[c]!;
    const b = pitch[c + 1] ?? a;
    for (let i = 0; i < CONTROL; i++) {
      const t = i / CONTROL;
      phase += ((a + (b - a) * t) * TAU) / SAMPLE_RATE;
      if (phase > TAU) phase -= TAU;
      // sin(n x) from sin(x) and cos(x): two multiplications per overtone
      const s = Math.sin(phase);
      const k = 2 * Math.cos(phase);
      let previous = 0;
      let current = s;
      let y = 0;
      for (let h = 0; h < now.length; h++) {
        y += (now[h]! + (next[h]! - now[h]!) * t) * current;
        const following = k * current - previous;
        previous = current;
        current = following;
      }
      out[c * CONTROL + i] = y;
    }
    now.set(next);
  }
  return out;
}

/** Sawtooth without the harsh mirror tones of a computer beep (polynomial band-limited step). */
export class SoftSaw {
  #phase: number;

  constructor(phase: number) {
    this.#phase = phase;
  }

  next(hertz: number): number {
    const step = hertz / SAMPLE_RATE;
    this.#phase += step;
    if (this.#phase >= 1) this.#phase -= 1;
    const t = this.#phase;
    let y = 2 * t - 1;
    if (t < step) {
      const x = t / step;
      y -= x + x - x * x - 1;
    } else if (t > 1 - step) {
      const x = (t - 1) / step;
      y -= x * x + x + x + 1;
    }
    return y;
  }
}

export interface Formant {
  hertz: number;
  width: number;
  /** Factor. */
  level: number;
}

const f = (hertz: number, width: number, decibels: number): Formant => ({ hertz, width, level: 10 ** (decibels / 20) });

/** Resonances of a grown-up throat for soft vowels. Smaller creatures multiply the frequencies. */
export const VOWELS = {
  oo: [f(320, 70, 0), f(760, 90, -7), f(2400, 150, -20), f(3300, 200, -24)],
  oh: [f(430, 80, 0), f(830, 100, -5), f(2500, 150, -16), f(3350, 200, -19)],
  ah: [f(740, 100, 0), f(1180, 110, -3), f(2700, 160, -8), f(3500, 200, -10)],
  eh: [f(550, 90, 0), f(1720, 120, -6), f(2550, 160, -8), f(3550, 200, -13)],
  ee: [f(290, 70, 0), f(2200, 120, -9), f(2950, 170, -10), f(3650, 210, -13)],
  mm: [f(250, 70, 0), f(1000, 180, -20), f(2200, 240, -28), f(3100, 280, -34)],
} satisfies Record<string, Formant[]>;
export type Vowel = keyof typeof VOWELS;

/** Runs a sound through a fixed vocal tract. */
export function sing(source: Mono, vowel: Vowel, size: number): Mono {
  const out = new Float32Array(source.length);
  for (const [i, formant] of VOWELS[vowel].entries()) {
    // neighbouring resonances are out of phase, otherwise they cancel each other in between
    const level = formant.level * (i % 2 ? -1 : 1);
    addFiltered(out, source, design.bandpass(formant.hertz * size, formant.hertz / formant.width), level);
  }
  return out;
}
