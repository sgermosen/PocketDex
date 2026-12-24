/** Instruments that breathe. They play whole phrases: notes that touch are slurred, a gap is a new breath. */
import type { Mono } from '../dsp/basics.ts';
import { cents, clamp, hertz, mix, panGains, SAMPLE_RATE, smooth, stereo, TAU } from '../dsp/basics.ts';
import { bandpass, highpass, lowpass } from '../dsp/filters.ts';
import { drift, whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import { CONTROL, overtones } from '../dsp/tone.ts';
import type { Instrument, PlayedNote } from './instrument.ts';

interface Wind {
  /** Levels of the overtones when played with full breath. */
  tones: readonly number[];
  /** How much darker soft notes are. */
  dull: number;
  /** Noise of the air: level, and the band as multiples of the pitch. */
  air: number;
  airBand: readonly [low: number, high: number];
  /** The small "t" at the start of a tongued note. */
  tongue: number;
  attack: number;
  letGo: number;
  vibrato: { hertz: number; cents: number; swell: number; after: number };
  /** Cents below the note where a phrase starts. */
  scoop: number;
  /** Seconds to slide between slurred notes. */
  slide: number;
  top: number;
  /** Two reeds per note: cents apart. */
  reeds?: number;
}

interface Phrase {
  notes: PlayedNote[];
  from: number;
  to: number;
}

function phrases(notes: readonly PlayedNote[]): Phrase[] {
  const out: Phrase[] = [];
  for (const note of [...notes].sort((a, b) => a.at - b.at)) {
    const last = out[out.length - 1];
    if (last && note.at - last.to < 0.035) {
      last.notes.push(note);
      last.to = Math.max(last.to, note.at + note.length);
    } else out.push({ notes: [note], from: note.at, to: note.at + note.length });
  }
  return out;
}

function playPhrase(shape: Wind, phrase: Phrase, random: Random): Mono {
  const seconds = phrase.to - phrase.from + shape.letGo * 2.5;
  const steps = Math.ceil((seconds * SAMPLE_RATE) / CONTROL) + 1;
  const pitch = new Float32Array(steps);
  const force = new Float32Array(steps);
  const wander = drift(random.fork('pitch'), seconds, 2.6);
  const lungs = drift(random.fork('breath'), seconds, 3.4);
  const phase = random.next() * TAU;
  const { notes } = phrase;
  let index = 0;
  for (let c = 0; c < steps; c++) {
    const t = phrase.from + (c * CONTROL) / SAMPLE_RATE;
    while (index + 1 < notes.length && t >= notes[index + 1]!.at) index++;
    const note = notes[index]!;
    const before = notes[index - 1];
    const into = t - note.at;
    const slid = before ? smooth(into / shape.slide) : 1;
    const midi = before ? mix(before.midi, note.midi, slid) : note.midi;
    const rise = before ? 0 : shape.scoop * Math.exp(-into / 0.045);
    const sway = smooth((into - shape.vibrato.after) / 0.45) * Math.sin(TAU * shape.vibrato.hertz * t + phase);
    pitch[c] = hertz(midi) * cents(wander(t - phrase.from) * 3.5 - rise + sway * shape.vibrato.cents);

    const level = 0.42 + 0.58 * note.force;
    const from = before ? 0.42 + 0.58 * before.force : level;
    const dip = before ? 1 - 0.22 * Math.exp(-(((into - 0.012) / 0.022) ** 2)) : 1;
    const shape01 = clamp(into / Math.max(0.05, note.length), 0, 1);
    // long notes grow a little and come to rest
    const swell =
      note.length > 0.5 ? 1 + 0.1 * Math.sin(Math.PI * Math.min(1, shape01 * 1.15)) - 0.12 * shape01 ** 3 : 1;
    const start = smooth((t - phrase.from) / shape.attack);
    const end = smooth(1 - (t - phrase.to) / shape.letGo);
    force[c] =
      mix(from, level, smooth(into / 0.05)) *
      dip *
      swell *
      start *
      end *
      (1 + 0.035 * lungs(t - phrase.from) + shape.vibrato.swell * sway);
  }
  const tone = overtones(pitch, force, shape.tones, shape.dull);
  if (shape.reeds) {
    const other = overtones(
      pitch.map((p) => p * cents(shape.reeds!)),
      force,
      shape.tones,
      shape.dull,
    );
    for (let i = 0; i < tone.length; i++) tone[i] = (tone[i]! + other[i]!) * 0.62;
  }
  addAir(tone, shape, force, phrase, random);
  return lowpass(tone, shape.top, 0.6);
}

/** Turbulent air around the tone: always there, strongest when a note starts. */
function addAir(tone: Mono, shape: Wind, force: Float32Array, phrase: Phrase, random: Random): void {
  const middle = hertz(phrase.notes.reduce((sum, n) => sum + n.midi, 0) / phrase.notes.length);
  const noise = whiteNoise(tone.length / SAMPLE_RATE, random.fork('air')).slice(0, tone.length);
  const wide = highpass(
    lowpass(noise.slice(), clamp(middle * shape.airBand[1], 1500, 9000), 0.6),
    middle * shape.airBand[0],
    0.6,
  );
  const near = bandpass(noise, middle, 2.2);
  const starts = phrase.notes.map((n, i) => ({ at: (n.at - phrase.from) * SAMPLE_RATE, size: i === 0 ? 1 : 0.35 }));
  let next = 0;
  let puff = 0;
  const fall = Math.exp(-1 / (0.02 * SAMPLE_RATE));
  for (let i = 0; i < tone.length; i++) {
    while (next < starts.length && i >= starts[next]!.at) puff += starts[next++]!.size;
    puff *= fall;
    const p = force[Math.floor(i / CONTROL)] ?? 0;
    tone[i]! +=
      (wide[i]! * 0.55 + near[i]! * 1.3) * (shape.air * p ** 1.4 + shape.tongue * puff * Math.min(1, p * 1.5));
  }
}

function wind(shape: Wind): Instrument {
  const size = Math.sqrt(shape.tones.reduce((sum, t) => sum + t * t, 0));
  const even = { ...shape, tones: shape.tones.map((t) => t / size) };
  return (notes, seconds, random) => {
    const out = stereo(seconds);
    phrases(notes).forEach((phrase, i) => {
      const sound = playPhrase(even, phrase, random.fork(`phrase ${i}`));
      const at = Math.round(phrase.from * SAMPLE_RATE);
      const [l, r] = panGains(0);
      for (let k = 0; k < sound.length && at + k < out.left.length; k++) {
        out.left[at + k]! += sound[k]! * 0.16 * l;
        out.right[at + k]! += sound[k]! * 0.16 * r;
      }
    });
    return out;
  };
}

export const flute = wind({
  tones: [1, 0.34, 0.3, 0.05, 0.04, 0.015, 0.008],
  dull: 0.75,
  air: 0.055,
  airBand: [1.2, 9],
  tongue: 0.22,
  attack: 0.06,
  letGo: 0.09,
  vibrato: { hertz: 5, cents: 9, swell: 0.12, after: 0.22 },
  scoop: 22,
  slide: 0.035,
  top: 8500,
});

/** A clay egg with holes: almost a pure tone, wrapped in breath. */
export const ocarina = wind({
  tones: [1, 0.035, 0.07, 0.008, 0.006],
  dull: 0.6,
  air: 0.075,
  airBand: [1.5, 7],
  tongue: 0.3,
  attack: 0.045,
  letGo: 0.07,
  vibrato: { hertz: 5.2, cents: 11, swell: 0.07, after: 0.28 },
  scoop: 45,
  slide: 0.045,
  top: 7000,
});

/** Low clarinet: dark wood, only every second overtone. */
export const clarinet = wind({
  tones: [1, 0.03, 0.42, 0.05, 0.3, 0.06, 0.16, 0.06, 0.08, 0.04, 0.04],
  dull: 0.42,
  air: 0.022,
  airBand: [2, 9],
  tongue: 0.08,
  attack: 0.055,
  letGo: 0.07,
  vibrato: { hertz: 4.6, cents: 4, swell: 0.04, after: 0.4 },
  scoop: 14,
  slide: 0.03,
  top: 4200,
});

export const recorder = wind({
  tones: [1, 0.42, 0.2, 0.05, 0.03, 0.015],
  dull: 0.45,
  air: 0.05,
  airBand: [1.5, 9],
  tongue: 0.3,
  attack: 0.03,
  letGo: 0.05,
  vibrato: { hertz: 5, cents: 5, swell: 0.05, after: 0.35 },
  scoop: 18,
  slide: 0.02,
  top: 7500,
});

/** Small squeezebox with two reeds per note. */
export const concertina = wind({
  tones: [1, 0.45, 0.7, 0.5, 0.5, 0.26, 0.4, 0.2, 0.2, 0.13, 0.12, 0.09, 0.07, 0.05],
  dull: 0.2,
  air: 0.03,
  airBand: [2, 10],
  tongue: 0.03,
  attack: 0.05,
  letGo: 0.06,
  vibrato: { hertz: 4.6, cents: 3, swell: 0.13, after: 0.15 },
  scoop: 6,
  slide: 0.012,
  top: 5200,
  reeds: 9,
});

/** The pipes of a fairground organ, heard from the other side of the meadow. */
export const pipes = wind({
  tones: [1, 0.5, 0.22, 0.14, 0.07, 0.05, 0.03],
  dull: 0.3,
  air: 0.04,
  airBand: [2, 8],
  tongue: 0.24,
  attack: 0.022,
  letGo: 0.045,
  vibrato: { hertz: 5.6, cents: 6, swell: 0.08, after: 0.12 },
  scoop: 10,
  slide: 0.01,
  top: 5200,
  reeds: 5,
});

/** Somebody whistles while walking. */
export const whistling = wind({
  tones: [1, 0.02, 0.012],
  dull: 0.5,
  air: 0.09,
  airBand: [0.7, 4],
  tongue: 0.1,
  attack: 0.05,
  letGo: 0.08,
  vibrato: { hertz: 5.4, cents: 16, swell: 0.05, after: 0.25 },
  scoop: 60,
  slide: 0.06,
  top: 6000,
});
