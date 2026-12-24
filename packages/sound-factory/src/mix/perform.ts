/** From paper to people: beats become seconds, and nobody plays like a machine. */
import type { Random } from '../dsp/random.ts';
import type { PlayedNote } from '../instruments/instrument.ts';
import type { Note } from '../score/notes.ts';

export interface Feel {
  beatsPerBar: number;
  /** Beats of the whole loop. */
  beats: number;
  /** Length of the whole loop in seconds. */
  seconds: number;
  /** Where the second half of a beat falls: 0.5 = straight, 0.62 = relaxed swing. */
  swing: number;
  /** How far the tempo leans forward inside a phrase and back at its end, in beats. */
  rubato: number;
  /** Beats of one phrase. */
  phrase: number;
}

/** When a beat happens, in seconds. The same for every part, so the players stay together. */
export function secondsAt(beat: number, feel: Feel): number {
  const whole = Math.floor(beat + 1e-9);
  const part = beat - whole;
  const s = feel.swing;
  const swung = part <= 0.5 ? part * 2 * s : s + (part - 0.5) * 2 * (1 - s);
  const b = whole + swung;
  const lean = feel.rubato * Math.sin((Math.PI * 2 * b) / feel.phrase - 0.5) + feel.rubato * Math.sin(0.5);
  return ((b - lean) / feel.beats) * feel.seconds;
}

export interface Manner {
  /** Typical timing fault in seconds. */
  loose: number;
  /** Melodies breathe: the middle of a phrase is louder than its ends, the first beat has some weight. */
  sings: boolean;
}

/**
 * @returns notes in seconds. Notes before the first beat (pick-ups) wrap round to the end of the loop.
 */
export function perform(notes: readonly Note[], feel: Feel, manner: Manner, random: Random): PlayedNote[] {
  return notes
    .map((note, i) => {
      const who = random.fork(`${i}`);
      const at = ((note.at % feel.beats) + feel.beats) % feel.beats;
      const inBar = at % feel.beatsPerBar;
      const weight = inBar < 0.01 ? 0.05 : Math.abs(inBar - Math.round(inBar)) > 0.01 ? -0.05 : 0;
      const inPhrase = (((note.at % feel.phrase) + feel.phrase) % feel.phrase) / feel.phrase;
      const arch = manner.sings ? 0.09 * Math.sin(Math.PI * Math.min(1, inPhrase * 1.2)) - 0.04 : 0;
      const start = secondsAt(at, feel) + who.around(0, manner.loose);
      const end = secondsAt(at + note.length, feel);
      const force = Math.min(1, Math.max(0.05, note.force * (1 + weight + arch) + who.around(0, 0.025)));
      return { at: Math.max(0, start), length: Math.max(0.03, end - start), midi: note.midi, force };
    })
    .sort((a, b) => a.at - b.at || a.midi - b.midi);
}
