/** At home: feeding, planting, waiting and the big moment when a creature grows. */

import type { Mono } from '../dsp/basics.ts';
import { mono, SAMPLE_RATE, smooth, TAU } from '../dsp/basics.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import { choirAh, softViolins, strings } from '../instruments/groups.ts';
import { claps, softKick, triangle } from '../instruments/percussion.ts';
import { harp } from '../instruments/plucked.ts';
import {
  celesta,
  glockenspiel,
  handbell,
  kalimba,
  marimba,
  musicBox,
  timpani,
  vibraphone,
} from '../instruments/struck.ts';
import { clarinet, flute } from '../instruments/winds.ts';
import type { Effect } from './kit.ts';
import { Canvas, effect, shaped } from './kit.ts';
import { munch } from './mini-games.ts';
import { crackle, droplet, grit, pop, rustle, thump, whoosh } from './nature.ts';
import { speak } from './throat.ts';
import { HAPPY, TEAPOT } from './voices.ts';

/** Light that gathers: many quick quiet notes, closer and closer. */
function gathering(seconds: number, random: Random): Mono {
  const canvas = new Canvas(seconds + 0.6);
  const notes = ['D5', 'E5', 'G5', 'A5', 'D6', 'E6', 'G6', 'A6'];
  const list: string[] = [];
  let at = 0.1;
  let k = 0;
  while (at < seconds - 0.05) {
    const height = Math.min(notes.length - 1, Math.floor((at / seconds) * 5 + (k % 4)));
    list.push(`${notes[height]}@${at.toFixed(3)}:.3${at / seconds > 0.6 ? '' : '?'}`);
    at += 0.2 - 0.13 * (at / seconds);
    k++;
  }
  return canvas.play(celesta, list.join(' '), random).out;
}

