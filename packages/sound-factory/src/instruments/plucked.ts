/** Strings that are touched by a finger: guitar, ukulele, harp, double bass and a section that plays pizzicato. */

import type { Mono } from '../dsp/basics.ts';
import { add, cents, gain, mono, SAMPLE_RATE, samples } from '../dsp/basics.ts';
import { bandpass, highpass, lowpass, soften } from '../dsp/filters.ts';
import { ring } from '../dsp/modes.ts';
import { whiteNoise } from '../dsp/noise.ts';
import { pluck } from '../dsp/plucked.ts';
import { Random } from '../dsp/random.ts';
import type { Instrument } from './instrument.ts';
import { even, noteByNote, release, spread } from './instrument.ts';
import { loud } from './struck.ts';

interface Plucked {
  /** Ring time in seconds at `middle` hertz and how quickly it gets shorter with pitch. */
  ring: number;
  middle: number;
  shorter: number;
  /** Ring time of the bright partials as a share of the whole. */
  bright: number;
  position: number;
  /** Softness of the finger in hertz: gentle and strong. */
  finger: readonly [gentle: number, strong: number];
  /** Resonances of the body: hertz, ring time in seconds, decibels above the rest. */
  body: ReadonlyArray<readonly [hertz: number, ring: number, decibels: number]>;
  /** Noise of skin on string, decibels. */
  skin: number;
  /** Seconds until silence once the note is let go. */
  damper: number;
  /** Strings per note and how far apart they are tuned. */
  courses: number;
  detune: number;
  low: number;
  top: number;
  width: number;
  centre: number;
}

/** What a tap on the bridge sounds like: a click that is scattered by the wood, followed by the hum of the box. */
function bodyOf(shape: Plucked): Mono {
  const random = new Random(shape.body.join('/'));
  const out = mono(0.22);
  out[0] = 1;
  for (let i = 1; i < 130; i++) out[i] = random.around(0, 0.3) * Math.exp(-i / 28);
  for (const [hertz, seconds, db] of shape.body) {
    const energy = (seconds / 6.91) * SAMPLE_RATE * 0.5;
    ring(
      out,
      [
        {
          hertz: hertz * random.between(0.98, 1.02),
          level: (gain(db) / energy) * (random.chance(0.5) ? 1 : -1),
          ring: seconds,
        },
      ],
      0.0004,
    );
  }
  return out;
}

function plucked(shape: Plucked): Instrument {
  const body = bodyOf(shape);
  return noteByNote((note, hz, random) => {
    const life = Math.max(0.18, shape.ring * (shape.middle / hz) ** shape.shorter);
    const seconds = Math.min(6, life * 1.1, note.length + shape.damper * 1.5);
    const finger = shape.finger[0] + (shape.finger[1] - shape.finger[0]) * note.force;
    const touch = body.slice();
    soften(soften(touch, finger), finger * 2.2);
    const skin = bandpass(whiteNoise(0.006, random), finger * 1.4, 0.8);
    add(touch, skin, 0, gain(shape.skin));
    const out = mono(seconds);
    for (let c = 0; c < shape.courses; c++) {
      // each string swings in two directions: one is quicker to fall asleep, together they shimmer
      const tune =
        hz *
        cents(shape.courses > 1 ? (c / (shape.courses - 1) - 0.5) * shape.detune : 0) *
        cents(random.around(0, 0.6));
      const place = shape.position * random.between(0.88, 1.12);
      const late = c * random.between(0.0004, 0.0016);
      const line = { hertz: tune, ring: life, brightRing: life * shape.bright, position: place };
      add(out, pluck(touch, line, seconds), samples(late), 0.7 / shape.courses);
      const other = {
        ...line,
        hertz: tune * cents(random.between(0.5, 1.3)),
        ring: life * 0.45,
        brightRing: life * shape.bright * 0.5,
      };
      add(out, pluck(touch, other, seconds), samples(late), 0.42 / shape.courses);
    }
    highpass(out, Math.min(shape.low, hz * 0.75), 0.7);
    lowpass(out, shape.top, 0.6);
    even(out, 0.1 * loud(note.force), 0.2);
    release(out, note.length, shape.damper);
    return { sound: out, pan: spread(note.midi, shape.width, shape.centre) };
  });
}

