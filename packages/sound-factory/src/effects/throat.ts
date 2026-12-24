/**
 * Creature voices. A small throat hums, its mouth moves between vowels, and nobody understands a word: that is the
 * point. Every overtone is drawn directly with the loudness the mouth gives it, so the voice stays soft at any pitch.
 */
import type { Mono } from '../dsp/basics.ts';
import { clamp, hertz, lines, mix, mono, SAMPLE_RATE, samples, smooth, TAU } from '../dsp/basics.ts';
import { sweep } from '../dsp/filters.ts';
import { drift, whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';
import { CONTROL } from '../dsp/tone.ts';

/** Resonances of a grown-up mouth in hertz and their widths. A small creature multiplies them. */
const MOUTHS = {
  oo: [330, 800, 2300, 3300, 4300],
  oh: [470, 880, 2450, 3350, 4350],
  ah: [790, 1250, 2600, 3500, 4500],
  eh: [570, 1800, 2600, 3600, 4550],
  ee: [310, 2250, 2950, 3700, 4700],
  mm: [270, 1050, 2150, 3100, 4200],
} satisfies Record<string, number[]>;
const WIDTHS = [75, 95, 150, 220, 300];
/** With the lips closed the sound leaves through the nose: softer and duller. */
const CLOSED = 0.28;
type Vowel = keyof typeof MOUTHS;

/** Resonances in hertz, their widths, and how far the lips are open. */
interface Mouth {
  at: number[];
  width: number[];
  open: number;
}

/** How the lips and the tongue let the vowel go. */
type Start = 'soft' | 'b' | 'm' | 'h' | 'w' | 'y' | 'k';

export interface Syllable {
  /** Vowels from first to last: 'oo-ah' opens the mouth, 'ah-mm' closes it. A letter before a colon is the start: 'b:oo-ee'. */
  say: string;
  seconds: number;
  /** Semitones above the voice's own pitch, evenly spread over the syllable. */
  tune: readonly number[];
  /** 0 to 1. */
  force?: number;
  /** Silence after it, in seconds. */
  rest?: number;
}

export interface Voice {
  /** MIDI note of a relaxed hum. */
  midi: number;
  /** Size of the throat: 1 = grown-up, 1.5 = as big as a teapot. */
  small: number;
  /** 0 = clear, 1 = mostly air. */
  breath?: number;
  /** 0 = smooth, 1 = a proper grumble. */
  growl?: number;
  /** Fast trembling in semitones. */
  shiver?: number;
  /** Slow vibrato in semitones, grows during long notes. */
  sway?: number;
  /** 0 = closed and mellow, 1 = bright. */
  bright?: number;
}

const STARTS: Record<Start, { from: Vowel | null; seconds: number; burst: number; hold: number }> = {
  soft: { from: null, seconds: 0, burst: 0, hold: 0 },
  b: { from: 'oo', seconds: 0.045, burst: 0.25, hold: 0 },
  k: { from: 'eh', seconds: 0.03, burst: 0.55, hold: 0 },
  m: { from: 'mm', seconds: 0.09, burst: 0, hold: 0.45 },
  h: { from: null, seconds: 0.09, burst: 0.5, hold: 0 },
  w: { from: 'oo', seconds: 0.1, burst: 0, hold: 0.3 },
  y: { from: 'ee', seconds: 0.09, burst: 0, hold: 0.3 },
};
const HIGHEST = 10_500;

/** Lets a creature say a few syllables. */
export function speak(voice: Voice, syllables: readonly Syllable[], random: Random): Mono {
  const total = syllables.reduce((sum, s) => sum + s.seconds + (s.rest ?? 0), 0);
  const out = mono(total + 0.12);
  let at = 0;
  syllables.forEach((syllable, i) => {
    const sound = utter(voice, syllable, random.fork(`${i}`));
    const from = samples(at);
    for (let k = 0; k < sound.length && from + k < out.length; k++) out[from + k]! += sound[k]!;
    at += syllable.seconds + (syllable.rest ?? 0);
  });
  return out;
}

function utter(voice: Voice, syllable: Syllable, random: Random): Mono {
  const { breath = 0.15, growl = 0, shiver = 0, sway = 0.15, bright = 0.5 } = voice;
  const { seconds, force = 0.7 } = syllable;
  const [startName, vowelText] = syllable.say.includes(':')
    ? (syllable.say.split(':') as [Start, string])
    : (['soft', syllable.say] as const);
  const start = STARTS[startName];
  const vowels = vowelText.split('-') as Vowel[];
  const mouth = mouthMoves(start.from ? [start.from, ...vowels] : vowels, start.from ? start.seconds : 0, seconds);

  const tune = lines(
    syllable.tune.map((semitones, i, all) => [(seconds * i) / Math.max(1, all.length - 1), semitones] as const),
  );
  const phaseOf = random.next() * TAU;
  const wander = random.between(-0.15, 0.15);
  const tail = Math.min(0.09, seconds * 0.35);
  const rise = startName === 'soft' ? 0.035 : 0.012;
  const loudness = (t: number): number => {
    const open = start.hold ? mix(start.hold, 1, smooth(t / start.seconds)) : startName === 'h' ? smooth(t / 0.055) : 1;
    const arch = 0.82 + 0.18 * Math.sin(Math.PI * clamp(t / seconds, 0, 1));
    return smooth(t / rise) * smooth((seconds + 0.04 - t) / tail) * arch * open;
  };
  const unsteady = drift(random.fork('pitch'), Math.max(0.4, seconds), 14);
  const pitch = (t: number): number =>
    hertz(
      voice.midi +
        tune(t) +
        wander * Math.sin(5 * t + phaseOf) +
        0.32 * unsteady(Math.min(t, seconds)) -
        // every syllable starts a little below its note, as in real speech
        1.1 * Math.exp(-t / 0.03) +
        sway * smooth((t - 0.12) / 0.3) * Math.sin(TAU * 5.6 * t + phaseOf) +
        shiver * Math.sin(TAU * 11.5 * t + phaseOf),
    );

  const length = samples(seconds + 0.06);
  const out = new Float32Array(length);
  const blocks = Math.ceil(length / CONTROL) + 1;
  const most = Math.floor(HIGHEST / hertz(voice.midi - 14)) + 1;
  const now = new Float64Array(most);
  const next = new Float64Array(most);
  const fill = (target: Float64Array, t: number): void => {
    const hz = pitch(t);
    const shape = mouth(t, voice.small);
    const g = loudness(t) * force;
    for (let h = 0; h < most; h++) {
      const f = hz * (h + 1);
      const fits = clamp((HIGHEST - f) / 1500, 0, 1);
      target[h] =
        fits <= 0 || g <= 0
          ? 0
          : g * fits * throughMouth(f, shape) * slope(f, bright * (0.55 + 0.45 * g)) * random.between(0.93, 1.07);
    }
  };
  let phase = random.next() * TAU;
  let rough = 0;
  fill(now, 0);
  for (let b = 0; b < blocks; b++) {
    const t0 = (b * CONTROL) / SAMPLE_RATE;
    fill(next, t0 + CONTROL / SAMPLE_RATE);
    const a = pitch(t0);
    const c = pitch(t0 + CONTROL / SAMPLE_RATE);
    // a growl is the throat flapping at a third of the pitch, never quite evenly
    rough += (random.between(0.6, 1.3) - rough) * 0.2;
    for (let i = 0; i < CONTROL && b * CONTROL + i < length; i++) {
      const x = i / CONTROL;
      phase += (TAU * (a + (c - a) * x)) / SAMPLE_RATE;
      const s = Math.sin(phase);
      const k = 2 * Math.cos(phase);
      let previous = 0;
      let current = s;
      let y = 0;
      for (let h = 0; h < most; h++) {
        y += (now[h]! + (next[h]! - now[h]!) * x) * current;
        const following = k * current - previous;
        previous = current;
        current = following;
      }
      const flap = growl ? 1 - growl * rough * (0.5 + 0.5 * Math.sin(phase / 3)) * 0.9 : 1;
      out[b * CONTROL + i] = y * flap;
    }
    now.set(next);
  }
  addBreath(
    out,
    { mouth, small: voice.small, loudness, force, breath, burst: start.burst, burstSeconds: start.seconds },
    random,
  );
  return out;
}

interface Air {
  mouth: (t: number, small: number) => Mouth;
  small: number;
  loudness: (t: number) => number;
  force: number;
  breath: number;
  burst: number;
  burstSeconds: number;
}

/** The air that comes with the voice, coloured by the same mouth. */
function addBreath(out: Mono, air: Air, random: Random): void {
  const seconds = out.length / SAMPLE_RATE;
  for (const which of [1, 2, 3]) {
    const noise = whiteNoise(seconds, random.fork(`air${which}`));
    sweep(noise, 'band', (t) => clamp(air.mouth(t, air.small).at[which]!, 300, 9000), 3);
    const level = [0, 0.4, 0.4, 0.3][which]! * air.force;
    for (let i = 0; i < out.length; i++) {
      const t = i / SAMPLE_RATE;
      const start = air.burst
        ? air.burst * smooth(t / 0.003) * Math.exp(-t / Math.max(0.012, air.burstSeconds * 0.45))
        : 0;
      out[i]! += noise[i]! * level * (air.breath * 0.6 * air.loudness(t) + start * 0.7);
    }
  }
}

/** Fades from vowel to vowel. The first step takes `first` seconds, the others share the rest. */
function mouthMoves(vowels: readonly Vowel[], first: number, seconds: number): (t: number, small: number) => Mouth {
  const steps = vowels.length - 1;
  const times = vowels.map((_, i) =>
    i === 0 ? 0 : first ? first + ((seconds - first) * (i - 1)) / Math.max(1, steps - 1) : (seconds * i) / steps,
  );
  return (t, small) => {
    let i = 0;
    while (i < steps - 1 && t > times[i + 1]!) i++;
    const [from, to] = [vowels[i]!, vowels[Math.min(steps, i + 1)]!];
    const x = steps < 1 ? 0 : smooth((t - times[i]!) / Math.max(0.01, times[i + 1]! - times[i]!));
    const lips = (v: Vowel): number => (v === 'mm' ? CLOSED : v === 'oo' ? 0.75 : 1);
    return {
      at: WIDTHS.map((_, k) => mix(MOUTHS[from][k]!, MOUTHS[to][k]!, x) * small),
      width: WIDTHS.map((w) => w * small * (from === 'mm' || to === 'mm' ? 1.4 : 1)),
      open: mix(lips(from), lips(to), x),
    };
  };
}

/** How much of a frequency gets through a row of resonances: the classic model of the vocal tract. */
function throughMouth(f: number, shape: Mouth): number {
  let product = 1;
  for (let k = 0; k < shape.at.length; k++) {
    const F = shape.at[k]!;
    const b = shape.width[k]!;
    product *= (F * F) / Math.sqrt((F * F - f * f) ** 2 + (b * f) ** 2);
  }
  return Math.min(product, 9) * shape.open * (f > shape.at[1]! && shape.open < 0.5 ? 0.6 : 1);
}

/** The voice itself loses strength towards the top, more so when it is soft. */
const slope = (f: number, bright: number): number => 1 / (1 + (f / mix(350, 1500, bright)) ** 1.1);