export const gardenSounds = {
  'feed-munch': effect(3, -21, (random, i) =>
    new Canvas(1.7)
      .put(munch(random, 3 + (i % 2), [1, 0.7, 1.3][i]!))
      .put(
        speak(
          TEAPOT,
          [
            {
              say: 'mm',
              seconds: 0.34,
              tune: [
                [0, 3, 1],
                [2, 5, 2],
                [-1, 2, 4],
              ][i]!,
              force: 0.5,
            },
          ],
          random,
        ),
        -5,
        0.78 + 0.24 * (i % 2),
      )
      .room('near', 0.12)
      .done(110),
  ),
  /** A heartbeat, and a little more room in it than before. */
  'heart-up': effect(1, -17.5, (random) =>
    new Canvas(3)
      .play(softKick, 'C2@0! C2@.17', random, -3)
      .play(vibraphone, 'D4+A4@.02:1.6', random, -3)
      .play(musicBox, 'A5@.3:.25 D6@.46:.25 E6@.62:1!', random)
      .play(harp, 'D4@.3:1 A4@.38:1 E5@.46:1', random, -8)
      .play(softViolins, 'D5+A5@.3:1.1?', random, -12)
      .room('cosy', 0.3)
      .done(60),
  ),
  /** A scoop of earth, a seed, and two pats for luck. */
  'pot-plant': effect(1, -20, (random) =>
    new Canvas(2)
      .put(
        grit(0.26, (t) => 700 * Math.exp(-t / 0.1), 0.004, random),
        -5,
      )
      .put(droplet(880, random, 0.1, 0.4), -6, 0.36)
      .put(thump(150, 0.13, random, 0.9), -1, 0.56)
      .put(thump(165, 0.13, random, 0.9), -2, 0.76)
      .play(kalimba, 'D5@.98:.2 A5@1.1:.5', random, -2)
      .room('near', 0.2)
      .done(90),
  ),
  'pot-ready': effect(1, -19, (random) => {
    const bubbles = new Canvas(1);
    for (let t = 0; t < 0.7; t += random.between(0.05, 0.11))
      bubbles.put(droplet(random.between(380, 800), random, 0.09, 0.8), random.between(-6, 0), t);
    return new Canvas(2.6)
      .put(bubbles.out, -5)
      .play(handbell, 'A5@.62:.5 D6@.82:1!', random)
      .play(harp, 'D4@.82:1 G4@.88:1 A4@.94:1', random, -8)
      .room('cosy', 0.24)
      .done(120);
  }),
  /** Tock. Tock-tock. And somebody new says hello. */
  'pot-hatch': effect(1, -17, (random) =>
    new Canvas(4)
      .play(marimba, 'D4@0:.1? D4@.32:.1? E4@.44:.1?', random, -8)
      .put(
        crackle(0.4, (t) => 90 + 900 * smooth(t / 0.4), random, 1500, 5000, 0.003),
        -8,
        0.5,
      )
      .put(pop(320, 1150, 0.12, random), -2, 0.9)
      .play(harp, 'D4@.92:2 G4@.97:2 A4@1.02:2 D5@1.07:2 E5@1.12:2 A5@1.17:2', random, -4)
      .put(
        speak(
          HAPPY,
          [
            { say: 'm:oo-ee', seconds: 0.3, tune: [2, 9], force: 0.7, rest: 0.09 },
            { say: 'y:ah', seconds: 0.26, tune: [7, 11], force: 0.75 },
          ],
          random,
        ),
        -1,
        1.25,
      )
      .play(musicBox, 'G5@1.3:.15 A5@1.45:.15 E6@1.62:.4! D6@2:1', random, -2)
      .play(glockenspiel, 'A6@2.05:.6? D7@2.17:.8?', random, -10)
      .room('cosy', 0.26)
      .done(90),
  ),
  /** Three and a half seconds of holding one's breath. Ends open: the burst follows. */
  'glow-up-build': effect(1, -19, (random) => {
    const seconds = 3.5;
    const beats = [0, 0.18, 0.95, 1.12, 1.75, 1.91, 2.4, 2.54, 2.9, 3.03, 3.28];
    const shimmer = strings(
      [
        { at: 0.1, length: seconds - 0.1, midi: 50, force: 0.5 },
        { at: 0.8, length: seconds - 0.8, midi: 57, force: 0.5 },
        { at: 1.6, length: seconds - 1.6, midi: 64, force: 0.55 },
        { at: 2.4, length: seconds - 2.4, midi: 69, force: 0.6 },
      ],
      seconds + 0.4,
      random,
    );
    const tremble = shaped(
      shimmer.left,
      (t) => (0.25 + 0.75 * (t / seconds)) * (0.75 + 0.25 * Math.sin(TAU * (6 + 5 * (t / seconds)) * t)),
    );
    return new Canvas(seconds + 0.35)
      .play(softKick, beats.map((t, i) => `C2@${t}${i % 2 ? '?' : ''}`).join(' '), random, -5)
      .put(tremble, -1)
      .put(
        shaped(gathering(seconds, random), (t) => 0.2 + 0.8 * (t / seconds)),
        -2,
      )
      .put(whoosh(seconds, 200, 2800, random, 0.97, 0.9), -6)
      .room('hall', 0.2)
      .done(60);
  }),
  /** Bigger than yesterday, and the same friend. */
  'glow-up-burst': effect(1, -14.5, (random) =>
    new Canvas(6)
      .play(timpani, 'D3@0:1.4! D3@.96:.5 D3@1.28:1.2!', random, -5)
      .put(whoosh(1.6, 5200, 800, random, 0.06, 0.6), -9)
      .play(harp, 'D3@0:3! A3@.03:3 D4@.06:3 G4@.09:3 A4@.12:3 D5@.15:3 E5@.18:3 A5@.21:3 D6@.24:3', random, -2)
      .play(strings, 'D3+A3+D4+G4@0:.6 A3+E4+A4+C5@.64:.6 D3+A3+D4+A4@1.28:2.2', random, -2)
      .play(choirAh, 'D4+G4+D5@0:.6 E4+A4+E5@.64:.6 D4+A4+D5@1.28:2', random, -4)
      .play(flute, 'G5@0:.3 A5@.32:.3 E6@.64:.6! D6@1.28:1.9!', random, -2)
      .play(musicBox, 'G5@0:.3! A5@.32:.3! E6@.64:.6! D6@1.28:1!', random)
      .play(clarinet, 'D5@0:.3 E5@.32:.3 A4@.64:.6 A4@1.28:1.7', random, -7)
      .play(glockenspiel, 'A6@1.35:.7? D7@1.47:.7? E7@1.59:.7? A7@1.71:1?', random, -9)
      .play(claps, 'C4@0! C4@.64 C4@1.28!', random, -10)
      .play(triangle, 'C4@0! C4@1.28', random, -14)
      .put(rustle(0.4, random, 0.2), -16)
      .room('hall', 0.28)
      .done(60),
  ),
} satisfies Record<(typeof SOUND_GROUPS)['garden'][number], Effect>;

/** Seconds of the build-up, for whoever starts the burst at its end. */
export const BUILD_SECONDS = 3.5;
export const samplesOf = (seconds: number): number => Math.round(seconds * SAMPLE_RATE);
export const nothing = (): Mono => mono(0.01);
