/** Twelve small gifts for a creature in the Mist: one phrase per element, each on its own instrument. */
import type { Mono } from '../dsp/basics.ts';
import { mono, SAMPLE_RATE, smooth, TAU } from '../dsp/basics.ts';
import { highpass } from '../dsp/filters.ts';
import { whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import { choirAh, choirOo, humming, softViolins } from '../instruments/groups.ts';
import { feltPiano } from '../instruments/keys.ts';
import { triangle, woodBlock } from '../instruments/percussion.ts';
import { harp, mandolin, pizzicato, ukulele } from '../instruments/plucked.ts';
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
import { flute, whistling } from '../instruments/winds.ts';
import { Canvas, effect } from './kit.ts';
import { crackle, droplet, pop, rustle, thump, whoosh } from './nature.ts';

const LEVEL = -18;

/** A tiny friendly spark, not a shock. */
export function spark(seconds: number, random: Random): Mono {
  const out = crackle(seconds, (t) => 900 * (1 - t / seconds), random, 2400, 8000, 0.0012);
  const hiss = highpass(whiteNoise(seconds, random), 4500, 0.7);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i]! +=
      hiss[i]! * 0.12 * (Math.sin(TAU * 96 * t) > 0.2 ? 1 : 0.15) * smooth((seconds - t) / 0.06) * smooth(t / 0.004);
  }
  return out;
}

/** A spring under a jack-in-the-box. */
export function spring(from: number, seconds: number): Mono {
  const out = mono(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    const shake = Math.sin(TAU * (17 - 9 * (t / seconds)) * t);
    phase += (TAU * from * (1 + 0.5 * (t / seconds)) * 2 ** ((shake * 3.2 * (1 - t / seconds)) / 12)) / SAMPLE_RATE;
    out[i] =
      (Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.18 * Math.sin(3 * phase)) *
      smooth(t / 0.004) *
      Math.exp(-t / (seconds / 3.6)) *
      0.4;
  }
  return out;
}

