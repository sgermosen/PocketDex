/** Meeting a creature: the Mist, the right word, the ribbon and the moment when the colours come back. */

import type { Mono } from '../dsp/basics.ts';
import { add, mix, mono, SAMPLE_RATE, samples, smooth, TAU } from '../dsp/basics.ts';
import { bandpass, highpass, lowpass, sweep } from '../dsp/filters.ts';
import { pinkNoise, whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import { choirAh, choirOo, softViolins, strings } from '../instruments/groups.ts';
import { triangle } from '../instruments/percussion.ts';
import { harp, pizzicato } from '../instruments/plucked.ts';
import {
  celesta,
  glass,
  glockenspiel,
  handbell,
  kalimba,
  marimba,
  musicBox,
  timpani,
  vibraphone,
} from '../instruments/struck.ts';
import { clarinet, flute, ocarina } from '../instruments/winds.ts';
import { charmSounds } from './charms.ts';
import type { Effect } from './kit.ts';
import { Canvas, closeLoop, effect, loopEffect } from './kit.ts';
import { paper, rustle, thump, whoosh } from './nature.ts';
import type { Voice } from './throat.ts';
import { speak } from './throat.ts';
import { GIGGLING, giggle, HAPPY, TEAPOT } from './voices.ts';

/** The Mist does not threaten anybody. It is what a bad mood sounds like from outside: a hush, a hum, a slow turn. */
function mist(seconds: number, random: Random): Mono {
  const overlap = 1.5;
  const total = seconds + overlap;
  const turn = (n: number, t: number, phase: number): number => Math.sin((TAU * n * t) / seconds + phase);
  const hush = pinkNoise(total, random);
  sweep(hush, 'band', (t) => 520 + 230 * turn(1, t, 0) + 120 * turn(3, t, 2), 1.4);
  const upper = pinkNoise(total, random.fork('upper'));
  sweep(upper, 'band', (t) => 1500 + 500 * turn(2, t, 1), 2.4);
  const out = mono(total);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = hush[i]! * (0.6 + 0.22 * turn(2, t, 4)) + upper[i]! * 0.13 * (0.6 + 0.4 * turn(1, t, 3));
  }
  const looped = closeLoop(out, seconds, overlap);
  const ring = new Float32Array(looped.length);
  const hum = choirOo(
    [
      { at: 0.4, length: 6.5, midi: 50, force: 0.35 },
      { at: 0.9, length: 6, midi: 57, force: 0.35 },
      { at: 7.6, length: 7, midi: 55, force: 0.35 },
      { at: 8.2, length: 6.4, midi: 62, force: 0.35 },
    ],
    seconds + 3,
    random.fork('hum'),
  );
  for (let i = 0; i < hum.left.length; i++) ring[i % ring.length]! += (hum.left[i]! + hum.right[i]!) * 0.5;
  const canvas = new Canvas(seconds);
  return canvas.put(looped, 0).put(ring, -2).out;
}

/** Silk that is drawn through a hand, on exactly one pitch: D5. The app raises it while the ribbon grows. */
function silk(random: Random): Mono {
  const seconds = 2;
  const out = new Float32Array(samples(seconds));
  const hz = Math.round(587.33 * seconds) / seconds;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const breathing = 1 + 0.12 * Math.sin(TAU * 2.5 * t);
    let y = 0;
    for (const [n, level] of [
      [1, 1],
      [2, 0.3],
      [3, 0.16],
      [4, 0.05],
      [5, 0.03],
    ] as const)
      y += level * (Math.sin(TAU * hz * n * t + n) + 0.6 * Math.sin(TAU * (hz * n + 0.5 * n) * t + 2 * n));
    out[i] = y * 0.12 * breathing;
  }
  const rub = whiteNoise(seconds + 0.4, random);
  highpass(lowpass(rub, 6500, 0.6), 2200, 0.7);
  const looped = closeLoop(rub, seconds, 0.4);
  for (let i = 0; i < out.length; i++) out[i]! += looped[i]! * 0.055 * (1 + 0.4 * Math.sin((TAU * 4 * i) / out.length));
  return out;
}

/** The two loops of a bow are pulled tight. */
function bow(random: Random): Mono {
  const out = mono(0.36);
  const first = whoosh(0.14, 900, 3600, random, 0.7, 1.2);
  const second = whoosh(0.16, 1200, 4800, random.fork('second'), 0.75, 1.2);
  add(out, first, 0, 0.8);
  add(out, second, samples(0.13), 1);
  add(out, bandpass(whiteNoise(0.02, random), 1700, 1), samples(0.28), 0.3);
  return out;
}

const GRUMBLE: Voice = { midi: 46, small: 1.1, breath: 0.15, growl: 0.9, bright: 0.5, sway: 0 };

/** Bare feet on a wooden floor, quick and small. */
export function patter(random: Random, steps: number, gap: number, growing: boolean): Mono {
  const out = mono(steps * gap + 0.2);
  for (let i = 0; i < steps; i++) {
    const near = growing ? mix(0.25, 1, i / steps) : mix(1, 0.2, i / steps);
    add(
      out,
      thump(random.between(230, 330), 0.06, random, 0.9),
      samples(i * gap + random.between(0, gap * 0.15)),
      near,
    );
  }
  return out;
}