/** Classical guitar with nylon strings, played with the fingertips. */
export const guitar = plucked({
  ring: 5,
  middle: 196,
  shorter: 0.6,
  bright: 0.075,
  position: 0.27,
  finger: [380, 1000],
  skin: -32,
  damper: 0.22,
  courses: 1,
  detune: 0,
  low: 70,
  top: 7000,
  width: 0.35,
  centre: 60,
  body: [
    [102, 0.24, 9],
    [203, 0.16, 11],
    [262, 0.1, 6],
    [391, 0.08, 7],
    [523, 0.06, 4],
    [702, 0.05, 5],
    [985, 0.04, 3],
    [1480, 0.03, 3],
    [2210, 0.02, 2],
  ],
});

export const ukulele = plucked({
  ring: 1.5,
  middle: 392,
  shorter: 0.6,
  bright: 0.11,
  position: 0.3,
  finger: [550, 1500],
  skin: -30,
  damper: 0.12,
  courses: 1,
  detune: 0,
  low: 160,
  top: 8000,
  width: 0.35,
  centre: 68,
  body: [
    [243, 0.12, 9],
    [418, 0.09, 11],
    [566, 0.06, 6],
    [840, 0.05, 6],
    [1230, 0.03, 4],
    [1900, 0.025, 4],
    [2900, 0.02, 2],
  ],
});

/** Long gut strings, plucked in the middle, never damped. */
export const harp = plucked({
  ring: 3.8,
  middle: 262,
  shorter: 0.55,
  bright: 0.075,
  position: 0.42,
  finger: [330, 900],
  skin: -40,
  damper: 1.6,
  courses: 1,
  detune: 0,
  low: 60,
  top: 7500,
  width: 0.9,
  centre: 66,
  body: [
    [118, 0.16, 5],
    [216, 0.12, 7],
    [340, 0.09, 5],
    [512, 0.07, 4],
    [830, 0.05, 3],
    [1420, 0.03, 2],
  ],
});

/** Double bass: the overtones carry it on a phone loudspeaker that cannot play the ground tone. */
export const uprightBass = plucked({
  ring: 2.6,
  middle: 65,
  shorter: 0.45,
  bright: 0.09,
  position: 0.22,
  finger: [190, 430],
  skin: -30,
  damper: 0.13,
  courses: 1,
  detune: 0,
  low: 38,
  top: 3800,
  width: 0,
  centre: 40,
  body: [
    [62, 0.2, 5],
    [98, 0.18, 8],
    [146, 0.12, 6],
    [228, 0.09, 8],
    [342, 0.07, 7],
    [520, 0.05, 6],
    [760, 0.04, 5],
    [1150, 0.03, 3],
  ],
});

/** Steel strings in pairs, bright but small. */
export const mandolin = plucked({
  ring: 1.4,
  middle: 440,
  shorter: 0.5,
  bright: 0.34,
  position: 0.16,
  finger: [2200, 4600],
  skin: -34,
  damper: 0.12,
  courses: 2,
  detune: 7,
  low: 180,
  top: 8500,
  width: 0.35,
  centre: 72,
  body: [
    [235, 0.1, 8],
    [410, 0.08, 9],
    [620, 0.06, 6],
    [930, 0.05, 6],
    [1500, 0.03, 4],
    [2400, 0.02, 3],
  ],
});

const onePizzicato = plucked({
  ring: 0.62,
  middle: 262,
  shorter: 0.35,
  bright: 0.2,
  position: 0.24,
  finger: [700, 1800],
  skin: -34,
  damper: 0.16,
  courses: 1,
  detune: 0,
  low: 60,
  top: 6500,
  width: 0.8,
  centre: 64,
  body: [
    [196, 0.1, 6],
    [278, 0.09, 9],
    [430, 0.07, 9],
    [545, 0.06, 7],
    [880, 0.04, 5],
    [1320, 0.03, 4],
    [2300, 0.02, 5],
    [3000, 0.015, 3],
  ],
});

/** Four players who agree nearly, but not quite. */
export const pizzicato: Instrument = (notes, seconds, random) => {
  const people = Array.from({ length: 4 }, (_, p) => random.fork(`player ${p}`));
  const all = people.flatMap((who) =>
    notes.map((n) => ({
      ...n,
      at: Math.max(0, n.at + who.around(0, 0.006)),
      midi: n.midi + who.around(0, 0.035),
      force: n.force * who.between(0.85, 1),
    })),
  );
  const out = onePizzicato(all, seconds, random);
  for (const side of [out.left, out.right]) for (let i = 0; i < side.length; i++) side[i]! *= 0.5;
  return out;
};