export const charmSounds = {
  /** A blanket straight from the heater. */
  'charm-cozy': effect(1, LEVEL, (random) =>
    new Canvas(3)
      .put(rustle(0.4, random, 0.4), -15)
      .play(feltPiano, 'D3+A3@.05:1.6 G4@.1:.25 A4@.33:.25 E5@.56:.5! D5@1.02:1', random)
      .play(humming, 'D4+A4@.5:1.3?', random, -7)
      .room('cosy', 0.25)
      .done(80),
  ),
  /** Three drops and the ring they make. */
  'charm-splash': effect(1, LEVEL, (random) =>
    new Canvas(2.4)
      .put(droplet(659, random, 0.2, 0.55), -2)
      .put(droplet(880, random, 0.18, 0.55), -2, 0.13)
      .put(droplet(1175, random, 0.17, 0.55), -2, 0.26)
      .play(glass, 'E5@0:.5 A5@.13:.5 D6@.26:.6 A5@.45:.4? E6@.58:.9', random, -1)
      .play(harp, 'A3@.26:1 E4@.32:1 A4@.38:1', random, -9)
      .room('well', 0.25)
      .done(120),
  ),
  /** A flower that has decided to open now. */
  'charm-bloom': effect(1, LEVEL, (random) =>
    new Canvas(3)
      .play(harp, 'G3@0:2 D4@.09:2 G4@.18:2 A4@.27:2 D5@.36:2 E5@.45:2 G5@.54:2', random, -2)
      .play(flute, 'A5@.4:.16 B5@.56:.12 D6@.68:.9', random, -1)
      .put(rustle(0.7, random, 0.6), -17, 0.05)
      .room('cosy', 0.28)
      .done(120),
  ),
  /** Somebody blows on a dandelion clock. */
  'charm-breeze': effect(1, LEVEL, (random) =>
    new Canvas(2.8)
      .put(whoosh(1.5, 600, 2400, random, 0.45, 1.6), -6)
      .play(flute, 'D5@.1:.11 E5@.21:.11 G5@.32:.11 A5@.43:.11 D6@.54:.24! A5@.78:.14 E6@.92:.85', random)
      .play(glockenspiel, 'E6@.95:.7? A6@1.1:.7?', random, -12)
      .room('hall', 0.22)
      .done(140),
  ),
  /** Four flat stones on a wall, and the wall holds. */
  'charm-pebble': effect(1, LEVEL, (random) =>
    new Canvas(2)
      .play(marimba, 'D4@0:.2! D4@.13:.2? G4@.26:.2 A4@.42:.2! D5+D4@.62:.7!', random)
      .play(woodBlock, 'D5@0 D5@.13? G5@.26 A5@.42 D5@.62!', random, -6)
      .put(thump(110, 0.2, random, 0.5), -7, 0.62)
      .room('cosy', 0.18)
      .done(80),
  ),
  /** Ice flowers grow over a window. */
  'charm-frost': effect(1, LEVEL - 1, (random) =>
    new Canvas(3.2)
      .play(glass, 'A5@0:.6 E6@.1:.6 D6@.2:.6 A6@.34:.8! G6@.52:.5? E6@.66:1', random)
      .play(celesta, 'E6@.1:.4? A6@.34:.5 D6@.8:.8?', random, -5)
      .put(
        crackle(0.9, (t) => 70 * Math.exp(-t / 0.4), random, 3200, 8000, 0.012),
        -15,
        0.05,
      )
      .play(softViolins, 'E6@.3:1.3?', random, -16)
      .room('hall', 0.3)
      .done(180),
  ),
  /** A spark jumps from a jumper to a nose. */
  'charm-zap': effect(1, LEVEL, (random) =>
    new Canvas(1.8)
      .put(spark(0.22, random), -7)
      .play(mandolin, 'E5@.05:.06 E5@.11:.06 E5@.17:.06 A5@.23:.06 A5@.29:.06 D6@.36:.3!', random)
      .play(pizzicato, 'A3@.05:.2 D4@.36:.3!', random, -4)
      .play(glockenspiel, 'D6@.36:.3 A6@.44:.6!', random, -5)
      .put(spark(0.1, random.fork('end')), -12, 0.44)
      .room('near', 0.25)
      .done(120),
  ),
  /** The tune that somebody hums while washing up. */
  'charm-tune': effect(1, LEVEL, (random) =>
    new Canvas(2.8)
      .play(whistling, 'G5@0:.18 A5@.18:.18 E6@.38:.42! D6@.8:.2 A5@1:.7', random)
      .play(ukulele, 'D4+G4+A4@.38:.5 D4+A4+D5@.98:.9?', random, -6)
      .room('cosy', 0.28)
      .done(120),
  ),
  /** The spoon is licked. The bowl, too. */
  'charm-sweet': effect(1, LEVEL, (random) =>
    new Canvas(2)
      .play(crockery, 'A5@0 E6@.11?', random, -5)
      .play(celesta, 'E5@.12:.3 G5@.24:.3 A5@.36:.3 D6@.5:.7!', random)
      .play(kalimba, 'D4@.12:.6 A4@.36:.6', random, -5)
      .put(pop(480, 980, 0.07, random), -7, 0.66)
      .room('cosy', 0.22)
      .done(120),
  ),
  /** A thought that arrives backwards. */
  'charm-dream': effect(1, LEVEL, (random) =>
    new Canvas(3.6)
      .put(backwards(new Canvas(0.9).play(vibraphone, 'D4+A4+E5@0:.9', random).out), -7)
      .play(vibraphone, 'G4@.85:1 A4@1.05:1 E5@1.28:1.2 D5@1.62:1.4', random)
      .play(choirOo, 'D4+A4@.5:1.7 E5@1.2:1.1?', random, -5)
      .room('sky', 0.28)
      .done(100),
  ),
  /** Somebody finds the light switch in a dark hall. */
  'charm-shine': effect(1, LEVEL, (random) =>
    new Canvas(3)
      .play(glockenspiel, 'D5@0:.3 A5@.08:.3 D6@.16:.3 E6@.24:.3 A6@.34:1!', random, -1)
      .play(softViolins, 'D5+A5@.2:1.2', random, -6)
      .play(triangle, 'C4@.34', random, -13)
      .play(choirAh, 'D5+A5@.3:1?', random, -11)
      .room('hall', 0.28)
      .done(160),
  ),
  /** Jack is out of the box again. */
  'charm-play': effect(1, LEVEL, (random) =>
    new Canvas(1.9)
      .play(ukulele, 'G4@0:.14 A4@.13:.14 E5@.27:.14! D5@.4:.14', random)
      .put(spring(294, 0.5), -3, 0.54)
      .play(handbell, 'A5@.56:.5?', random, -9)
      .play(musicBox, 'D6@.56:.4 E6@.7:.6?', random, -8)
      .room('near', 0.25)
      .done(120),
  ),
};

/** Plays a sound from its end to its beginning. */
export function backwards(sound: Mono): Mono {
  const out = sound.slice().reverse();
  const n = Math.min(400, out.length);
  for (let i = 0; i < n; i++) out[i]! *= i / n;
  return out;
}
