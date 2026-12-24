/** The stage: hits are cheers, the wind is hugged, and nobody is ever beaten, only tired. */

import type { Mono } from '../dsp/basics.ts';
import { add, mono, SAMPLE_RATE, samples, smooth } from '../dsp/basics.ts';
import { bandpass, highpass } from '../dsp/filters.ts';
import { whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import { choirOo, softViolins, strings } from '../instruments/groups.ts';
import { claps, handDrum, softKick, tambourine, triangle } from '../instruments/percussion.ts';
import { harp, pizzicato, uprightBass } from '../instruments/plucked.ts';
import { celesta, glockenspiel, kalimba, marimba, musicBox, timpani, vibraphone } from '../instruments/struck.ts';
import { clarinet, recorder } from '../instruments/winds.ts';
import type { Effect } from './kit.ts';
import { Canvas, effect } from './kit.ts';
import { munch, slide } from './mini-games.ts';
import { rustle, thump, whoosh } from './nature.ts';
import type { Syllable } from './throat.ts';
import { speak } from './throat.ts';
import { HAPPY } from './voices.ts';

/** Small creatures on the benches, none of them together: everybody starts, sings and stops in an own way. */
export function crowd(random: Random, people: number, says: readonly Syllable[], spread: number): Mono {
  const seconds = says.reduce((sum, s) => sum + s.seconds + (s.rest ?? 0), 0) * 1.35 + spread + 0.3;
  const out = mono(seconds);
  for (let p = 0; p < people; p++) {
    const who = random.fork(`fan${p}`);
    const voice = {
      ...HAPPY,
      midi: HAPPY.midi + who.between(-7, 6),
      small: who.between(1.15, 1.6),
      breath: who.between(0.15, 0.4),
      bright: who.between(0.5, 0.8),
    };
    const pace = who.between(0.75, 1.3);
    const own = says.map((s) => ({
      ...s,
      seconds: s.seconds * pace,
      tune: s.tune.map((x) => x * who.between(0.6, 1.2)),
    }));
    add(out, speak(voice, own, who), samples(who.next() * spread), who.between(0.5, 1));
  }
  return out;
}

/** The two palms of one pair of hands, heard from across the lawn. */
function palms(random: Random): Mono {
  const out = whiteNoise(0.05, random);
  const slap = highpass(out.slice(), 3000, 0.6);
  bandpass(out, 900 * 2 ** random.between(-0.4, 0.9), random.between(0.9, 1.8));
  const long = 0.008 * random.between(0.7, 1.4);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = (out[i]! + slap[i]! * 0.1) * smooth(t / 0.0012) * Math.exp(-t / long);
  }
  return out;
}

/** Friendly applause: many hands, and every pair has its own idea of the rhythm. */
export function applause(random: Random, seconds: number, hands: number): Mono {
  const out = mono(seconds);
  for (let h = 0; h < hands; h++) {
    const who = random.fork(`hands${h}`);
    const gap = who.between(0.19, 0.29);
    const near = who.between(0.5, 1);
    for (let t = who.next() * 0.35; t < seconds - 0.06; t += gap * who.between(0.9, 1.1)) {
      const fade = smooth(t / 0.3 + 0.2) * smooth((seconds - 0.06 - t) / (seconds * 0.6));
      add(out, palms(who), samples(t), near * fade * who.between(0.7, 1));
    }
  }
  return out;
}

const YEAH: Syllable[] = [{ say: 'y:eh-ah', seconds: 0.34, tune: [2, 7, 4], force: 0.8 }];
const HEY: Syllable[] = [{ say: 'h:eh', seconds: 0.2, tune: [2, 5, 2], force: 0.75 }];

