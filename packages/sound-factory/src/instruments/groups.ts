/** Many at once: string section, children's choir, a hum, and glasses that are stroked. */
import type { Mono, Stereo } from '../dsp/basics.ts';
import { cents, gain, hertz, panGains, SAMPLE_RATE, samples, smooth, stereo, TAU } from '../dsp/basics.ts';
import { addFiltered, bandpass, bell, design, highpass, lowpass, soften } from '../dsp/filters.ts';
import { drift, pinkNoise } from '../dsp/noise.ts';
import { Random } from '../dsp/random.ts';
import type { Vowel } from '../dsp/tone.ts';
import { SoftSaw, sing } from '../dsp/tone.ts';
import type { Instrument, PlayedNote } from './instrument.ts';

interface Group {
  people: number;
  /** Cents between the ones who are too low and the ones who are too high. */
  apart: number;
  vibrato: { hertz: number; cents: number; after: number };
  attack: number;
  letGo: number;
  /** Seconds that people start too early or too late. */
  untidy: number;
}

/** Everybody plays every note with their own little faults. Each person sits somewhere between left and right. */
function together(group: Group, notes: readonly PlayedNote[], seconds: number, random: Random): Stereo {
  const out = stereo(seconds);
  notes.forEach((note, n) => {
    const hz = hertz(note.midi);
    for (let p = 0; p < group.people; p++) {
      const who = random.fork(`${n}/${p}`);
      const at = Math.max(0, note.at + who.around(0, group.untidy));
      const length = note.length + group.letGo;
      const place = group.people === 1 ? 0 : (p / (group.people - 1)) * 1.6 - 0.8;
      const [l, r] = panGains(place * (n % 2 ? 1 : -1));
      const saw = new SoftSaw(who.next());
      const off = cents(((p + 0.5) / group.people - 0.5) * group.apart + who.around(0, 1.2));
      const wander = drift(who, length, 1.3);
      const speed = group.vibrato.hertz * who.between(0.9, 1.1);
      const phase = who.next() * TAU;
      const level = ((0.25 + 0.75 * note.force) * 0.13) / Math.sqrt(group.people);
      const first = samples(at);
      const count = Math.min(samples(length), out.left.length - first);
      let now = hz;
      for (let i = 0; i < count; i++) {
        const t = i / SAMPLE_RATE;
        if (i % 64 === 0) {
          const sway = Math.sin(TAU * speed * t + phase) * smooth((t - group.vibrato.after) / 0.3);
          now = hz * off * cents(sway * group.vibrato.cents + wander(t) * 5);
        }
        const y = saw.next(now) * level * rise(t, note.length, group);
        out.left[first + i]! += y * l;
        out.right[first + i]! += y * r;
      }
    }
  });
  return out;
}

const rise = (t: number, held: number, group: Group): number =>
  smooth(t / Math.min(group.attack, held * 0.6)) * (t > held ? smooth(1 - (t - held) / group.letGo) : 1);

/**
 * The wooden box of a violin has dozens of narrow resonances. Vibrato runs across them, so every overtone flickers on
 * its own. Without this, bowed strings sound like a keyboard.
 */
function violinBody(side: Mono, seed: string): Mono {
  const random = new Random(seed);
  const out = side.slice();
  for (let k = 0; k < 18; k++) {
    const hz = 270 * 2 ** (k * 0.215 + random.between(-0.07, 0.07));
    addFiltered(
      out,
      side,
      design.bandpass(hz, random.between(14, 26)),
      gain(random.between(2, 11)) * (random.chance(0.5) ? 1 : -1),
    );
  }
  return out;
}

/** Rosin on gut: noise that follows the loudness of the players. */
function bowNoise(side: Mono, amount: number, seconds: number, random: Random): Mono {
  const noise = bandpass(pinkNoise(seconds, random), 2600, 0.4);
  let level = 0;
  for (let i = 0; i < side.length; i++) {
    level += (Math.abs(side[i]!) - level) * 0.0012;
    side[i]! += noise[i]! * level * amount;
  }
  return side;
}

const both = (sound: Stereo, change: (side: Mono) => unknown): Stereo => {
  change(sound.left);
  change(sound.right);
  return sound;
};

