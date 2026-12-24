/** The eight soothing games. Everything a child does here gets a friendly answer, a mistake gets the friendliest. */

import type { Mono } from '../dsp/basics.ts';
import { mix, mono, SAMPLE_RATE, smooth, TAU } from '../dsp/basics.ts';
import { highpass, lowpass, sweep } from '../dsp/filters.ts';
import { pinkNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import { humming } from '../instruments/groups.ts';
import { brushTap, claps, woodBlock } from '../instruments/percussion.ts';
import { harp, pizzicato } from '../instruments/plucked.ts';
import {
  celesta,
  crockery,
  glass,
  glockenspiel,
  handbell,
  kalimba,
  marimba,
  musicBox,
  vibraphone,
} from '../instruments/struck.ts';
import { ocarina } from '../instruments/winds.ts';
import { spring } from './charms.ts';
import type { Effect } from './kit.ts';
import { Canvas, effect } from './kit.ts';
import { crackle, crunch, pop, rustle, swell, thump, whoosh } from './nature.ts';
import { speak } from './throat.ts';
import { TEAPOT } from './voices.ts';

/** Air through a relaxed mouth. In: it brightens and stops. Out: it darkens and lets go. */
function breathing(seconds: number, out: boolean, random: Random): Mono {
  const air = pinkNoise(seconds, random);
  const second = air.slice();
  const from = out ? 1250 : 620;
  const to = out ? 420 : 1500;
  sweep(air, 'band', (t) => mix(from, to, smooth(t / seconds)), 1.1);
  sweep(second, 'band', (t) => mix(from, to, smooth(t / seconds)) * 2.7, 1.8);
  for (let i = 0; i < air.length; i++) {
    const t = i / SAMPLE_RATE;
    const shape = out
      ? smooth(t / 0.18) * smooth((seconds - t) / (seconds * 0.8)) ** 1.2
      : smooth(t / (seconds * 0.7)) * smooth((seconds - t) / 0.35);
    air[i] = (air[i]! + second[i]! * 0.35) * shape;
  }
  return air;
}

/** Two woolly gloves, or a paw on a small cold heart. */
function rub(seconds: number, random: Random): Mono {
  const wool = pinkNoise(seconds, random);
  highpass(lowpass(wool, 3400, 0.6), 420, 0.6);
  for (let i = 0; i < wool.length; i++) {
    const t = i / SAMPLE_RATE;
    wool[i]! *= swell(t, seconds, 0.45) * (0.75 + 0.25 * Math.sin(TAU * 34 * t + 3 * Math.sin(TAU * 2.2 * t)));
  }
  return wool;
}

/** A slide whistle that has never been in an orchestra. */
function slide(from: number, to: number, seconds: number): Mono {
  const out = mono(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * from * (to / from) ** smooth(t / seconds)) / SAMPLE_RATE;
    out[i] =
      (Math.sin(phase) + 0.12 * Math.sin(2 * phase) + 0.05 * Math.sin(3 * phase)) *
      smooth(t / 0.02) *
      smooth((seconds - t) / 0.06) *
      0.35;
  }
  return out;
}

const LANTERNS = ['D5', 'E5', 'G5', 'A5', 'D6', 'E6', 'G6', 'A6'];

