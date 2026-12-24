/** Two people, one adventure: the handshake, gifts, trades and twelve small ways to say something without words. */

import type { Mono } from '../dsp/basics.ts';
import { loopSeconds, mono, SAMPLE_RATE, samples, smooth, TAU } from '../dsp/basics.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import { choirAh, choirOo, softViolins } from '../instruments/groups.ts';
import { feltPiano } from '../instruments/keys.ts';
import { claps, fingerSnap, handDrum, shaker, softKick, woodBlock } from '../instruments/percussion.ts';
import { guitar, harp, pizzicato, ukulele, uprightBass } from '../instruments/plucked.ts';
import { celesta, glockenspiel, handbell, kalimba, marimba, musicBox, vibraphone } from '../instruments/struck.ts';
import { clarinet, ocarina, whistling } from '../instruments/winds.ts';
import { applause, crowd } from './cheer-off.ts';
import type { Effect } from './kit.ts';
import { Canvas, effect, loopEffect, wrapLoop } from './kit.ts';
import { munch } from './mini-game.ts';
import { paper, rustle, thump, whoosh } from './nature.ts';
import { speak } from './throat.ts';
import { GIGGLING, giggle, HAPPY } from './voice.ts';

/** Two beats at 72 per minute, with a warm hum that ties them together. */
function heartbeat(random: Random): Mono {
  const seconds = loopSeconds(60 / 36);
  const canvas = new Canvas(seconds + 1.2);
  for (const beat of [0, seconds / 2])
    canvas.put(thump(62, 0.3, random, 0.35), 0, beat + 0.01).put(thump(78, 0.24, random, 0.3), -4, beat + 0.2);
  canvas.play(vibraphone, `D4@.01:.7? A4@${(seconds / 2 + 0.01).toFixed(3)}:.7?`, random, -5);
  const out = wrapLoop(canvas.out, seconds);
  // whole turns per loop, so the hum has no seam
  const turns = [146.83, 220].map((hz) => Math.round(hz * seconds) / seconds);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const breathing = 0.7 + 0.3 * Math.cos((TAU * 2 * t) / seconds);
    out[i]! +=
      (Math.sin(TAU * turns[0]! * t) + 0.7 * Math.sin(TAU * turns[1]! * t) + 0.2 * Math.sin(TAU * turns[0]! * 2 * t)) *
      0.02 *
      breathing;
  }
  return out;
}

