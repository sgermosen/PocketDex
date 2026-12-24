/** Tools for short sounds: place notes in seconds, layer sounds by loudness, put them into a room. */
import type { Mono } from '../dsp/basics.ts';
import { add, fade, gain, mono, peakOf, SAMPLE_RATE, samples, toMono } from '../dsp/basics.ts';
import { highpass } from '../dsp/filters.ts';
import { loudestMoment } from '../dsp/loudness.ts';
import type { Random } from '../dsp/random.ts';
import type { Room } from '../dsp/space.ts';
import { reverb } from '../dsp/space.ts';
import type { Instrument, PlayedNote } from '../instruments/instrument.ts';
import { midiOf } from '../score/notes.ts';

export interface Effect {
  /** How many different recordings of it exist. */
  variations: number;
  /** Repeats without a seam. */
  loop?: boolean;
  /** How loud it is in the game: loudest 125 ms in LUFS. Music plays at -18. */
  level: number;
  /** Encoder quality, if the usual one is not enough. Rain is as hard for an encoder as a whole orchestra. */
  quality?: number;
  render(random: Random, variation: number): Mono;
}

export const effect = (variations: number, level: number, render: Effect['render']): Effect => ({
  variations,
  level,
  render,
});
/** The length of a loop has to come from `loopSeconds`. */
export const loopEffect = (level: number, render: Effect['render'], quality?: number): Effect => ({
  variations: 1,
  loop: true,
  level,
  ...(quality === undefined ? {} : { quality }),
  render,
});

/**
 * Reads notes with times in seconds: 'G4@0 A4@.12 E5@.25:.9! D5@.8?' = pitch @ start : length, `!` strong, `?` soft.
 * `D4+A4@0` strikes several notes together.
 */
export function readNotes(text: string): PlayedNote[] {
  return text
    .trim()
    .split(/\s+/)
    .flatMap((token) => {
      const match = /^([A-G#b\d+-]+)@([\d.]+)(?::([\d.]+))?([!?])?$/.exec(token);
      if (!match) throw new Error(`Cannot read the note "${token}"`);
      const force = match[4] === '!' ? 0.85 : match[4] === '?' ? 0.38 : 0.6;
      return match[1]!
        .split('+')
        .map((name) => ({ at: Number(match[2]), length: Number(match[3] ?? 0.4), midi: midiOf(name), force }));
    });
}

/** Plays a few notes, dry and in one channel. */
const playNotes = (instrument: Instrument, text: string, seconds: number, random: Random): Mono =>
  toMono(instrument(readNotes(text), seconds, random.fork(text)));

/** Rooms for effects. Small enough to stay close to the player, except for the sky. */
export const ROOMS = {
  near: { tail: 0.35, size: 0.35, damping: 5000, delay: 0.004 },
  cosy: { tail: 0.9, size: 0.6, damping: 4500, delay: 0.01 },
  hall: { tail: 2, size: 1, damping: 5000, delay: 0.02 },
  sky: { tail: 3.4, size: 1.3, damping: 5200, delay: 0.03 },
  well: { tail: 1.7, size: 0.55, damping: 2600, delay: 0.035 },
} as const satisfies Record<string, Room>;

const REFERENCE = -20;

/** A sheet on which sounds are layered. Levels are what the ear compares: 0 = the main sound, -12 = in the background. */
export class Canvas {
  readonly out: Mono;

  constructor(seconds: number) {
    this.out = mono(seconds);
  }

  /** Adds a sound; `level` is the loudness of its loudest moment. */
  put(sound: Mono, level = 0, at = 0): this {
    const loudness = loudestMoment(sound);
    if (loudness < -90) return this;
    const start = samples(at);
    // a sound that stops while others go on must not stop with a step
    const clean = start + sound.length < this.out.length ? fade(sound.slice(), 0, 0.006) : sound;
    add(this.out, clean, start, gain(REFERENCE + level - loudness));
    return this;
  }

  play(instrument: Instrument, notes: string, random: Random, level = 0, at = 0): this {
    return this.put(playNotes(instrument, notes, this.out.length / SAMPLE_RATE - at, random), level, at);
  }

  /** Everything so far stands in this room now. */
  room(kind: keyof typeof ROOMS, amount: number): this {
    const wet = reverb({ left: this.out.slice(), right: this.out.slice() }, ROOMS[kind], false);
    add(this.out, highpass(toMono(wet), 160, 0.7), 0, amount);
    return this;
  }

  /** Nothing below the range of a phone, no silence at the start, a clean end. */
  done(lowest = 70): Mono {
    return trim(highpass(this.out, lowest, 0.7));
  }
}

/** Cuts silence at both ends, so that a tap answers at once. */
export function trim(buffer: Mono): Mono {
  const peak = peakOf(buffer);
  if (peak <= 0) return buffer.slice(0, 1);
  let from = 0;
  while (Math.abs(buffer[from]!) < peak * 0.004) from++;
  let to = buffer.length - 1;
  while (Math.abs(buffer[to]!) < peak * 0.0012) to--;
  const start = Math.max(0, from - samples(0.002));
  const out = buffer.slice(start, Math.min(buffer.length, to + samples(0.01)));
  return fade(out, 0.0015, Math.min(0.08, out.length / SAMPLE_RATE / 4));
}

/** Makes the end of a sound flow into its beginning. The result is `seconds` long; `buffer` has to be `overlap` longer. */
export function closeLoop(buffer: Mono, seconds: number, overlap: number): Mono {
  const length = samples(seconds);
  const n = samples(overlap);
  const out = buffer.slice(0, length);
  for (let i = 0; i < n; i++) {
    const x = (Math.PI / 2) * (i / n);
    out[i] = out[i]! * Math.sin(x) + (buffer[length + i] ?? 0) * Math.cos(x);
  }
  return out;
}

/** What rings beyond the end is added to the beginning: for loops made of single notes. */
export function wrapLoop(buffer: Mono, seconds: number): Mono {
  const length = samples(seconds);
  const out = new Float32Array(length);
  for (let i = 0; i < buffer.length; i++) out[i % length]! += buffer[i]!;
  return out;
}

/** Shapes a sound with a curve over its length in seconds. */
export function shaped(buffer: Mono, curve: (seconds: number) => number): Mono {
  for (let i = 0; i < buffer.length; i++) buffer[i]! *= curve(i / SAMPLE_RATE);
  return buffer;
}
