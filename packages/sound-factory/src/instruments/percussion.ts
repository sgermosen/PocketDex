/** Quiet drums and kitchen noises. The pitch of a note is ignored unless the comment says otherwise. */
import type { Mono } from '../dsp/basics.ts';
import { add, gain, hertz, mix, mono, panGains, SAMPLE_RATE, smooth, stereo, TAU } from '../dsp/basics.ts';
import { bandpass, highpass, lowpass } from '../dsp/filters.ts';
import { ring } from '../dsp/modes.ts';
import { pinkNoise, whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import type { Instrument } from './instrument.ts';
import { noteByNote } from './instrument.ts';
import { knock, loud } from './struck.ts';

type Hit = (force: number, random: Random, midi: number, length: number) => { sound: Mono; pan?: number };

const drum = (hit: Hit): Instrument =>
  noteByNote((note, _hz, random) => {
    const { sound, pan = 0 } = hit(note.force, random, note.midi, note.length);
    const level = loud(note.force);
    for (let i = 0; i < sound.length; i++) sound[i]! *= level;
    return { sound, pan };
  });

/** Noise with a quick rise and a slow fall. */
function burst(seconds: number, attack: number, fall: number, random: Random): Mono {
  const out = whiteNoise(seconds, random);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i]! *= smooth(t / attack) * Math.exp(-t / fall) * smooth((seconds - t) / 0.01);
  }
  return out;
}

/** A foot tapping a wooden floor through a sock. */
export const softKick = drum((force, random) => {
  const out = mono(0.42);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * (52 + 75 * Math.exp(-t / 0.028))) / SAMPLE_RATE;
    const y = Math.sin(phase) * Math.exp(-t / 0.095);
    // a little saturation makes it audible on small loudspeakers
    out[i] = (y + 0.25 * y * Math.abs(y) + 0.18 * Math.sin(2 * phase) * Math.exp(-t / 0.045)) * 0.3;
  }
  knock(out, 170, 0.9, 0.05, 12, random);
  knock(out, mix(700, 1300, force), 0.8, 0.006, 4, random);
  return { sound: out };
});

/** Brush tapped on a snare drum. */
export const brushTap = drum((force, random) => {
  const out = burst(0.26, 0.002, mix(0.032, 0.055, force), random);
  bandpass(out, 3300, 0.45);
  const body = mono(0.26);
  ring(
    body,
    [
      { hertz: 188, level: 0.5, ring: 0.16 },
      { hertz: 331, level: 0.24, ring: 0.1 },
    ],
    0.002,
  );
  for (let i = 0; i < out.length; i++) out[i] = out[i]! * 0.34 + body[i]! * 0.12;
  return { sound: out, pan: 0.12 };
});

/** Brush drawn in a circle; its length is the length of the note. */
export const brushSweep = drum((force, random, _midi, length) => {
  const out = pinkNoise(length + 0.06, random);
  highpass(lowpass(out, mix(4200, 6500, force), 0.5), 1300, 0.6);
  for (let i = 0; i < out.length; i++) {
    const x = i / out.length;
    out[i]! *= Math.sin(Math.PI * x) ** 1.4 * (0.75 + 0.25 * Math.sin(TAU * x * 2.5)) * 0.42;
  }
  return { sound: out, pan: -0.15 };
});

/** A box of rice. */
export const shaker = drum((force, random) => {
  const out = burst(0.16, mix(0.022, 0.012, force), mix(0.02, 0.032, force), random);
  highpass(lowpass(out, 9500, 0.6), 4200, 0.7);
  return { sound: out, pan: 0.35 };
});

/** One pair of hands: a very short pop of air between the palms and a quiet cloud after it. */
export function clap(random: Random, force = 0.6): Mono {
  const out = mono(0.3);
  const hz = random.between(700, 1700);
  const pop = random.between(0.0008, 0.0011);
  const cloud = burst(0.28, 0.0008, random.between(0.013, 0.025), random);
  const body = lowpass(highpass(cloud.slice(), 420, 0.6), 2300, 0.7);
  const air = highpass(cloud, 3500, 0.7);
  const sign = random.chance(0.5) ? 1 : -1;
  for (let i = 0; i < body.length; i++) {
    const t = i / SAMPLE_RATE;
    const y =
      Math.sin(TAU * hz * t) * Math.exp(-t / pop) + 0.5 * Math.sin(TAU * hz * 2.1 * t) * Math.exp(-t / (pop * 0.6));
    out[i] = (y * sign + body[i]! * 0.36 + air[i]! * mix(0.015, 0.05, force)) * 0.4;
  }
  return lowpass(highpass(out, 250, 0.6), 9500, 0.6);
}

