/** Outside: footsteps, wells, bells and what rustles in the hedge. Good enough to be followed without looking. */

import type { Mono } from '../dsp/basics.ts';
import { add, loopSeconds, mix, mono, SAMPLE_RATE, samples, smooth } from '../dsp/basics.ts';
import { bandpass, highpass, lowpass } from '../dsp/filters.ts';
import { ring } from '../dsp/modes.ts';
import { pinkNoise, whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import { choirAh, choirOo } from '../instruments/groups.ts';
import { harp } from '../instruments/plucked.ts';
import { celesta, glass, handbell, musicBox, vibraphone } from '../instruments/struck.ts';
import { ocarina } from '../instruments/winds.ts';
import type { Effect } from './kit.ts';
import { Canvas, effect, loopEffect, wrapLoop } from './kit.ts';
import { crackle, droplet, grit, rustle, splash, swell, thump, whoosh } from './nature.ts';

/** Heel, then toe: `texture` draws what lies under the shoe. Real steps are short: most of it is over after 20 ms. */
function footstep(
  random: Random,
  sole: number,
  bump: number,
  texture: (seconds: number, random: Random) => Mono,
  textureLevel: number,
): Mono {
  const roll = random.between(0.07, 0.1);
  return new Canvas(0.6)
    .put(thump(sole * random.between(0.92, 1.08), 0.085, random, 0.7), bump)
    .put(thump(sole * random.between(1.15, 1.35), 0.06, random, 0.7), bump - 7, roll)
    .put(texture(0.075, random.fork('heel')), textureLevel)
    .put(texture(0.13, random.fork('toe')), textureLevel - 4, roll * 0.9)
    .room('near', 0.12)
    .done(90);
}

const gravel = (seconds: number, random: Random): Mono =>
  highpass(
    lowpass(
      grit(seconds, (t) => 420 * swell(t, seconds, 0.1), 0.0022, random),
      5200,
      0.6,
    ),
    700,
    0.6,
  );
/** Snow squeaks a little, because its crystals break all at once. */
const snow = (seconds: number, random: Random): Mono => {
  const grains = lowpass(
    grit(seconds, (t) => 900 * swell(t, seconds, 0.3), 0.0035, random),
    2600,
    0.8,
  );
  const creak = bandpass(whiteNoise(seconds, random), 820, 3.5);
  for (let i = 0; i < grains.length; i++) grains[i]! += creak[i]! * 0.25 * swell(i / SAMPLE_RATE, seconds, 0.4);
  return highpass(grains, 350, 0.7);
};
const board = (seconds: number, random: Random): Mono => {
  const out = mono(seconds);
  const hz = random.between(230, 290);
  ring(
    out,
    [
      { hertz: hz, level: 0.5, ring: 0.07 },
      { hertz: hz * 1.9, level: 0.3, ring: 0.045 },
      { hertz: hz * 4.3, level: 0.16, ring: 0.025 },
    ],
    0.002,
  );
  return out;
};

/** Six metal tubes in the wind. They only know D, E, G and A. */
function chime(random: Random, seconds: number, hits: number): Mono {
  const tubes = [587.33, 659.26, 783.99, 880, 1174.66, 1318.51];
  const out = mono(seconds);
  let at = 0;
  let last = -1;
  for (let h = 0; h < hits; h++) {
    let tube = Math.floor(random.next() * tubes.length);
    if (tube === last) tube = (tube + 2) % tubes.length;
    last = tube;
    const hz = tubes[tube]!;
    const loud = random.between(0.35, 1) * (1 - (0.5 * h) / hits);
    // the ear hears the second mode of a tube as its note, so the lowest one is an extra hum far below
    ring(
      out,
      [
        { hertz: hz, level: 0.2 * loud, ring: 3.2 },
        { hertz: hz * 1.0014, level: 0.11 * loud, ring: 2.9 },
        { hertz: hz * 0.363, level: 0.035 * loud, ring: 2.4 },
        { hertz: hz * 1.96, level: 0.075 * loud, ring: 1.6 },
        { hertz: hz * 3.24, level: 0.045 * loud, ring: 0.8 },
        { hertz: hz * 4.83, level: 0.02 * loud, ring: 0.4 },
      ],
      0.0009,
      at,
    );
    at += random.between(0.09, 0.42);
  }
  return out;
}

const LIGHT_STEPS = ['D5', 'E5', 'G5', 'A5', 'D6'];
const LIGHT_ABOVE = ['A5', 'A5', 'D6', 'E6', 'A6'];

export const walkingSounds = {
  /** A firefly lands in the lantern. Five rising steps. */
  'light-gained': effect(LIGHT_STEPS.length, -22, (random, i) =>
    new Canvas(1.7)
      .play(celesta, `${LIGHT_STEPS[i]}@0:.5`, random)
      .play(glass, `${LIGHT_ABOVE[i]}@.06:.5?`, random, -7)
      .put(whoosh(0.3, 2600, 5200, random, 0.3), -17)
      .room('cosy', 0.22)
      .done(160),
  ),
  'goal-reached': effect(1, -16.5, (random) =>
    new Canvas(4.4)
      .play(harp, 'D3@0:2 A3@.06:2 D4@.12:2 E4@.18:2 A4@.24:2 D5@.3:2', random, -5)
      .play(musicBox, 'G5@.3:.2 A5@.5:.2 E6@.72:.6! D6@1.35:.3 A5@1.62:.3 D6@1.95:1.4!', random)
      .play(choirAh, 'D4+A4+E5@.7:.6 D4+G4+D5@1.35:.5 D4+A4+D5@1.95:1.2', random, -8)
      .play(handbell, 'D5@1.95:1.6', random, -8)
      .room('hall', 0.25)
      .done(80),
  ),
  /** Something in the hedge has seen you, too. */
  'creature-near': effect(3, -20, (random, i) =>
    new Canvas(1.8)
      .put(rustle(0.34, random, 0.3), -5)
      .put(rustle(0.26, random.fork('second'), 0.3), -9, 0.3)
      .play(ocarina, ['E5@.42:.13 A5@.58:.3', 'D5@.42:.13 G5@.58:.3', 'A4@.42:.1 D5@.54:.1 A5@.66:.28'][i]!, random)
      .room('cosy', 0.28)
      .done(140),
  ),
  'well-near': effect(2, -20, (random, i) =>
    new Canvas(3)
      .put(droplet([740, 830][i]!, random, 0.2, 0.7), -2)
      .put(droplet([990, 1108][i]!, random, 0.17, 0.7), -6, 0.34)
      .play(vibraphone, ['A3+E4@.12:1.4', 'D4+A4@.12:1.4'][i]!, random, -3)
      .play(choirOo, ['A3+E4@.1:1.1?', 'D4+A4@.1:1.1?'][i]!, random, -9)
      .room('well', 0.55)
      .done(100),
  ),
  'well-gives': effect(3, -18, (random, i) =>
    new Canvas(2.6)
      .put(splash(0.55, random, 1.1), -5)
      .put(droplet(620, random, 0.16, 0.9), -5, 0.18)
      .put(droplet(830, random, 0.15, 0.9), -5, 0.27)
      .put(droplet(1100, random, 0.14, 0.9), -6, 0.35)
      .play(
        musicBox,
        ['D5@.4:.2 A5@.5:.2 E6@.61:.9!', 'E5@.4:.2 G5@.5:.2 D6@.61:.9!', 'G5@.4:.2 A5@.5:.2 D6@.61:.9!'][i]!,
        random,
      )
      .play(
        harp,
        ['D4@.4:1 A4@.47:1 E5@.54:1', 'G3@.4:1 D4@.47:1 G4@.54:1', 'D4@.4:1 G4@.47:1 A4@.54:1'][i]!,
        random,
        -8,
      )
      .room('well', 0.28)
      .done(100),
  ),
  'wind-chime': effect(3, -23, (random, i) =>
    new Canvas(4.4)
      .put(chime(random, 4, 5 + i * 2))
      .put(whoosh(1.6, 500, 1300, random, 0.4), -17)
      .room('hall', 0.18)
      .done(120),
  ),
  /** The latch, the hinge, and light that comes out of the gap. */
  'lantern-gate': effect(1, -17, (random) =>
    new Canvas(4.6)
      .put(board(0.2, random), -4)
      .put(
        crackle(0.05, () => 700, random, 1500, 4200, 0.006),
        -8,
      )
      .put(whoosh(1.5, 260, 1900, random, 0.62), -7, 0.12)
      .play(harp, 'D3@.3:2 A3@.39:2 D4@.48:2 G4@.57:2 A4@.66:2 D5@.75:2 E5@.84:2 G5@.93:2 A5@1.02:2', random, -3)
      .play(choirAh, 'D4+A4@.5:1.9 E5@.8:1.7', random, -4)
      .play(musicBox, 'G5@1.15:.2 A5@1.33:.2 E6@1.53:.6! D6@2.1:1.2', random)
      .play(handbell, 'D4@1.53:1.6', random, -8)
      .room('hall', 0.28)
      .done(70),
  ),
  /** The way home: a village bell behind the hills. */
  'sunset-bell': effect(1, -18, (random) =>
    new Canvas(8.5)
      .play(handbell, 'A4@0:3! D4@1.5:4!', random)
      .play(handbell, 'A5@.02:1? D5@1.52:1?', random, -14)
      .play(choirOo, 'D4+A4@1.6:2.6?', random, -13)
      .room('sky', 0.5)
      .done(80),
  ),
  'campfire-crackle': loopEffect(-31, (random) => {
    const seconds = loopSeconds(14);
    const bed = new Canvas(seconds + 0.6);
    const dust = random.fork('snaps');
    bed.put(
      crackle(seconds, () => 26, random, 900, 5200, 0.0035),
      0,
    );
    for (let t = 0.3; t < seconds - 0.2; t += dust.between(0.25, 1.5))
      bed.put(
        crackle(0.05, () => 260, dust, 600, 3200, 0.007),
        dust.between(-3, 4),
        t,
      );
    for (let t = 1.2; t < seconds - 0.3; t += dust.between(2.2, 4.5))
      bed.put(thump(dust.between(130, 210), 0.09, dust, 1.2), -5, t);
    const out = wrapLoop(bed.out, seconds);
    add(out, glow(seconds, random), 0, 1);
    return out;
  }),
  'footstep-grass': effect(4, -29, (random) => footstep(random, 175, -4, (s, r) => rustle(s * 1.5, r, 0.25), 0)),
  'footstep-path': effect(4, -28, (random) => footstep(random, 235, 0, gravel, -2)),
  'footstep-wood': effect(4, -27, (random) => footstep(random, 250, -2, board, 0)),
  'footstep-snow': effect(4, -28, (random) => footstep(random, 190, -5, (s, r) => snow(s * 1.6, r), 0)),
  'footstep-puddle': effect(4, -26, (random) =>
    footstep(random, 210, -5, (s, r) => splash(s * 1.7, r, random.between(0.9, 1.3)), 0),
  ),
} satisfies Record<(typeof SOUND_GROUPS)['walking'][number], Effect>;

/** The breath of a fire: low, warm and never the same. Whole turns per loop keep the seam silent. */
function glow(seconds: number, random: Random): Mono {
  const overlap = 1;
  const length = samples(seconds);
  const noise = pinkNoise(seconds + overlap, random);
  lowpass(highpass(noise, 90, 0.7), 620, 0.6);
  const out = new Float32Array(length);
  const turns = [3, 7, 11].map((n) => ({ n, phase: random.next() * Math.PI * 2 }));
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const x = t / overlap;
    const y =
      x < 1 ? noise[i]! * Math.sin((Math.PI / 2) * x) + noise[length + i]! * Math.cos((Math.PI / 2) * x) : noise[i]!;
    let flicker = 0;
    for (const { n, phase } of turns) flicker += Math.sin((2 * Math.PI * n * t) / seconds + phase) / 3;
    out[i] = y * mix(0.05, 0.11, smooth(0.5 + 0.5 * flicker));
  }
  return out;
}
