/** Buttons, pages, rewards: the things that are heard a thousand times. Short, wooden, never in the way. */

import type { Mono } from '../dsp/basics.ts';
import { mono, SAMPLE_RATE, samples, smooth } from '../dsp/basics.ts';
import { highpass, lowpass } from '../dsp/filters.ts';
import { ring } from '../dsp/modes.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import { choirAh, softViolins, strings } from '../instruments/groups.ts';
import { claps, fingerSnap, triangle } from '../instruments/percussion.ts';
import { harp, pizzicato } from '../instruments/plucked.ts';
import { celesta, glockenspiel, kalimba, marimba, musicBox, timpani } from '../instruments/struck.ts';
import { clarinet, flute } from '../instruments/winds.ts';
import type { Effect } from './kit.ts';
import { Canvas, effect, shaped } from './kit.ts';
import { crackle, paper, pop, thump, whoosh } from './nature.ts';
import type { Voice } from './throat.ts';
import { speak } from './throat.ts';

/** A fingertip on a small wooden box. */
function woodTap(hertz: number, random: Random): Mono {
  const out = mono(0.12);
  ring(
    out,
    [
      { hertz, level: 0.4, ring: 0.05 },
      { hertz: hertz * 1.62, level: 0.16, ring: 0.03 },
      { hertz: hertz * 2.9, level: 0.05, ring: 0.014 },
    ],
    0.0012,
  );
  const skin = thump(190, 0.06, random, 0.5);
  for (let i = 0; i < skin.length; i++) out[i]! += skin[i]! * 0.5;
  return out;
}

/** Buttons are the coins of the game. They live in a jam jar. */
function buttonInJar(random: Random, loud: number): Mono {
  const out = mono(0.6);
  const jar = random.between(2150, 2500);
  ring(
    out,
    [
      { hertz: jar, level: 0.2 * loud, ring: 0.32 },
      { hertz: jar * 1.93, level: 0.13 * loud, ring: 0.2 },
      { hertz: jar * 2.87, level: 0.07 * loud, ring: 0.12 },
    ],
    0.0004,
  );
  const button = random.between(1050, 1700);
  ring(
    out,
    [
      { hertz: button, level: 0.24 * loud, ring: 0.035 },
      { hertz: button * 2.4, level: 0.12 * loud, ring: 0.02 },
    ],
    0.0003,
  );
  return out;
}

/** The voice of Wick: a flame that has learnt to talk, one crackly syllable at a time. */
export const WICK: Voice = { midi: 66, small: 1.5, breath: 0.75, bright: 0.85, growl: 0.3, sway: 0 };
const WICK_SAYS = ['b:oo-eh', 'w:ah', 'm:ee', 'k:eh', 'y:oh', 'b:ee-oo'];
const WICK_TUNES = [
  [0, 3],
  [4, 2],
  [2, 6],
  [5, 3],
  [0, 5],
  [7, 3],
];

/** A cork is pulled along a thread: up it goes. */
function threadPull(random: Random, up: number): Mono {
  const out = mono(0.3);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const hz = 330 * up ** smooth(t / 0.22);
    phase += hz / SAMPLE_RATE;
    const saw = 2 * (phase % 1) - 1;
    out[i] = saw * smooth(t / 0.01) * smooth((0.26 - t) / 0.12) * 0.3;
  }
  lowpass(highpass(out, 300, 0.7), 2600, 0.8);
  const silk = whoosh(0.28, 1800, 4200, random, 0.6);
  for (let i = 0; i < silk.length; i++) out[i]! += silk[i]! * 0.5;
  return out;
}