/** Three people clap, nearly together. */
export const claps: Instrument = (notes, seconds, random) => {
  const out = stereo(seconds);
  notes.forEach((note, n) => {
    for (let person = 0; person < 3; person++) {
      const who = random.fork(`${n}/${person}`);
      const sound = clap(who, note.force);
      const at = Math.round((note.at + who.next() * 0.02) * SAMPLE_RATE);
      const [l, r] = panGains((person - 1) * 0.55);
      const level = loud(note.force) * who.between(0.6, 1);
      add(out.left, sound, at, level * l);
      add(out.right, sound, at, level * r);
    }
  });
  return out;
};

export const fingerSnap = drum((_force, random) => {
  const out = burst(0.2, 0.0006, 0.014, random);
  bandpass(out, random.between(1900, 2300), 2.4);
  const tail = bandpass(burst(0.2, 0.004, 0.035, random), 1500, 1);
  for (let i = 0; i < out.length; i++) out[i] = out[i]! * 0.7 + tail[i]! * 0.12;
  return { sound: out, pan: 0.25 };
});

/** Wooden block; the note chooses its pitch. */
export const woodBlock = drum((force, random, midi) => {
  const out = mono(0.22);
  const hz = hertz(midi);
  ring(
    out,
    [
      { hertz: hz, level: 0.3, ring: 0.085 },
      { hertz: hz * 1.47, level: 0.1, ring: 0.06 },
      { hertz: hz * 2.72, level: 0.11 * mix(0.5, 1.2, force), ring: 0.035 },
      { hertz: hz * 4.4, level: 0.04 * mix(0.4, 1.3, force), ring: 0.02 },
    ],
    0.0006,
  );
  knock(out, 2400, 1.2, 0.006, 2, random);
  return { sound: out, pan: 0.2 };
});

export const triangle = drum((force, random) => {
  const out = mono(1.9);
  const base = 1180 * random.between(0.997, 1.003);
  const partials: Array<readonly [number, number, number]> = [
    [1, -16, 1.1],
    [2.43, -8, 1.8],
    [3.52, -10, 1.5],
    [4.96, -9, 1.2],
    [6.61, -13, 0.9],
    [8.2, -18, 0.6],
  ];
  ring(
    out,
    partials.map(([r, db, s]) => ({
      hertz: base * r,
      level: gain(db) * 0.2 * (r > 4 ? mix(0.4, 1, force) : 1),
      ring: s,
    })),
    0.0005,
  );
  lowpass(out, 9500, 0.6);
  return { sound: out, pan: 0.45 };
});

/** A leather strap with little round bells: every shake makes the pellets dance for a moment. */
export const sleighBells = drum((force, random) => {
  const out = mono(0.75);
  const hits = Math.round(mix(40, 75, force));
  for (let h = 0; h < hits; h++) {
    const at = random.next() ** 2 * 0.2;
    const hz = 3000 * 3 ** random.next();
    const level = random.between(0.008, 0.03) * (1 - at * 2.5);
    ring(
      out,
      [
        { hertz: hz, level, ring: random.between(0.12, 0.45) },
        { hertz: hz * random.between(1.18, 1.3), level: level * 0.7, ring: random.between(0.1, 0.3) },
      ],
      0.0003,
      at,
    );
  }
  lowpass(out, 11_000, 0.6);
  return { sound: out, pan: 0.3 };
});

export const tambourine = drum((force, random) => {
  const out = burst(0.24, 0.0015, 0.03, random);
  highpass(out, 5200, 0.7);
  for (let i = 0; i < out.length; i++) out[i]! *= 0.16;
  for (let h = 0; h < 12; h++)
    ring(
      out,
      [{ hertz: random.between(4200, 9000), level: random.between(0.01, 0.03), ring: random.between(0.08, 0.22) }],
      0.0008,
      Math.abs(random.around(0, 0.01)),
    );
  lowpass(out, mix(7500, 10_500, force), 0.6);
  return { sound: out, pan: 0.3 };
});