export const togetherSounds = {
  'handshake-heartbeat': loopEffect(-22, heartbeat),
  /** Both hearts have found the same beat. */
  'handshake-done': effect(1, -16.5, (random) =>
    new Canvas(3.6)
      .play(softKick, 'C2@0! C2@.17', random, -4)
      .play(clarinet, 'D4@.05:.5 A4@.58:1.4', random, -5)
      .play(ocarina, 'A4@.05:.5 E5@.58:.3 D5@.9:1.1', random, -4)
      .play(harp, 'D3@.58:2 A3@.64:2 D4@.7:2 G4@.76:2 A4@.82:2 E5@.88:2', random, -3)
      .play(musicBox, 'G5@.3:.13 A5@.44:.13 E6@.58:.35! D6@.9:1!', random)
      .play(choirAh, 'D4+A4@.58:1.3?', random, -9)
      .room('hall', 0.24)
      .done(70),
  ),
  /** Somebody joins in: first one voice, then two. */
  'duet-joined': effect(1, -17.5, (random) =>
    new Canvas(2.8)
      .play(ocarina, 'G5@0:.16 A5@.17:.16 E5@.35:.3 D5@.7:.9', random, -1)
      .play(clarinet, 'A4@.35:.3 G4@.7:.16 A4@.88:.75', random, -1)
      .play(ukulele, 'D4+A4@.35:.5? G4+D5@.7:.9?', random, -7)
      .play(celesta, 'D6@.88:.4? A6@1:.7?', random, -9)
      .room('cosy', 0.26)
      .done(100),
  ),
  /** Paper, a ribbon, and what is inside. */
  gift: effect(1, -18, (random) =>
    new Canvas(3)
      .put(paper(0.32, random, 0.4, 1.2), -4)
      .put(whoosh(0.16, 1200, 4200, random, 0.7, 1.2), -9, 0.34)
      .put(paper(0.2, random.fork('lid'), 0.3, 1), -8, 0.46)
      .play(harp, 'G4@.6:1 A4@.65:1 D5@.7:1 E5@.75:1 G5@.8:1', random, -5)
      .play(musicBox, 'A5@.6:.14 D6@.74:.14 E6@.88:.9!', random)
      .play(glockenspiel, 'A6@.95:.5? E7@1.07:.7?', random, -11)
      .room('cosy', 0.24)
      .done(120),
  ),
  /** One goes this way, one goes that way, and both arrive. */
  'trade-done': effect(1, -17, (random) =>
    new Canvas(3.2)
      .put(whoosh(0.42, 600, 2600, random, 0.5, 1.4), -6)
      .put(whoosh(0.42, 2600, 600, random.fork('back'), 0.5, 1.4), -7, 0.16)
      .play(kalimba, 'D5@0:.1 E5@.1:.1 G5@.2:.1 A5@.3:.1', random, -3)
      .play(marimba, 'A4@.05:.1 G4@.15:.1 E4@.25:.1 D4@.35:.1', random, -3)
      .play(vibraphone, 'D4+A4+E5@.55:1.2', random)
      .play(musicBox, 'D6@.55:.3! A6@.7:.8', random, -3)
      .play(handbell, 'D5@.55:1', random, -8)
      .room('cosy', 0.26)
      .done(80),
  ),
  'emote-hi': effect(1, -18.5, (random) =>
    new Canvas(1.1)
      .put(
        speak(
          HAPPY,
          [
            { say: 'h:eh', seconds: 0.16, tune: [3, 5], force: 0.75, rest: 0.03 },
            { say: 'y:oh', seconds: 0.3, tune: [9, 5], force: 0.8 },
          ],
          random,
        ),
      )
      .play(kalimba, 'E5@.05:.12 A5@.22:.3', random, -7)
      .room('near', 0.18)
      .done(120),
  ),
  'emote-heart': effect(1, -18.5, (random) =>
    new Canvas(2)
      .play(softKick, 'C2@0! C2@.17 C2@.7? C2@.86?', random, -3)
      .play(musicBox, 'A5@.05:.3 E6@.24:.8!', random)
      .play(harp, 'D4@.05:1 A4@.1:1 E5@.15:1', random, -6)
      .room('cosy', 0.24)
      .done(60),
  ),
  'emote-laugh': effect(2, -18, (random, i) =>
    new Canvas(1.5)
      .put(speak(GIGGLING, giggle(5 + i, 6 + i), random))
      .put(speak({ ...GIGGLING, midi: 58, small: 1.2 }, giggle(4, 5), random.fork('friend')), -8, 0.21)
      .room('near', 0.18)
      .done(130),
  ),
  'emote-wow': effect(1, -18, (random) =>
    new Canvas(1.8)
      .put(speak(HAPPY, [{ say: 'w:ah-oo', seconds: 0.72, tune: [-2, 6, 8, 1], force: 0.8 }], random))
      .play(glockenspiel, 'A5@.2:.3? D6@.28:.3? E6@.36:.3? A6@.44:.7?', random, -9)
      .room('cosy', 0.2)
      .done(120),
  ),
  'emote-lets-go': effect(1, -18, (random) =>
    new Canvas(1.4)
      .play(handDrum, 'D3@0 D3@.12? D3@.24 A3@.36!', random, -4)
      .play(whistling, 'D5@0:.1 G5@.12:.1 A5@.24:.1 D6@.36:.38!', random)
      .play(uprightBass, 'D2@0:.1 A2@.24:.1 D2@.36:.4!', random, -5)
      .play(claps, 'C4@.36!', random, -8)
      .room('near', 0.2)
      .done(80),
  ),
  /** Tick, tock, tick: "I am still tying my shoe". */
  'emote-wait': effect(1, -20, (random) =>
    new Canvas(1.5)
      .play(woodBlock, 'E5@0 A4@.24 E5@.48 A4@.72', random)
      .play(pizzicato, 'A4@0:.12 E4@.24:.12 A4@.48:.12 E4@.72:.3', random, -4)
      .room('near', 0.18)
      .done(100),
  ),
  /** A small bow with two bells. */
  'emote-thanks': effect(1, -18.5, (random) =>
    new Canvas(1.9)
      .play(handbell, 'E5@0:.4 A5@.26:.8!', random)
      .play(celesta, 'A5@.26:.4? E6@.36:.7?', random, -7)
      .play(choirOo, 'A4@.05:.9?', random, -12)
      .room('cosy', 0.24)
      .done(110),
  ),
  /** Arms around somebody, and a squeeze. */
  'emote-hug': effect(1, -19, (random) =>
    new Canvas(2.2)
      .put(rustle(0.38, random, 0.5), -7)
      .put(speak(HAPPY, [{ say: 'm:oo-mm', seconds: 0.62, tune: [0, 4, 2, -1], force: 0.55 }], random), -1, 0.16)
      .play(feltPiano, 'D3+A3@.1:1.2 E4@.2:1.1 A4@.3:1', random, -1)
      .play(softViolins, 'A4+E5@.2:.9?', random, -10)
      .room('cosy', 0.24)
      .done(80),
  ),
  'emote-dance': effect(1, -18, (random) =>
    new Canvas(1.9)
      .play(softKick, 'C2@0! C2@.36 C2@.72!', random, -3)
      .play(shaker, 'C4@0 C4@.18? C4@.36 C4@.54? C4@.72 C4@.9?', random, -10)
      .play(fingerSnap, 'C4@.18 C4@.54 C4@.9', random, -8)
      .play(uprightBass, 'D2@0:.15 A2@.27:.1 D2@.36:.15 G2@.63:.1 A2@.72:.3', random, -3)
      .play(marimba, 'D5@0:.1 E5@.09:.1 G5@.18:.1 A5@.36:.15! G5@.54:.1 A5@.63:.1 D6@.72:.3!', random)
      .room('near', 0.2)
      .done(60),
  ),
  'emote-snack': effect(1, -20, (random) =>
    new Canvas(1.6)
      .put(munch(random, 3, 1))
      .put(speak(HAPPY, [{ say: 'mm', seconds: 0.36, tune: [0, 5, 3], force: 0.55 }], random), -3, 0.72)
      .room('near', 0.14)
      .done(110),
  ),
  /** Knock, knock: "let us go home, there is soup". */
  'emote-home': effect(1, -19, (random) =>
    new Canvas(2.2)
      .put(knocking(random), -3)
      .play(guitar, 'G3@.52:1.2 D4@.56:1.2 G4@.6:1.2 A4@.64:1.2 D5@.68:1.2', random)
      .play(celesta, 'D5@.52:.3 G5@.72:.8?', random, -7)
      .room('cosy', 0.2)
      .done(90),
  ),
  'emote-cheer': effect(1, -17, (random) =>
    new Canvas(2.2)
      .put(crowd(random, 6, [{ say: 'y:eh-ah', seconds: 0.5, tune: [2, 9, 7, 5], force: 0.8 }], 0.1), -1)
      .put(applause(random, 1.9, 80), -3, 0.1)
      .play(glockenspiel, 'D6@.1:.3 A6@.22:.7', random, -9)
      .room('cosy', 0.18)
      .done(100),
  ),
} satisfies Record<(typeof SOUND_GROUPS)['together'][number], Effect>;

/** Knuckles on a wooden door. */
function knocking(random: Random): Mono {
  const out = mono(0.6);
  for (const at of [0.01, 0.2]) {
    const from = samples(at);
    const knuckle = thump(random.between(215, 240), 0.13, random, 1.6);
    for (let i = 0; i < knuckle.length; i++) out[from + i]! += knuckle[i]! * smooth(i / 20);
  }
  return out;
}