export const cheerOffSounds = {
  /** Late or early: a kind word all the same. */
  'cheer-soft': effect(2, -22, (random, i) =>
    new Canvas(0.8)
      .put(thump(180, 0.12, random, 0.6), -2)
      .play(marimba, ['D4@0:.25', 'E4@0:.25'][i]!, random)
      .play(pizzicato, ['A4@.02:.2?', 'A4@.02:.2?'][i]!, random, -6)
      .room('near', 0.2)
      .done(90),
  ),
  'cheer-nice': effect(3, -19.5, (random, i) =>
    new Canvas(1.1)
      .play(claps, 'C4@0', random, -3)
      .play(marimba, ['D4+A4@0:.3 D5@.08:.3', 'E4+A4@0:.3 E5@.08:.3', 'G4+D5@0:.3 G5@.08:.3'][i]!, random)
      .play(uprightBass, ['D2@0:.3', 'A2@0:.3', 'G2@0:.3'][i]!, random, -7)
      .room('near', 0.25)
      .done(80),
  ),
  'cheer-great': effect(3, -18, (random, i) =>
    new Canvas(1.5)
      .play(claps, 'C4@0! C4@.16?', random, -2)
      .play(
        marimba,
        ['D4+A4@0:.3! D5@.07:.3 A5@.14:.4!', 'E4+A4@0:.3! E5@.07:.3 A5@.14:.4!', 'G4+D5@0:.3! G5@.07:.3 D6@.14:.4!'][
          i
        ]!,
        random,
      )
      .play(glockenspiel, ['A5@.14:.5 D6@.2:.6?', 'A5@.14:.5 E6@.2:.6?', 'D6@.14:.5 G6@.2:.6?'][i]!, random, -8)
      .play(uprightBass, ['D2@0:.3', 'A2@0:.3', 'G2@0:.3'][i]!, random, -6)
      .put(crowd(random, 3, HEY, 0.04), -7, 0.03)
      .room('near', 0.28)
      .done(80),
  ),
  /** Right on the beat, and the whole bench jumps up. */
  'cheer-perfect': effect(2, -16.5, (random, i) =>
    new Canvas(2.2)
      .play(claps, 'C4@0! C4@.14 C4@.28!', random, -3)
      .play(softKick, 'C2@0!', random, -5)
      .play(marimba, 'D4+A4@0:.3! E5@.07:.25 G5@.14:.25 A5@.21:.25 D6@.28:.5!', random, -1)
      .play(musicBox, ['A5@.14:.2 D6@.28:.7! A6@.4:.7?', 'G5@.14:.2 E6@.28:.7! A6@.4:.7?'][i]!, random)
      .play(harp, 'D4@0:1 A4@.04:1 D5@.08:1 E5@.12:1 A5@.16:1', random, -6)
      .put(crowd(random, 5, YEAH, 0.09), -4, 0.12)
      .play(triangle, 'C4@.28', random, -15)
      .room('cosy', 0.25)
      .done(70),
  ),
  'cheer-special': effect(1, -16, (random) =>
    new Canvas(3.6)
      .play(handDrum, 'A2@0? A2@.09? A2@.18? A2@.27 A2@.36 A2@.45 A2@.54! A2@.63! D2@.74!', random, -3)
      .put(whoosh(0.8, 300, 2600, random, 0.9, 0.9), -7)
      .play(harp, 'D3@.74:2 A3@.78:2 D4@.82:2 E4@.86:2 A4@.9:2 D5@.94:2 E5@.98:2 A5@1.02:2', random, -3)
      .play(strings, 'D4+A4+E5@.74:1.2!', random, -5)
      .play(musicBox, 'G5@.74:.12 A5@.86:.12 E6@.98:.4! D6@1.36:.8!', random)
      .put(crowd(random, 6, [{ say: 'w:oo-ah', seconds: 0.75, tune: [0, 7, 9, 5], force: 0.75 }], 0.12), -4, 0.78)
      .put(applause(random, 1.7, 50), -10, 1)
      .play(glockenspiel, 'A6@1.4:.6? D7@1.52:.7?', random, -10)
      .room('cosy', 0.28)
      .done(60),
  ),
  /** Here comes the grumpy wind: early enough to open the arms. */
  'gust-incoming': effect(2, -20, (random, i) =>
    new Canvas(1.6)
      .put(whoosh(1.05, 260, [1250, 1500][i]!, random, 0.82, 1.5), 0)
      .put(rustle(0.9, random, 0.8), -10, 0.1)
      .play(choirOo, 'D4@.15:.7? E4@.55:.45?', random, -11)
      .room('cosy', 0.2)
      .done(90),
  ),
  /** Oof. And then it is warm in there. */
  'hug-the-wind': effect(2, -18, (random, i) =>
    new Canvas(1.9)
      .put(thump(130, 0.2, random, 0.5), -2)
      .put(whoosh(0.5, 1600, 320, random, 0.1, 1), -5)
      .put(speak(HAPPY, [{ say: 'h:oo-mm', seconds: 0.22, tune: [2, -2], force: 0.55 }], random), -7, 0.03)
      .play(vibraphone, ['D4+A4@.1:.9 E5@.22:.9', 'G3+D4@.1:.9 A4@.22:.9'][i]!, random, -1)
      .play(harp, ['D4@.1:1 G4@.15:1 A4@.2:1 E5@.25:1', 'G3@.1:1 D4@.15:1 G4@.2:1 A4@.25:1'][i]!, random, -5)
      .room('cosy', 0.28)
      .done(70),
  ),
  /** Two friends clap hands as one goes and the other comes. */
  'cheer-swap': effect(2, -20, (random, i) =>
    new Canvas(1.2)
      .put(whoosh(0.26, 2400, 700, random, 0.4, 1.2), -4)
      .put(whoosh(0.28, 700, 2800, random.fork('in'), 0.6, 1.2), -3, 0.2)
      .play(claps, 'C4@.22', random, -5)
      .play(
        marimba,
        ['A4@.05:.15 E4@.13:.15 A4@.3:.15 D5@.38:.35!', 'G4@.05:.15 D4@.13:.15 A4@.3:.15 E5@.38:.35!'][i]!,
        random,
      )
      .room('near', 0.22)
      .done(100),
  ),
  'cheer-snack': effect(2, -20, (random, i) =>
    new Canvas(1.6)
      .put(munch(random, 2, 1.1), -1)
      .play(kalimba, ['A4@.5:.15 D5@.6:.4', 'G4@.5:.15 D5@.6:.4'][i]!, random)
      .play(celesta, ['A5@.6:.4?', 'G5@.6:.4?'][i]!, random, -7)
      .room('near', 0.2)
      .done(110),
  ),
  /** A yawn, a sigh, a cushion. */
  'foe-tired': effect(2, -19, (random, i) =>
    new Canvas(2.2)
      .put(
        speak(
          { ...HAPPY, midi: 57, small: 1.25, breath: 0.4, bright: 0.45 },
          [
            {
              say: 'h:ah-oh-oo',
              seconds: 0.72,
              tune: [
                [4, 7, 3, -4],
                [2, 6, 1, -5],
              ][i]!,
              force: 0.6,
            },
          ],
          random,
        ),
        0,
      )
      .put(slide(660, 220, 0.5), -9, 0.3)
      .put(thump(120, 0.24, random, 0.5), -3, 0.84)
      .put(rustle(0.26, random, 0.2), -9, 0.86)
      .play(marimba, 'A3@.86:.25? D3@1.02:.4?', random, -7)
      .room('cosy', 0.2)
      .done(80),
  ),
  'match-won': effect(1, -15, (random) =>
    new Canvas(6)
      .play(recorder, 'G5@0:.14 A5@.15:.14 E6@.3:.44! D6@.78:.14 E6@.93:.14 A6@1.08:1.1!', random, -3)
      .play(musicBox, 'G5@0:.14 A5@.15:.14 E6@.3:.44! D6@.78:.14 E6@.93:.14 A6@1.08:1!', random, -1)
      .play(
        marimba,
        'G4@0:.14 A4@.15:.14 E5@.3:.4! D5@.78:.14 E5@.93:.14 A5@1.08:.7! D4+A4@.3:.3 G4+D5@.78:.2 A4+E5@1.08:.6!',
        random,
      )
      .play(uprightBass, 'D2@.3:.4! G2@.78:.25 A2@1.08:.3! D2@1.62:.9!', random, -4)
      .play(strings, 'D4+A4+E5@.3:.44 G4+B4+D5@.78:.28 A4+D5+E5@1.08:.52 D4+F#4+A4+D5@1.62:1.3', random, -6)
      .play(claps, 'C4@.3! C4@.78 C4@1.08! C4@1.62!', random, -8)
      .play(tambourine, 'C4@.3 C4@.55? C4@.78 C4@.93? C4@1.08 C4@1.62!', random, -13)
      .play(glockenspiel, 'D6@1.62:.6! F#6@1.72:.6 A6@1.82:.6 D7@1.92:1!', random, -7)
      .play(timpani, 'D3@1.62:1!', random, -7)
      .put(crowd(random, 7, YEAH, 0.2), -7, 1.12)
      .put(applause(random, 3, 80), -12, 1.6)
      .room('hall', 0.2)
      .done(60),
  ),
  /** A door that stays open: "you were close, have a biscuit, come again". */
  'match-not-yet': effect(1, -18.5, (random) =>
    new Canvas(4)
      .play(clarinet, 'E4@0:.28 D4@.3:.28 A3@.6:.62 G4@1.35:.22 A4@1.6:.22 E5@1.86:.95', random, -1)
      .play(
        harp,
        'D3@.6:1.5 A3@.68:1.5 D4@.76:1.5 G4@.84:1.5 D3@1.86:1.6 A3@1.94:1.6 E4@2.02:1.6 A4@2.1:1.6',
        random,
        -4,
      )
      .play(softViolins, 'D4+A4@.6:1.1? D4+A4+E5@1.86:1.1?', random, -8)
      .play(celesta, 'A5@2.1:.5? D6@2.24:.8?', random, -9)
      .room('cosy', 0.28)
      .done(80),
  ),
} satisfies Record<(typeof SOUND_GROUPS)['cheer-off'][number], Effect>;