export const encounterSounds = {
  'mist-loop': loopEffect(-31, (random) => mist(16, random)),
  'mist-thins': effect(3, -21, (random, i) =>
    new Canvas(1.9)
      .put(whoosh(0.75, 420, 1900, random, 0.55, 1.1), -2)
      .play(glass, ['D5@.3:.5 A5@.4:.6', 'E5@.3:.5 A5@.4:.6', 'G5@.3:.5 D6@.4:.6'][i]!, random)
      .room('hall', 0.24)
      .done(120),
  ),
  /** A window is opened on the first warm day. */
  'mist-clears': effect(1, -17, (random) =>
    new Canvas(4)
      .put(whoosh(1.5, 300, 4200, random, 0.5, 0.8), -4)
      .play(
        harp,
        'D3@.4:2 A3@.46:2 D4@.52:2 E4@.58:2 G4@.64:2 A4@.7:2 D5@.76:2 E5@.82:2 G5@.88:2 A5@.94:2 D6@1:2',
        random,
        -1,
      )
      .play(choirAh, 'D4+A4@.7:1.5 D5@.9:1.3', random, -4)
      .play(glockenspiel, 'A5@1:.6? D6@1.1:.6 E6@1.22:1', random, -7)
      .room('hall', 0.28)
      .done(80),
  ),
  /** "That is it, exactly." */
  'feeling-right': effect(2, -18, (random, i) =>
    new Canvas(2)
      .play(clarinet, ['A4@0:.14 E5@.15:.55', 'G4@0:.14 D5@.15:.55'][i]!, random, -2)
      .play(kalimba, ['A4@0:.14 E5@.15:.6!', 'G4@0:.14 D5@.15:.6!'][i]!, random)
      .play(celesta, ['A5@.3:.4? E6@.4:.6?', 'A5@.3:.4? D6@.4:.6?'][i]!, random, -8)
      .room('cosy', 0.25)
      .done(120),
  ),
  /** "Hm. Close. Look at the ears." */
  'feeling-hint': effect(2, -21, (random, i) =>
    new Canvas(1.6)
      .play(
        pizzicato,
        ['E4@0:.12 G4@.16:.12 D4@.32:.12 A4@.52:.35', 'D4@0:.12 E4@.16:.12 A3@.32:.12 E4@.52:.35'][i]!,
        random,
      )
      .play(clarinet, ['A4@.52:.3?', 'E4@.52:.3?'][i]!, random, -9)
      .room('cosy', 0.2)
      .done(100),
  ),
  ...charmSounds,
  /** Exactly the right place behind the ear. */
  'soft-spot': effect(2, -18, (random, i) =>
    new Canvas(1.9)
      .play(celesta, ['D6@0:.08 E6@.05:.08 A6@.1:.5!', 'E6@0:.08 G6@.05:.08 D7@.1:.5!'][i]!, random)
      .play(glockenspiel, ['E6@.22:.5? D7@.34:.6?', 'A6@.22:.5? E7@.34:.6?'][i]!, random, -7)
      .put(speak(GIGGLING, giggle(3, 8 + i), random), -4, 0.16)
      .room('cosy', 0.22)
      .done(140),
  ),
  grumble: effect(3, -22, (random, i) =>
    new Canvas(1.4)
      .put(
        speak(
          GRUMBLE,
          [
            [{ say: 'mm-oh-mm', seconds: 0.62, tune: [0, 3, -1, 1, -3], force: 0.7 }],
            [
              { say: 'b:oh-mm', seconds: 0.26, tune: [2, -1], force: 0.7, rest: 0.05 },
              { say: 'mm-oo-mm', seconds: 0.4, tune: [0, 2, -4], force: 0.6 },
            ],
            [{ say: 'mm-oo-oh-mm', seconds: 0.8, tune: [-2, 1, 0, 2, -5], force: 0.65 }],
          ][i]!,
          random,
        ),
      )
      .room('near', 0.15)
      .done(90),
  ),
  'ribbon-draw': loopEffect(-29, silk),
  'ribbon-nice': effect(2, -20, (random, i) =>
    new Canvas(1.4)
      .put(bow(random), -5)
      .play(kalimba, ['D5@.26:.5', 'E5@.26:.5'][i]!, random)
      .play(celesta, ['A5@.3:.4?', 'A5@.3:.4?'][i]!, random, -8)
      .room('cosy', 0.2)
      .done(120),
  ),
  'ribbon-great': effect(2, -18.5, (random, i) =>
    new Canvas(1.9)
      .put(bow(random), -6)
      .play(kalimba, ['D5@.26:.3 A5@.36:.6!', 'E5@.26:.3 A5@.36:.6!'][i]!, random)
      .play(celesta, ['D6@.36:.4 E6@.48:.5?', 'D6@.36:.4 G6@.48:.5?'][i]!, random, -6)
      .play(harp, 'D4@.26:1 A4@.31:1', random, -9)
      .room('cosy', 0.22)
      .done(120),
  ),
  'ribbon-perfect': effect(1, -17, (random) =>
    new Canvas(3)
      .put(bow(random), -8)
      .play(musicBox, 'G5@.24:.12 A5@.34:.12 E6@.45:.35! D6@.75:.9!', random)
      .play(harp, 'D4@.26:1.5 G4@.31:1.5 A4@.36:1.5 D5@.41:1.5 E5@.46:1.5', random, -5)
      .play(glockenspiel, 'A6@.78:.6? D7@.88:.8?', random, -10)
      .play(softViolins, 'D5+A5@.45:.9?', random, -12)
      .room('hall', 0.24)
      .done(120),
  ),
  /** The most important sound of the game. The Mist holds its breath, and then there is colour everywhere. */
  'true-colours': effect(1, -14.5, (random) =>
    new Canvas(6)
      .put(whoosh(0.85, 240, 2600, random, 0.93, 0.8), -6)
      .play(timpani, 'D3@.8:1.2!', random, -5)
      .put(whoosh(1.8, 5200, 900, random.fork('bloom'), 0.08, 0.6), -10, 0.78)
      .play(
        harp,
        'D3@.8:3! A3@.83:3 D4@.86:3 G4@.89:3 A4@.92:3 D5@.95:3 E5@.98:3 G5@1.01:3 A5@1.04:3 D6@1.07:3',
        random,
        -2,
      )
      .play(strings, 'D3+A3+D4+A4@.8:2.6! E5@.8:1.1! D5@1.95:1.4', random, -2)
      .play(choirAh, 'D4+A4@.8:2.5 E5@.8:1.1! D5@1.95:1.3', random, -3)
      .play(musicBox, 'G5@.46:.15 A5@.62:.15 E6@.8:.9! D6@1.95:1.2! A6@2.5:1?', random)
      .play(flute, 'E6@.82:1.05 D6@1.95:1.2', random, -6)
      .play(glockenspiel, 'E6@.8:1! A6@1:.6? D7@1.14:.6? A6@1.3:.6? E7@1.48:1?', random, -7)
      .play(handbell, 'D4@.8:2!', random, -7)
      .play(triangle, 'C4@.8! C4@1.95?', random, -15)
      .room('hall', 0.3)
      .done(60),
  ),
  'new-page': effect(1, -17, (random) =>
    new Canvas(3.4)
      .put(paper(0.5, random, 0.65, 0.8), -5)
      .put(thump(150, 0.1, random, 0.9), -10, 0.42)
      .play(musicBox, 'G5@.55:.18 A5@.72:.18 E6@.9:.45! D6@1.36:1', random)
      .play(harp, 'D4@.9:1.4 A4@.96:1.4 D5@1.02:1.4', random, -7)
      .play(vibraphone, 'G4+D5@1.36:1?', random, -9)
      .room('cosy', 0.28)
      .done(120),
  ),
  /** Not today. Small feet, a curtain of Mist, and no blame at all. */
  'slips-away': effect(1, -20, (random) =>
    new Canvas(2.6)
      .play(ocarina, 'A5@0:.1 G5@.1:.1 E5@.2:.1 D5@.3:.22', random, -1)
      .put(patter(random, 9, 0.075, false), -4, 0.36)
      .put(whoosh(0.9, 1500, 380, random, 0.3, 1), -5, 0.42)
      .play(marimba, 'G4@1.15:.2? A4@1.33:.4?', random, -6)
      .room('cosy', 0.28)
      .done(100),
  ),
  'comes-back': effect(1, -18, (random) =>
    new Canvas(2.8)
      .put(patter(random, 9, 0.075, true), -5)
      .put(rustle(0.3, random, 0.5), -9, 0.42)
      .play(ocarina, 'D5@.62:.1 E5@.72:.1 G5@.82:.1 A5@.92:.36!', random, -1)
      .put(
        speak(
          HAPPY,
          [
            { say: 'y:ah', seconds: 0.14, tune: [0, 3], force: 0.7, rest: 0.03 },
            { say: 'h:ah-ee', seconds: 0.34, tune: [5, 9, 7], force: 0.8 },
          ],
          random,
        ),
        -2,
        1.2,
      )
      .play(celesta, 'D6@1.35:.3? A6@1.45:.6?', random, -9)
      .room('cosy', 0.22)
      .done(120),
  ),
} satisfies Record<(typeof SOUND_GROUPS)['encounter'][number], Effect>;

/** One soft creature sound, for other files. */
export const softly = (say: string, seconds: number, tune: number[], random: Random): Mono =>
  speak(TEAPOT, [{ say, seconds, tune, force: 0.6 }], random);
/** Slow fade for long tails. */
export const calmDown = (sound: Mono, from: number, to: number): Mono => {
  for (let i = samples(from); i < sound.length; i++) sound[i]! *= 1 - smooth((i / SAMPLE_RATE - from) / (to - from));
  return sound;
};