export const interfaceSounds = {
  'ui-tap': effect(3, -27, (random, i) =>
    new Canvas(0.4)
      .put(woodTap([587, 659, 523][i]!, random))
      .put(paper(0.03, random, 0.3, 0.6), -16)
      .room('near', 0.12)
      .done(120),
  ),
  'ui-back': effect(2, -26, (random, i) =>
    new Canvas(0.6)
      .play(marimba, ['A4@0:.1 E4@.075:.2', 'G4@0:.1 D4@.075:.2'][i]!, random)
      .put(whoosh(0.16, 1800, 700, random), -14)
      .room('near', 0.15)
      .done(120),
  ),
  'ui-open': effect(2, -25, (random, i) =>
    new Canvas(0.8)
      .play(kalimba, ['E5@.03:.1 A5@.1:.3', 'D5@.03:.1 A5@.1:.3'][i]!, random)
      .put(whoosh(0.2, 700, 2600, random, 0.6), -10)
      .room('cosy', 0.14)
      .done(120),
  ),
  'ui-close': effect(2, -26, (random, i) =>
    new Canvas(0.8)
      .play(kalimba, ['A5@0:.1 E5@.075:.3', 'A5@0:.1 D5@.075:.3'][i]!, random)
      .put(whoosh(0.2, 2400, 600, random, 0.3), -11)
      .room('cosy', 0.14)
      .done(120),
  ),
  'ui-toggle-on': effect(1, -26, (random) =>
    new Canvas(0.6)
      .put(woodTap(1320, random), -3)
      .play(celesta, 'G5@.045:.25', random, -1)
      .room('near', 0.15)
      .done(120),
  ),
  'ui-toggle-off': effect(1, -27, (random) =>
    new Canvas(0.5).put(woodTap(990, random)).play(celesta, 'D5@.045:.15?', random, -4).room('near', 0.15).done(120),
  ),
  'ui-tab': effect(2, -28, (random, i) =>
    new Canvas(0.4)
      .put(paper(0.11, random, 0.4, 0.5), -3)
      .put(woodTap([1175, 1047][i]!, random), -1, 0.02)
      .room('near', 0.1)
      .done(140),
  ),
  'ui-success': effect(2, -21, (random, i) =>
    new Canvas(1.6)
      .play(kalimba, ['G5@0:.1 A5@.09:.1 E6@.19:.5!', 'E5@0:.1 G5@.09:.1 D6@.19:.5!'][i]!, random)
      .play(celesta, ['E5@.19:.5 A5@.19:.5', 'G5@.19:.5 A5@.19:.5'][i]!, random, -7)
      .room('cosy', 0.2)
      .done(120),
  ),
  /** Two low, friendly notes: "not now", as somebody would hum it with a smile. */
  'ui-soft-no': effect(2, -24, (random, i) =>
    new Canvas(0.9)
      .play(marimba, ['E4@0:.15 D4@.14:.3', 'G4@0:.15 E4@.14:.3'][i]!, random)
      .play(clarinet, ['E4@0:.1? D4@.14:.2?', 'G4@0:.1? E4@.14:.2?'][i]!, random, -10)
      .room('near', 0.2)
      .done(100),
  ),
  reward: effect(2, -17, (random, i) =>
    new Canvas(3.2)
      .play(
        harp,
        ['D4@0:1 G4@.05:1 A4@.1:1 D5@.15:1 E5@.2:1 G5@.25:1', 'A3@0:1 D4@.05:1 E4@.1:1 A4@.15:1 D5@.2:1 E5@.25:1'][i]!,
        random,
        -6,
      )
      .play(musicBox, ['G5@.28:.2 A5@.4:.2 E6@.53:1!', 'A5@.28:.2 D6@.4:.2 E6@.53:1!'][i]!, random)
      .play(glockenspiel, 'D6@.9:.8? G6@1:.8?', random, -9)
      .play(softViolins, 'A4+D5@.3:1?', random, -14)
      .room('hall', 0.22)
      .done(120),
  ),
  'buttons-in-jar': effect(4, -21, (random, i) => {
    const canvas = new Canvas(1.3);
    const count = 3 + i;
    for (let k = 0; k < count; k++)
      canvas.put(
        buttonInJar(random, 1),
        -k * 1.3 + random.between(-2, 1),
        k * random.between(0.055, 0.095) + (k > 2 ? 0.03 : 0),
      );
    return canvas
      .put(
        crackle(0.4, (t) => 120 * Math.exp(-t / 0.1), random, 2500, 6500, 0.008),
        -10,
        0.05,
      )
      .room('near', 0.2)
      .done(200);
  }),
  'thread-gained': effect(2, -21, (random, i) =>
    new Canvas(1.4)
      .put(threadPull(random, [2, 1.78][i]!), -3)
      .play(pizzicato, ['A4@.2:.2 E5@.27:.3', 'G4@.2:.2 D5@.27:.3'][i]!, random)
      .play(celesta, ['A5@.27:.4 E6@.34:.5', 'G5@.27:.4 D6@.34:.5'][i]!, random, -7)
      .room('cosy', 0.2)
      .done(140),
  ),
  /** The four notes of the game, and then the whole family at the table. */
  'level-up': effect(1, -15.5, (random) =>
    new Canvas(5)
      .play(harp, 'D3@0:2 A3@.05:2 D4@.1:2 G4@.15:2 A4@.2:2 D5@.25:2 E5@.3:2', random, -6)
      .play(flute, 'G5@.3:.17 A5@.47:.17 E6@.64:.62! D6@1.26:.3 E6@1.56:.17 G6@1.73:1.3!', random, -1)
      .play(musicBox, 'G5@.3:.2 A5@.47:.2 E6@.64:.6! D6@1.26:.3 E6@1.56:.2 G6@1.73:1!', random, -1)
      .play(clarinet, 'E4@.64:.6 G4@1.26:.45 B4@1.73:1.3', random, -7)
      .play(strings, 'C4+G4+E5@.64:.6 G3+D4+B4+D5@1.26:.45 E4+G4+B4+E5@1.73:1.4', random, -5)
      .play(choirAh, 'G4+C5+E5@.64:.6 G4+B4+D5@1.26:.45 G4+B4+E5@1.73:1.4', random, -9)
      .play(timpani, 'C3@.64:.5 G2@1.26:.4 E3@1.73:1', random, -7)
      .play(claps, 'C4@.64 C4@1.26 C4@1.73!', random, -12)
      .play(glockenspiel, 'E6@1.76:1 G6@1.86:1 B6@1.96:1.5?', random, -9)
      .play(triangle, 'C4@1.73', random, -16)
      .room('hall', 0.24)
      .done(60),
  ),
  'page-turn': effect(3, -24, (random, i) => {
    const seconds = [0.42, 0.36, 0.5][i]!;
    return new Canvas(0.8)
      .put(paper(seconds, random, 0.65, 0.8))
      .put(whoosh(seconds, 900, 2600, random, 0.7), -7)
      .put(thump(150, 0.08, random, 0.9), -9, seconds * 0.86)
      .room('near', 0.15)
      .done(140);
  }),
  'sticker-press': effect(2, -22, (random, i) =>
    new Canvas(0.7)
      .put(paper(0.12, random, 0.5, 1.2), -8)
      .put(thump(165, 0.12, random, 0.9), 0, 0.07)
      .put(pop([520, 600][i]!, [900, 1050][i]!, 0.06, random), -7, 0.09)
      .play(kalimba, ['E5@.1:.3?', 'G5@.1:.3?'][i]!, random, -8)
      .room('near', 0.2)
      .done(90),
  ),
  /** A match, a breath, and the lantern is awake. */
  'wick-wakes': effect(1, -18, (random) => {
    const flare = whoosh(1.1, 500, 1500, random, 0.18, 0.6);
    const flame = crackle(2.6, (t) => 60 * Math.exp(-t / 0.7) + 9, random, 900, 5200, 0.003);
    return new Canvas(4.2)
      .put(
        crackle(0.16, () => 500, random, 1800, 6500, 0.002),
        -9,
      )
      .put(
        shaped(flare, (t) => 1 + 0.35 * Math.sin(38 * t) * Math.exp(-t / 0.4)),
        -5,
        0.1,
      )
      .put(flame, -14, 0.2)
      .play(strings, 'D4+A4@.35:2.2? E5@.6:1.9?', random, -9)
      .play(harp, 'D4@.5:2 G4@.62:2 A4@.74:2 D5@.86:2 E5@.98:2', random, -7)
      .play(musicBox, 'G5@1.25:.2 A5@1.45:.2 E6@1.66:.8 D6@2.3:1.2?', random, -2)
      .put(speak(WICK, [{ say: 'm:oh-ah', seconds: 0.34, tune: [0, 5], force: 0.7 }], random), -5, 2.2)
      .room('cosy', 0.25)
      .done(80);
  }),
  'wick-talks': effect(6, -23, (random, i) =>
    new Canvas(0.4)
      .put(speak(WICK, [{ say: WICK_SAYS[i]!, seconds: 0.1 + 0.012 * i, tune: WICK_TUNES[i]!, force: 0.75 }], random))
      .put(
        crackle(0.12, () => 90, random, 1600, 5600, 0.002),
        -13,
      )
      .room('near', 0.1)
      .done(160),
  ),
} satisfies Record<(typeof SOUND_GROUPS)['interface'][number], Effect>;

/** Used by other sounds that need a small dry snap of the fingers. */
export const snap = (random: Random): Mono => {
  const sound = fingerSnap([{ at: 0, length: 0.1, midi: 60, force: 0.6 }], 0.25, random);
  return sound.left.slice(0, samples(0.2));
};
