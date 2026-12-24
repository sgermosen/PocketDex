/** Bars, tines, bells and glass. Ratios and ring times follow measurements of the real things. */

import type { Mono } from '../dsp/basics.ts';
import { cents, clamp, gain, mono, SAMPLE_RATE, scale, TAU } from '../dsp/basics.ts';
import { bandpass, highpass, lowpass } from '../dsp/filters.ts';
import type { Mode } from '../dsp/modes.ts';
import { contactLoss, ring } from '../dsp/modes.ts';
import { whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import type { Instrument } from './instrument.ts';
import { even, noteByNote, release, spread } from './instrument.ts';

/** ratio to the fundamental, decibels when played with a force of 0.65, share of the fundamental's ring time */
type Partial = readonly [ratio: number, decibels: number, share: number];

interface Struck {
  /** Seconds of ringing for a note at `middle` hertz. */
  ring: number;
  middle: number;
  /** How much shorter high notes ring: 0 = not at all, 1 = half per octave. */
  shorter: number;
  partials: readonly Partial[];
  /** Mallet contact in milliseconds, soft and strong. */
  contact: readonly [soft: number, strong: number];
  /** Two nearly equal tones that beat slowly. 0 = one tone. */
  twinCents: number;
  /** The knock of the mallet and the box: hertz, sharpness, decibels, milliseconds. */
  knock: ReadonlyArray<readonly [hertz: number, q: number, decibels: number, milliseconds: number]>;
  /** Seconds until silence after the note is let go. Undefined = it rings freely. */
  damper?: number;
  /** Highest frequency that is kept. */
  top: number;
  width: number;
  centre: number;
  tremolo?: { hertz: number; depth: number };
}

function struck(shape: Struck): Instrument {
  return noteByNote((note, hz, random) => {
    const life = clamp(shape.ring * (shape.middle / hz) ** shape.shorter, 0.12, 6);
    const seconds = Math.min(6, life * 1.2);
    const out = mono(seconds);
    const [soft, strong] = shape.contact;
    const contact = (soft + (strong - soft) * note.force) / 1000;
    const usual = (soft + (strong - soft) * 0.65) / 1000;
    const modes: Mode[] = [];
    for (const [ratio, db, share] of shape.partials) {
      const wobble = ratio === 1 ? 1 : cents(random.around(0, 4));
      const brighter = contactLoss(hz * ratio, contact) / contactLoss(hz * ratio, usual);
      const level = gain(db + (ratio === 1 ? 0 : random.around(0, 1.2))) * brighter;
      modes.push({ hertz: hz * ratio * wobble, level, ring: life * share });
      if (shape.twinCents && ratio < 3) {
        const apart = cents(shape.twinCents * random.between(0.7, 1.3));
        modes.push({ hertz: hz * ratio * wobble * apart, level: level * 0.55, ring: life * share * 0.85 });
      }
    }
    ring(out, modes, contact);
    if (shape.tremolo) {
      const { hertz, depth } = shape.tremolo;
      const phase = random.next() * TAU;
      for (let i = 0; i < out.length; i++)
        out[i]! *= 1 - depth * (0.5 + 0.5 * Math.sin((TAU * hertz * i) / SAMPLE_RATE + phase));
    }
    even(out, 0.1);
    for (const [hertz, q, db, ms] of shape.knock)
      knock(out, hertz * random.between(0.94, 1.06), q, gain(db) * 0.1, ms, random);
    lowpass(out, shape.top * (0.75 + 0.25 * note.force), 0.6);
    if (shape.damper) release(out, note.length, shape.damper);
    return { sound: scale(out, loud(note.force)), pan: spread(note.midi, shape.width, shape.centre) };
  });
}

/** Force to factor. A soft note is about 14 dB below the strongest one. */
export const loud = (force: number): number => 0.2 + 0.8 * force ** 1.6;

/** The dull noise of felt, wood or a finger that comes with every touch. */
export function knock(out: Mono, hertz: number, q: number, level: number, milliseconds: number, random: Random): void {
  const noise = whiteNoise((milliseconds * 6) / 1000, random);
  bandpass(noise, hertz, q);
  const fall = Math.exp(-1 / ((milliseconds / 1000) * SAMPLE_RATE));
  let g = 0;
  let peak = 1e-9;
  for (const x of noise) peak = Math.max(peak, Math.abs(x));
  for (let i = 0; i < Math.min(noise.length, out.length); i++) {
    g = i < 30 ? i / 30 : g * fall;
    out[i]! += (noise[i]! / peak) * g * level * 3;
  }
}

/** Steel comb and pins in a small wooden box. Two teeth per note, as in the good old boxes. */
export const musicBox = struck({
  ring: 2.2,
  middle: 880,
  shorter: 0.35,
  twinCents: 2.4,
  contact: [0.5, 0.28],
  top: 9500,
  width: 0.5,
  centre: 84,
  partials: [
    [1, 0, 1],
    [2, -14, 0.5],
    [3.01, -31, 0.4],
    [4, -15, 0.55],
    [6.27, -25, 0.1],
    [10.9, -28, 0.08],
  ],
  knock: [
    [430, 5, -23, 9],
    [1150, 4, -30, 5],
    [4200, 1.5, -33, 1.6],
  ],
});

/** Felt hammers on steel plates over wooden boxes: round, kind and a little shy. */
export const celesta = struck({
  ring: 2,
  middle: 600,
  shorter: 0.25,
  twinCents: 1.1,
  contact: [1.3, 0.7],
  top: 8000,
  width: 0.55,
  centre: 80,
  partials: [
    [1, 0, 1],
    [1.64, -40, 0.8],
    [2.75, -33, 0.12],
    [5.38, -18, 0.1],
    [7.26, -32, 0.3],
    [8.96, -36, 0.15],
  ],
  knock: [[320, 1.2, -25, 11]],
  damper: 0.5,
});

export const glockenspiel = struck({
  ring: 2.8,
  middle: 1200,
  shorter: 0.4,
  twinCents: 0.8,
  contact: [0.5, 0.3],
  top: 10000,
  width: 0.5,
  centre: 88,
  partials: [
    [1, 0, 1],
    [2.75, -9, 0.4],
    [5.36, -15, 0.2],
    [6.9, -21, 0.25],
    [8.72, -26, 0.1],
  ],
  knock: [[2600, 1.5, -34, 2]],
});

/** Rosewood bars with yarn mallets. */
export const marimba = struck({
  ring: 1.05,
  middle: 262,
  shorter: 0.45,
  twinCents: 0,
  contact: [2.4, 1.1],
  top: 7500,
  width: 0.7,
  centre: 64,
  partials: [
    [1, 0, 1],
    [1.9, -31, 0.5],
    [2.93, -33, 0.15],
    [3.99, -13, 0.6],
    [5.02, -31, 0.6],
    [9.51, -23, 0.24],
  ],
  knock: [
    [420, 0.9, -17, 10],
    [1700, 1, -27, 4],
  ],
});

/** Thumb piano: steel tongues on a wooden box. */
export const kalimba = struck({
  ring: 1.2,
  middle: 440,
  shorter: 0.35,
  twinCents: 1.4,
  contact: [1.1, 0.6],
  top: 8000,
  width: 0.55,
  centre: 72,
  partials: [
    [1, 0, 1],
    [1.48, -33, 0.9],
    [2, -26, 0.45],
    [2.95, -27, 0.2],
    [6.55, -16, 0.13],
    [9.9, -31, 0.05],
  ],
  knock: [
    [185, 3, -14, 22],
    [340, 4, -20, 14],
    [2300, 1.4, -31, 3],
  ],
});

export const vibraphone = struck({
  ring: 4,
  middle: 262,
  shorter: 0.4,
  twinCents: 0.6,
  contact: [2, 1.1],
  top: 7000,
  width: 0.6,
  centre: 70,
  partials: [
    [1, 0, 1],
    [3.99, -15, 0.32],
    [6.98, -30, 0.1],
    [10.1, -21, 0.06],
  ],
  knock: [[380, 1, -27, 9]],
  damper: 0.35,
  tremolo: { hertz: 4.3, depth: 0.22 },
});

/** A fingertip flicks a wine glass. */
export const glass = struck({
  ring: 1.7,
  middle: 1000,
  shorter: 0.5,
  twinCents: 1.8,
  contact: [0.9, 0.5],
  top: 9000,
  width: 0.7,
  centre: 84,
  partials: [
    [1, 0, 1],
    [2.32, -16, 0.5],
    [4.25, -23, 0.3],
    [6.63, -31, 0.18],
  ],
  knock: [[3200, 2, -36, 2]],
});

/** Small brass bells that are held in the hand. The twelfth above the note is part of their charm. */
export const handbell = struck({
  ring: 3.6,
  middle: 523,
  shorter: 0.45,
  twinCents: 1.2,
  contact: [1.4, 0.8],
  top: 9000,
  width: 0.6,
  centre: 76,
  partials: [
    [1, 0, 1],
    [2, -28, 0.6],
    [3, -10, 0.42],
    [4.17, -28, 0.25],
    [5.9, -24, 0.16],
    [8.2, -33, 0.1],
  ],
  knock: [[1500, 1.2, -36, 4]],
});

/** Cups, bowls and plates that are nearly in tune. Very short. */
export const crockery = struck({
  ring: 0.34,
  middle: 1000,
  shorter: 0.35,
  twinCents: 0,
  contact: [0.6, 0.35],
  top: 9500,
  width: 0.8,
  centre: 84,
  partials: [
    [1, 0, 1],
    [1.83, -8, 0.7],
    [2.71, -13, 0.55],
    [4.1, -18, 0.4],
    [5.6, -24, 0.3],
  ],
  knock: [[2800, 1.6, -24, 3]],
});

/** Kettle drum with soft beaters, tuned. */
export const timpani = struck({
  ring: 2.5,
  middle: 98,
  shorter: 0.4,
  twinCents: 0.8,
  contact: [6, 3],
  top: 2200,
  width: 0.3,
  centre: 45,
  partials: [
    [1, 0, 1],
    [1.5, -7, 0.9],
    [1.76, -4, 0.2],
    [2.02, -10, 0.5],
    [2.44, -13, 0.4],
    [2.95, -13, 0.45],
    [3.45, -14, 0.4],
    [4.08, -16, 0.35],
  ],
  knock: [
    [110, 0.8, -8, 30],
    [420, 0.8, -20, 14],
  ],
});

/** Removes the rumble below an instrument that has no business there. */
export const cleanLow = (buffer: Mono, hertz: number): Mono => highpass(buffer, hertz, 0.7);
