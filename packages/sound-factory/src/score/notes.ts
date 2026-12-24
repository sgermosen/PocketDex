/**
 * How music is written down in this package. One token per note: pitch and octave, a colon, the length in beats.
 *
 *   line('G4:.5 A4 | E5:2 D5:1 | r:1 C5:2', 3)
 *
 * A missing length repeats the last one, `r` is a rest, `_` holds the note before it a little longer, `!` after a note
 * makes it stronger and `?` softer. `|` checks that the bar is full: a wrong rhythm stops the build.
 */

/** A note in beats, counted from the first beat of the piece. */
export interface Note {
  at: number;
  length: number;
  midi: number;
  /** 0 = barely touched, 1 = with joy. */
  force: number;
}

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

export function pitchClass(name: string): number {
  const match = /^([A-G])([#b]?)$/.exec(name);
  if (!match) throw new Error(`"${name}" is not a note name`);
  return (STEPS[match[1]!]! + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0) + 12) % 12;
}

/** 'A4' to 69. */
export function midiOf(name: string): number {
  const match = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!match) throw new Error(`"${name}" is not a pitch, write for example F#4`);
  return STEPS[match[1]!]! + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0) + (Number(match[3]) + 1) * 12;
}

export const nameOf = (midi: number): string => `${NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;

const SOFT = 0.4;
const NORMAL = 0.6;
const STRONG = 0.82;

/** Reads a melody. `start` is the beat of the first token; negative for a pick-up. */
export function line(text: string, beatsPerBar: number, start = 0): Note[] {
  const out: Note[] = [];
  let at = start;
  let length = 1;
  for (const token of text.trim().split(/\s+/)) {
    if (token === '|') {
      const off = Math.abs(at / beatsPerBar - Math.round(at / beatsPerBar)) * beatsPerBar;
      if (off > 1e-6)
        throw new Error(`Bar ${Math.floor(at / beatsPerBar) + 1} of "${text.slice(0, 40)}..." is not full: beat ${at}`);
      continue;
    }
    const match = /^([A-G][#b]?-?\d|r|_)(?::([\d.]+))?([!?])?$/.exec(token);
    if (!match) throw new Error(`Cannot read "${token}"`);
    const [, what, beats, accent] = match;
    if (beats) length = Number(beats);
    if (what === '_') out[out.length - 1]!.length += length;
    else if (what !== 'r')
      out.push({ at, length, midi: midiOf(what!), force: accent === '!' ? STRONG : accent === '?' ? SOFT : NORMAL });
    at += length;
  }
  return out;
}

/** A rhythm without pitches: x = strong, o = normal, - = soft, . = nothing. Every sign is one step of `step` beats. */
export function hits(text: string, step: number, midi = 60, start = 0): Note[] {
  const out: Note[] = [];
  [...text.replace(/[\s|]/g, '')].forEach((sign, i) => {
    if (sign === '.') return;
    const force = sign === 'x' ? STRONG : sign === 'o' ? NORMAL : SOFT * 0.8;
    out.push({ at: start + i * step, length: step, midi, force });
  });
  return out;
}

/** Moves notes in time (beats) and pitch (semitones). */
export const shift = (notes: readonly Note[], beats: number, semitones = 0): Note[] =>
  notes.map((n) => ({ ...n, at: n.at + beats, midi: n.midi + semitones }));

/** The same bars again and again. */
export const again = (notes: readonly Note[], times: number, every: number): Note[] =>
  Array.from({ length: times }, (_, i) => shift(notes, i * every)).flat();

/** Only the notes that start in this stretch. */
export const between = (notes: readonly Note[], from: number, to: number): Note[] =>
  notes.filter((n) => n.at >= from - 1e-6 && n.at < to - 1e-6);

export const softer = (notes: readonly Note[], factor: number): Note[] =>
  notes.map((n) => ({ ...n, force: Math.min(1, n.force * factor) }));

/** Shorter or longer notes with the same starts: 0.5 = staccato, 1 = as written. */
export const touch = (notes: readonly Note[], share: number): Note[] =>
  notes.map((n) => ({ ...n, length: n.length * share }));

/** Loudness over time: straight lines through [beat, factor] points. */
export function dynamics(
  notes: readonly Note[],
  points: ReadonlyArray<readonly [beat: number, factor: number]>,
): Note[] {
  const at = (beat: number): number => {
    let before = points[0]!;
    if (beat <= before[0]) return before[1];
    for (const p of points) {
      if (beat <= p[0]) return before[1] + ((p[1] - before[1]) * (beat - before[0])) / Math.max(1e-9, p[0] - before[0]);
      before = p;
    }
    return before[1];
  };
  return notes.map((n) => ({ ...n, force: Math.min(1, n.force * at(n.at)) }));
}
