/** What a composer hands to a musician, and what comes back. */
import type { Mono, Stereo } from '../dsp/basics.ts';
import { add, hertz, panGains, SAMPLE_RATE, samples, stereo } from '../dsp/basics.ts';
import type { Random } from '../dsp/random.ts';

/** A note in seconds, ready to be played. */
export interface PlayedNote {
  at: number;
  /** How long the key, string or breath is held. */
  length: number;
  midi: number;
  /** 0 = barely touched, 1 = with joy. */
  force: number;
}

/** Plays a whole part. The result is `seconds` long; notes may ring until its end. */
export type Instrument = (notes: readonly PlayedNote[], seconds: number, random: Random) => Stereo;

export interface NoteSound {
  sound: Mono | Stereo;
  /** -1 to 1. */
  pan?: number;
}

/** An instrument whose notes do not know of each other: piano, bells, guitar. */
export function noteByNote(play: (note: PlayedNote, hz: number, random: Random) => NoteSound): Instrument {
  return (notes, seconds, random) => {
    const out = stereo(seconds);
    notes.forEach((note, i) => {
      const { sound, pan = 0 } = play(note, hertz(note.midi), random.fork(String(i)));
      const at = Math.round(note.at * SAMPLE_RATE);
      const [l, r] = panGains(pan);
      if (sound instanceof Float32Array) {
        add(out.left, sound, at, l);
        add(out.right, sound, at, r);
      } else {
        add(out.left, sound.left, at, l);
        add(out.right, sound.right, at, r);
      }
    });
    return out;
  };
}

/** Lets a sound die quickly after the key is released, like the felt damper of a piano. */
export function release(buffer: Mono, held: number, seconds: number): Mono {
  const from = samples(held);
  const drop = 10 ** (-3 / (seconds * SAMPLE_RATE));
  let g = 1;
  for (let i = from; i < buffer.length; i++) {
    g *= drop;
    buffer[i]! *= g;
  }
  return buffer;
}

/** Brings every note to the same energy before its force is applied, so that no single pitch sticks out. */
export function even(buffer: Mono, target: number, window = 0.25): Mono {
  const n = Math.min(buffer.length, samples(window));
  let sum = 0;
  for (let i = 0; i < n; i++) sum += buffer[i]! ** 2;
  const level = Math.sqrt(sum / Math.max(1, samples(window)));
  if (level > 1e-9) for (let i = 0; i < buffer.length; i++) buffer[i]! *= target / level;
  return buffer;
}

/** Low notes on the left, high notes on the right, as seen by the player. */
export const spread = (midi: number, width: number, centre = 66): number =>
  Math.max(-1, Math.min(1, ((midi - centre) / 30) * width));