/** A small string orchestra that plays softly and warmly. */
export const strings: Instrument = (notes, seconds, random) => {
  const group = {
    people: 6,
    apart: 18,
    vibrato: { hertz: 5.3, cents: 15, after: 0.12 },
    attack: 0.42,
    letGo: 0.5,
    untidy: 0.03,
  };
  const sound = together(group, notes, seconds, random);
  for (const name of ['left', 'right'] as const) {
    const side = bowNoise(soften(sound[name], 2100), 0.6, seconds, random.fork(name));
    const wood = violinBody(side, `cello and viola ${name}`);
    sound[name] = highpass(lowpass(bell(wood, 3000, -3, 1), 6500, 0.6), 120, 0.7);
  }
  return sound;
};

/** Short bows for melodies and answers. */
export const softViolins: Instrument = (notes, seconds, random) => {
  const group = {
    people: 5,
    apart: 16,
    vibrato: { hertz: 5.8, cents: 22, after: 0.02 },
    attack: 0.08,
    letGo: 0.15,
    untidy: 0.012,
  };
  const sound = together(group, notes, seconds, random);
  for (const name of ['left', 'right'] as const) {
    const side = bowNoise(soften(sound[name], 3600), 0.7, seconds, random.fork(name));
    const wood = violinBody(side, `violin ${name}`);
    sound[name] = highpass(lowpass(wood, 7000, 0.6), 170, 0.7);
  }
  return sound;
};

/** People who sing one vowel. `size` above 1 = smaller throats = children. */
function choir(vowel: Vowel, size: number, group: Group, breath: number): Instrument {
  return (notes, seconds, random) => {
    const voices = together(group, notes, seconds, random);
    // what one hears of the breath is up between the teeth, not down where the notes are
    const air = highpass(pinkNoise(seconds, random.fork('air')), 900, 0.6);
    return both(voices, (side) => {
      // breath follows the loudness of the singers
      let level = 0;
      for (let i = 0; i < side.length; i++) {
        level += (Math.abs(side[i]!) - level) * 0.0006;
        side[i]! += air[i]! * level * breath;
      }
      soften(side, 700);
      side.set(sing(side, vowel, size));
      highpass(side, 150, 0.7);
      for (let i = 0; i < side.length; i++) side[i]! *= 3;
    });
  };
}

const singers: Group = {
  people: 6,
  apart: 20,
  vibrato: { hertz: 5.4, cents: 17, after: 0.2 },
  attack: 0.4,
  letGo: 0.55,
  untidy: 0.045,
};
export const choirOo = choir('oo', 1.18, singers, 0.9);
export const choirAh = choir('ah', 1.15, singers, 0.7);
/** Closed mouths, close to a sleeping child. */
export const humming = choir('mm', 1.05, { ...singers, people: 4, attack: 0.28, letGo: 0.45 }, 0.15);

/** Wet fingers on the rims of glasses: slow, pure and slightly unsteady. */
export const singingGlasses: Instrument = (notes, seconds, random) => {
  const out = stereo(seconds);
  notes.forEach((note, n) => {
    const who = random.fork(String(n));
    const hz = hertz(note.midi) * cents(who.around(0, 2));
    const held = note.length;
    const count = samples(held + 1.1);
    const first = samples(note.at);
    const [l, r] = panGains(who.between(-0.6, 0.6));
    const turning = who.between(1.1, 1.7);
    const phase = who.next() * TAU;
    for (let i = 0; i < count && first + i < out.left.length; i++) {
      const t = i / SAMPLE_RATE;
      const level =
        smooth(t / Math.min(0.7, held * 0.6)) *
        (t > held ? Math.exp(-(t - held) / 0.3) : 1) *
        smooth((held + 1.1 - t) / 0.2);
      const finger = 1 + 0.13 * Math.sin(TAU * turning * t + phase);
      const w = TAU * hz * t;
      const y =
        (Math.sin(w) + 0.35 * Math.sin(w * 1.0009 + 1) + 0.03 * Math.sin(2 * w) + 0.02 * Math.sin(2.32 * w)) *
        level *
        finger *
        (0.25 + 0.75 * note.force) *
        0.09;
      out.left[first + i]! += y * l;
      out.right[first + i]! += y * r;
    }
  });
  return out;
};
