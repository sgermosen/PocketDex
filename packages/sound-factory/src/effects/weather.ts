/** Weather to walk in. Loops of twenty seconds and more, quiet enough to forget about them. */

import type { Mono } from '../dsp/basics.ts';
import { add, loopSeconds, mix, mono, SAMPLE_RATE, samples, smooth, TAU } from '../dsp/basics.ts';
import { highpass, lowpass, sweep } from '../dsp/filters.ts';
import { drift, pinkNoise, whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import { reverb } from '../dsp/space.ts';
import type { SOUND_GROUPS } from '../ids.ts';
import type { Effect } from './kit.ts';
import { Canvas, closeLoop, loopEffect, ROOMS, wrapLoop } from './kit.ts';
import { droplet } from './nature.ts';

const SEAM = 2;

/**
 * A light wind: leaves that flutter, and a breath around the corner of the house and through the fence. A noise that grows for seconds and goes
 * again is a car that passes by, and whoever walks outside has to hear the real ones: so each of the three breathes for itself, and nothing
 * rumbles. The two breaths are wide bands, because narrow ones howl like a ghost.
 */
function wind(random: Random): Mono {
  const seconds = loopSeconds(24);
  const total = seconds + SEAM;
  const breath = (name: string, perSecond: number): ((t: number) => number) => {
    const line = drift(random.fork(name), seconds, perSecond, true);
    return (t) => line(t % seconds);
  };
  const noise = (name: string): Mono => pinkNoise(total, random.fork(name));
  const [gust, flutter] = [breath('gust', 0.5), breath('flutter', 7)];
  const leaves = highpass(
    sweep(noise('leaves'), 'low', (t) => 3300 * (1 + 0.2 * gust(t)), 0.7),
    900,
    0.6,
  );
  const [low, lowNote] = [breath('low', 0.9), breath('low note', 0.8)];
  const corner = sweep(noise('corner'), 'band', (t) => 520 + 110 * lowNote(t), 3.5);
  const [high, highNote] = [breath('high', 1.2), breath('high note', 1)];
  const fence = sweep(noise('fence'), 'band', (t) => 980 + 230 * highNote(t), 5);
  const out = mono(total);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i] =
      leaves[i]! * 1.1 * (1 + 0.12 * gust(t) + 0.35 * flutter(t)) +
      corner[i]! * 0.6 * (1 + 0.45 * low(t)) +
      fence[i]! * 0.45 * (1 + 0.45 * high(t));
  }
  return closeLoop(highpass(out, 300, 0.7), seconds, SEAM);
}

/** Rain on a window: a soft curtain far away, and drops that hit the glass and the sill close to the ear. */
function rain(random: Random): Mono {
  const seconds = loopSeconds(24);
  const curtain = pinkNoise(seconds + SEAM, random.fork('curtain'));
  highpass(lowpass(curtain, 9000, 0.5), 1300, 0.5);
  const slow = drift(random.fork('slow'), seconds, 0.3, true);
  for (let i = 0; i < curtain.length; i++) curtain[i]! *= 1 + 0.2 * slow((i / SAMPLE_RATE) % seconds);
  const drops = mono(seconds + 0.4);
  const who = random.fork('drops');
  for (let t = 0; t < seconds; t += -Math.log(1 - who.next()) / 60) {
    const near = who.next() ** 4;
    const patter = lowpass(whiteNoise(0.014, who), mix(1500, 7000, who.next()), 1.1);
    const long = who.between(0.0008, 0.0024);
    for (let i = 0; i < patter.length; i++) patter[i]! *= Math.exp(-i / SAMPLE_RATE / long);
    add(drops, patter, samples(t), 0.1 + near);
    if (who.chance(0.12))
      add(
        drops,
        droplet(who.between(600, 1900), who, who.between(0.03, 0.07), who.between(0.1, 0.4)),
        samples(t),
        0.05 + 0.3 * near,
      );
  }
  highpass(drops, 260, 0.7);
  const canvas = new Canvas(seconds);
  return canvas.put(closeLoop(curtain, seconds, SEAM), 0).put(wrapLoop(drops, seconds), 5).out;
}

type Chirp = readonly [from: number, to: number, seconds: number, rest: number];
/** Six birds with their own songs. Hertz from, hertz to, length, pause. */
const BIRDS: ReadonlyArray<{ song: readonly Chirp[]; level: number; far: number }> = [
  {
    song: [
      [3300, 3900, 0.09, 0.05],
      [3900, 3500, 0.11, 0.05],
      [3300, 3900, 0.09, 0.05],
      [3900, 3500, 0.11, 0.05],
      [3300, 3900, 0.09, 0.02],
    ],
    level: 0.9,
    far: 0.3,
  },
  {
    song: [
      [2500, 3100, 0.16, 0.06],
      [3400, 2700, 0.2, 0.07],
      [2900, 3300, 0.07, 0.03],
      [3300, 2500, 0.24, 0],
    ],
    level: 0.8,
    far: 0.5,
  },
  {
    song: [
      [4700, 4400, 0.05, 0.045],
      [4700, 4400, 0.05, 0.045],
      [4700, 4400, 0.05, 0.045],
      [4700, 4400, 0.05, 0.045],
      [4700, 4400, 0.05, 0.045],
      [4700, 5100, 0.12, 0],
    ],
    level: 0.45,
    far: 0.6,
  },
  {
    song: [
      [2100, 2350, 0.28, 0.16],
      [2350, 1900, 0.36, 0],
    ],
    level: 0.7,
    far: 0.8,
  },
  {
    song: [
      [3700, 4500, 0.07, 0.03],
      [4500, 3600, 0.08, 0.03],
      [3600, 4200, 0.06, 0.03],
      [4200, 3100, 0.13, 0.05],
      [3100, 3500, 0.17, 0],
    ],
    level: 0.7,
    far: 0.4,
  },
  {
    song: [
      [5200, 4800, 0.08, 0.1],
      [5200, 4800, 0.08, 0],
    ],
    level: 0.4,
    far: 0.7,
  },
];