/** Frame drum played with the hand; the note chooses the tuning. */
export const handDrum = drum((force, random, midi) => {
  const hz = hertz(midi);
  const out = mono(0.7);
  const skin: Array<readonly [number, number, number]> = [
    [1, 0, 0.42],
    [1.59, -7, 0.24],
    [2.14, -11, 0.18],
    [2.3, -13, 0.15],
    [2.65, -16, 0.12],
    [2.92, -18, 0.1],
  ];
  ring(
    out,
    skin.map(([r, db, s]) => ({ hertz: hz * r, level: gain(db) * 0.32, ring: s })),
    mix(0.004, 0.0018, force),
  );
  knock(out, 420, 0.7, 0.028 * mix(0.6, 1.2, force), 9, random);
  knock(out, 1700, 0.8, 0.01 * mix(0.3, 1.3, force), 4, random);
  return { sound: out, pan: -0.2 };
});

/** Two spoons, back to back, on a knee. */
export const spoons = drum((force, random) => {
  const out = mono(0.2);
  for (const [at, level] of [
    [0, 1],
    [random.between(0.018, 0.026), 0.5],
  ] as const) {
    const hz = random.between(2300, 2700);
    ring(
      out,
      [
        { hertz: hz, level: 0.11 * level, ring: 0.05 },
        { hertz: hz * 1.62, level: 0.08 * level, ring: 0.04 },
        { hertz: hz * 2.51, level: 0.045 * level * mix(0.4, 1, force), ring: 0.03 },
      ],
      0.0004,
      at,
    );
  }
  knock(out, 900, 1, 0.012, 4, random);
  return { sound: out, pan: 0.3 };
});

/**
 * The surface of an old record: a breath of noise and a little dust. Play one note as long as the loop; it fades in
 * where it fades out, so the seam cannot be heard.
 */
export const vinyl: Instrument = (notes, seconds, random) => {
  const out = stereo(seconds);
  const seam = 0.8;
  for (const note of notes) {
    const from = Math.round(note.at * SAMPLE_RATE);
    const length = note.length + seam;
    for (const side of ['left', 'right'] as const) {
      const bed = lowpass(highpass(pinkNoise(length, random.fork(side)), 500, 0.6), 5200, 0.5);
      for (let i = 0; i < bed.length && from + i < out[side].length; i++) {
        const t = i / SAMPLE_RATE;
        const x = Math.min(1, t / seam, (length - t) / seam);
        out[side][from + i]! += bed[i]! * Math.sin((Math.PI / 2) * Math.max(0, x)) * 0.05;
      }
    }
    const dust = random.fork('dust');
    for (let t = dust.next() * 0.3; t < note.length - 0.05; t += -Math.log(1 - dust.next()) / 5.5) {
      const speck = mono(0.012);
      const loudness = 0.015 + 0.09 * dust.next() ** 4;
      ring(speck, [{ hertz: dust.between(1200, 4200), level: loudness, ring: dust.between(0.002, 0.006) }], 0.0001);
      const [l, r] = panGains(dust.between(-0.8, 0.8));
      add(out.left, speck, from + Math.round(t * SAMPLE_RATE), l);
      add(out.right, speck, from + Math.round(t * SAMPLE_RATE), r);
    }
  }
  return out;
};

/** The big clock of the library tower, two rooms away. High note = tick, low note = tock. */
export const clockwork = drum((_force, random, midi) => {
  const out = mono(0.2);
  const hz = hertz(midi);
  ring(
    out,
    [
      { hertz: hz, level: 0.16, ring: 0.05 },
      { hertz: hz * 2.1, level: 0.08, ring: 0.035 },
      { hertz: hz * 3.7, level: 0.04, ring: 0.02 },
    ],
    0.0005,
  );
  knock(out, 3000, 1.4, 0.006, 1.5, random);
  knock(out, 420, 1.5, 0.012, 8, random);
  return { sound: out, pan: midi > 72 ? 0.18 : -0.18 };
});