export const miniGameSounds = {
  /** About three seconds. The app matches its circle with the playback rate. */
  'breath-in': effect(1, -25, (random) =>
    new Canvas(3.4)
      .put(breathing(2.8, false, random))
      .play(vibraphone, 'D4@.1:2.6? A4@.9:1.8? E5@1.7:1?', random, -5)
      .play(humming, 'D4@.1:2.4? A4@.9:1.6?', random, -8)
      .room('cosy', 0.2)
      .done(120),
  ),
  'breath-out': effect(1, -25, (random) =>
    new Canvas(4)
      .put(breathing(3.2, true, random))
      .play(vibraphone, 'E5@0:1? A4@.7:1.4? D4@1.5:1.8?', random, -5)
      .play(humming, 'A4@.1:1.3? D4@1.5:1.4?', random, -8)
      .room('cosy', 0.2)
      .done(120),
  ),
  'rub-warm': effect(3, -25, (random) =>
    new Canvas(0.6)
      .put(rub(random.between(0.3, 0.38), random))
      .play(kalimba, 'D4@.12:.3?', random, -13)
      .room('near', 0.12)
      .done(110),
  ),
  /** Two eyes above the edge of the sofa. */
  'peek-out': effect(2, -21, (random, i) =>
    new Canvas(1)
      .put(slide([523, 587][i]!, [1047, 1175][i]!, 0.2), -2)
      .put(pop(500, 1000, 0.06, random), -7, 0.18)
      .put(speak(TEAPOT, [{ say: 'm:oo-ee', seconds: 0.2, tune: [4, 9], force: 0.55 }], random), -4, 0.26)
      .room('near', 0.2)
      .done(140),
  ),
  'peek-hide': effect(2, -22, (random, i) =>
    new Canvas(0.8)
      .put(slide([1047, 1175][i]!, [440, 494][i]!, 0.16), -2)
      .put(rustle(0.24, random, 0.3), -5, 0.1)
      .put(thump(170, 0.1, random, 0.8), -7, 0.17)
      .room('near', 0.2)
      .done(120),
  ),
  /** A match, a flame, and a bell for its place in the row. Eight rising steps. */
  'lantern-lit': effect(LANTERNS.length, -20, (random, i) =>
    new Canvas(1.9)
      .put(
        crackle(0.09, () => 600, random, 1800, 6200, 0.002),
        -13,
      )
      .put(whoosh(0.4, 500, 1400, random, 0.2, 0.8), -11, 0.03)
      .play(handbell, `${LANTERNS[i]}@.05:.7`, random)
      .play(celesta, `${LANTERNS[i]}@.05:.5?`, random, -7)
      .room('cosy', 0.26)
      .done(130),
  ),
  /** The flame ducks for a moment: "try another one". */
  'lantern-wrong': effect(1, -24, (random) =>
    new Canvas(1)
      .put(whoosh(0.32, 1500, 450, random, 0.15, 0.9), -4)
      .play(marimba, 'E4@.04:.18 D4@.2:.35?', random)
      .room('near', 0.2)
      .done(110),
  ),
  'bubble-pop': effect(4, -21, (random, i) =>
    new Canvas(0.5)
      .put(pop([420, 500, 590, 700][i]!, [1150, 1300, 1500, 1750][i]!, 0.075, random))
      .play(glass, `${['D6', 'E6', 'G6', 'A6'][i]}@.02:.2?`, random, -11)
      .room('near', 0.18)
      .done(160),
  ),
  /** This bubble had a cold. */
  'bubble-sneeze': effect(2, -20, (random, i) => {
    const sneeze = speak(
      { ...TEAPOT, breath: 0.5, bright: 0.8 },
      [
        { say: 'h:ah', seconds: 0.2, tune: [0, 3], force: 0.5, rest: 0.05 },
        { say: 'h:ah-ee', seconds: 0.12, tune: [4, 6 + i], force: 0.6, rest: 0.05 },
      ],
      random,
    );
    const spray = highpass(whoosh(0.2, 4200, 2400, random, 0.12, 0.6), 1600, 0.7);
    return new Canvas(1.2)
      .put(sneeze, -4)
      .put(spray, 0, 0.42)
      .put(
        speak(
          { ...TEAPOT, breath: 0.5, bright: 0.8 },
          [{ say: 'k:oo', seconds: 0.16, tune: [7, 1], force: 0.8 }],
          random,
        ),
        -2,
        0.45,
      )
      .put(pop(380, 900, 0.07, random), -8, 0.6)
      .room('near', 0.2)
      .done(140);
  }),
  /** The ring missed the feet: a pat on a cushion. */
  'tap-soft': effect(2, -26, (random, i) =>
    new Canvas(0.4)
      .put(thump([160, 180][i]!, 0.12, random, 0.6))
      .put(rustle(0.1, random, 0.3), -9)
      .room('near', 0.15)
      .done(100),
  ),
  'tap-good': effect(3, -21, (random, i) =>
    new Canvas(0.8)
      .play(woodBlock, 'D5@0', random)
      .put(thump(150, 0.12, random, 0.8), -2)
      .play(marimba, ['D5@0:.3', 'E5@0:.3', 'G5@0:.3'][i]!, random, -2)
      .room('near', 0.2)
      .done(100),
  ),
  'tap-great': effect(3, -19, (random, i) =>
    new Canvas(1.2)
      .play(claps, 'C4@0!', random, -1)
      .put(thump(150, 0.12, random, 0.8), -3)
      .play(marimba, ['D5+A5@0:.3!', 'E5+A5@0:.3!', 'G5+D6@0:.3!'][i]!, random)
      .play(glockenspiel, ['A6@.05:.5?', 'E6@.05:.5?', 'D7@.05:.5?'][i]!, random, -7)
      .room('near', 0.22)
      .done(100),
  ),
  /** Four moves that can be told apart with closed eyes: a nod, a hop, a wiggle and a twirl. */
  'copy-move-1': effect(1, -20, (random) =>
    new Canvas(0.9)
      .play(kalimba, 'D5@0:.4!', random)
      .put(thump(196, 0.14, random, 0.4), -6)
      .room('near', 0.2)
      .done(110),
  ),
  'copy-move-2': effect(1, -20, (random) =>
    new Canvas(0.9)
      .put(slide(587, 1319, 0.13), -6)
      .play(ocarina, 'E5@.1:.26', random)
      .play(woodBlock, 'E5@.1', random, -7)
      .room('near', 0.2)
      .done(130),
  ),
  'copy-move-3': effect(1, -20, (random) =>
    new Canvas(1)
      .play(pizzicato, 'G4@0:.12! A4@.1:.12? G4@.2:.12? A4@.3:.3!', random)
      .put(spring(392, 0.3), -10)
      .room('near', 0.2)
      .done(110),
  ),
  'copy-move-4': effect(1, -20, (random) =>
    new Canvas(1.2)
      .play(glockenspiel, 'A5@0:.12 D6@.06:.12 E6@.12:.12 A6@.18:.5!', random)
      .put(whoosh(0.35, 900, 3200, random, 0.5, 1.4), -10)
      .room('near', 0.22)
      .done(150),
  ),
  /** One slow swing of the cradle, there and back. */
  'lullaby-sway': effect(3, -24, (random, i) =>
    new Canvas(2.6)
      .play(humming, ['G4@.05:.7? D4@.85:.95?', 'A4@.05:.7? E4@.85:.95?', 'A4@.05:.7? D4@.85:.95?'][i]!, random)
      .play(musicBox, ['G5@.05:.6? D5@.85:.8?', 'A5@.05:.6? E5@.85:.8?', 'A5@.05:.6? D5@.85:.8?'][i]!, random, -5)
      .play(harp, ['G3@.05:1.4?', 'A3@.05:1.4?', 'D4@.05:1.4?'][i]!, random, -9)
      .room('cosy', 0.28)
      .done(110),
  ),
} satisfies Record<(typeof SOUND_GROUPS)['mini-game'][number], Effect>;

/** Crunch, crunch, and a very small "nyam" with every bite. Used wherever somebody eats. */
export function munch(random: Random, bites: number, crisp: number): Mono {
  const gap = 0.27;
  const canvas = new Canvas(gap * bites + 0.3);
  for (let i = 0; i < bites; i++) {
    const at = i * gap + random.between(0, 0.02);
    const quieter = (-5 * i) / bites;
    const nyam = { say: 'm:ah-mm', seconds: 0.17, tune: [2 + random.between(-1, 2), 5, 0], force: 0.5 };
    canvas.put(crunch(random, crisp), quieter, at).put(speak(TEAPOT, [nyam], random), quieter - 6, at + 0.05);
  }
  return canvas.out;
}

export { slide };
export const tick = (random: Random, note: string): Mono =>
  new Canvas(0.3).play(crockery, `${note}@0?`, random).play(brushTap, 'C4@0?', random, -8).out;