function sing(song: readonly Chirp[], random: Random, tune: number): Mono {
  const seconds = song.reduce((sum, [, , length, rest]) => sum + length + rest, 0);
  const out = mono(seconds + 0.02);
  let at = 0;
  let phase = 0;
  for (const [from, to, length, rest] of song) {
    const bend = random.between(0.97, 1.03) * tune;
    const wave = random.between(0.012, 0.03);
    const quick = random.between(24, 34);
    const n = samples(length);
    const start = samples(at);
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const hz = bend * from * (to / from) ** smooth(x) * (1 + wave * Math.sin(TAU * quick * (i / SAMPLE_RATE)));
      phase += (TAU * hz) / SAMPLE_RATE;
      const shape = Math.sin(Math.PI * x) ** 0.7;
      out[start + i]! += (Math.sin(phase) + 0.07 * Math.sin(2 * phase)) * shape * 0.4;
    }
    at += length + rest;
  }
  return out;
}

/** A garden in the morning. Nobody sings at the same time for long. */
function birds(random: Random): Mono {
  const seconds = loopSeconds(28);
  const near = mono(seconds + 4);
  const far = mono(seconds + 4);
  BIRDS.forEach((bird, b) => {
    const who = random.fork(`bird${b}`);
    for (let t = who.between(0.4, 4); t < seconds - 0.2; t += who.between(2.6, 7)) {
      const again = who.chance(0.45) ? 2 : 1;
      for (let k = 0; k < again; k++) {
        const song = sing(bird.song, who, who.between(0.97, 1.03));
        const at = samples(t + k * (song.length / SAMPLE_RATE + who.between(0.18, 0.4)));
        const level = bird.level * who.between(0.55, 1);
        add(near, song, at, level * (1 - bird.far));
        add(far, song, at, level * bird.far);
      }
    }
  });
  const space = reverb({ left: far.slice(), right: far.slice() }, { ...ROOMS.hall, damping: 6500 }, false);
  add(near, far, 0, 0.35);
  add(near, space.left, 0, 0.9);
  const out = wrapLoop(near, seconds);
  const air = highpass(lowpass(pinkNoise(seconds + SEAM, random.fork('air')), 1500, 0.5), 220, 0.6);
  add(out, closeLoop(air, seconds, SEAM), 0, 0.035);
  return out;
}

/** Three crickets on a warm evening, each with its own pulse. Their high notes are kept soft. */
function crickets(random: Random): Mono {
  const seconds = loopSeconds(24);
  const out = new Float32Array(samples(seconds));
  const singers = [
    { hz: 4150, pulses: 4, chirpsPerLoop: 58, level: 0.5 },
    { hz: 4480, pulses: 3, chirpsPerLoop: 46, level: 0.3 },
    { hz: 3820, pulses: 4, chirpsPerLoop: 67, level: 0.18 },
  ];
  singers.forEach(({ hz, pulses, chirpsPerLoop, level }, s) => {
    const who = random.fork(`cricket${s}`);
    const mood = drift(who.fork('mood'), seconds, 0.25, true);
    for (let c = 0; c < chirpsPerLoop; c++) {
      const start = ((c + 0.12 * who.next()) / chirpsPerLoop) * seconds;
      const loud = level * (0.7 + 0.3 * mood(start));
      for (let p = 0; p < pulses; p++) {
        const from = samples(start + p * 0.034);
        const n = samples(0.024);
        for (let i = 0; i < n; i++) {
          const y = Math.sin((TAU * hz * (1 + 0.012 * (i / n)) * i) / SAMPLE_RATE) * Math.sin((Math.PI * i) / n) ** 1.3;
          out[(from + i) % out.length]! += y * loud * 0.3 * (0.7 + 0.3 * (p / pulses));
        }
      }
    }
  });
  const night = lowpass(pinkNoise(seconds + SEAM, random.fork('night')), 700, 0.5);
  highpass(night, 120, 0.6);
  add(out, closeLoop(night, seconds, SEAM), 0, 0.02);
  return out;
}

/** Falling snow has no sound. This is what one hears instead: everything else becoming quiet. */
function snowHush(random: Random): Mono {
  const seconds = loopSeconds(20);
  const total = seconds + SEAM;
  const slow = drift(random.fork('slow'), seconds, 0.2, true);
  const hush = pinkNoise(total, random.fork('hush'));
  sweep(hush, 'low', (t) => 760 + 260 * slow(t % seconds), 0.6);
  highpass(hush, 140, 0.6);
  const flakes = highpass(lowpass(whiteNoise(total, random.fork('flakes')), 7000, 0.6), 3600, 0.6);
  for (let i = 0; i < hush.length; i++)
    hush[i] = hush[i]! * (1 + 0.25 * slow((i / SAMPLE_RATE + 4) % seconds)) + flakes[i]! * 0.012;
  return closeLoop(hush, seconds, SEAM);
}

export const weatherSounds = {
  'weather-wind': loopEffect(-37, wind),
  'weather-rain': loopEffect(-34, rain, 1.1),
  'weather-birds': loopEffect(-33, birds),
  'weather-crickets': loopEffect(-37, crickets),
  'weather-snow': loopEffect(-38, snowHush),
} satisfies Record<(typeof SOUND_GROUPS)['weather'][number], Effect>;
