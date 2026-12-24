/**
 * Music theory as a spell checker: finds notes that rub against the chord or against each other. It knows the usual
 * passing notes and only complains about what stays long enough to be heard as a mistake.
 */
import type { ChordSpan } from './chords.ts';
import { chordAt } from './chords.ts';
import type { Note } from './notes.ts';
import { nameOf } from './notes.ts';

export interface HarmonyReport {
  /** Share of the melody's time that is spent on notes of the chord. */
  chordNotes: number;
  /** Readable complaints. */
  clashes: string[];
}

export interface CheckedPart {
  name: string;
  notes: readonly Note[];
  /** Drums and noises have no pitch worth checking. */
  pitched: boolean;
}

const LONG_ENOUGH = 0.45;
const interval = (a: number, b: number): number => (((a - b) % 12) + 12) % 12;
const place = (beat: number, beatsPerBar: number): string =>
  `bar ${Math.floor(beat / beatsPerBar) + 1} beat ${((beat % beatsPerBar) + 1).toFixed(2)}`;

/** @param secondsPerBeat decides what counts as long */
export function checkHarmony(
  chords: readonly ChordSpan[],
  parts: readonly CheckedPart[],
  beatsPerBar: number,
  secondsPerBeat: number,
): HarmonyReport {
  const clashes: string[] = [];
  let inside = 0;
  let total = 0;
  const pitched = parts.filter((p) => p.pitched);

  // every note against the chord under it
  for (const part of pitched) {
    for (const note of part.notes) {
      for (const span of spansUnder(chords, note)) {
        const seconds = span.overlap * secondsPerBeat;
        total += span.overlap;
        const pc = ((note.midi % 12) + 12) % 12;
        const { tones } = span.chord;
        if (tones.includes(pc) || span.chord.bass === pc || span.chord.root === pc) {
          inside += span.overlap;
          continue;
        }
        // a semitone above a chord note is the one interval that always sounds wrong when it is held
        const rub = tones.find((t) => interval(pc, t) === 1);
        if (rub !== undefined && seconds >= LONG_ENOUGH) {
          clashes.push(
            `${part.name}: ${nameOf(note.midi)} is held over ${span.chord.symbol} in ${place(span.at, beatsPerBar)}`,
          );
        }
      }
    }
  }

  // every note against every other one that sounds at the same time
  const all = pitched.flatMap((p) => p.notes.map((n) => ({ ...n, part: p.name }))).sort((a, b) => a.at - b.at);
  for (let i = 0; i < all.length; i++) {
    const a = all[i]!;
    for (let j = i + 1; j < all.length && all[j]!.at < a.at + a.length - 1e-6; j++) {
      const b = all[j]!;
      const gap = Math.abs(a.midi - b.midi);
      if (gap !== 1 && gap !== 13) continue;
      const overlap = (Math.min(a.at + a.length, b.at + b.length) - b.at) * secondsPerBeat;
      if (overlap < LONG_ENOUGH) continue;
      clashes.push(`${a.part} ${nameOf(a.midi)} against ${b.part} ${nameOf(b.midi)} in ${place(b.at, beatsPerBar)}`);
    }
  }
  return { chordNotes: total ? inside / total : 1, clashes: [...new Set(clashes)] };
}

function spansUnder(
  chords: readonly ChordSpan[],
  note: Note,
): Array<{ at: number; overlap: number; chord: ChordSpan['chord'] }> {
  const total = chords[chords.length - 1]!.at + chords[chords.length - 1]!.length;
  const from = ((note.at % total) + total) % total;
  const to = from + note.length;
  const out: ReturnType<typeof spansUnder> = [];
  for (const shift of [0, total]) {
    for (const span of chords) {
      const at = Math.max(from, span.at + shift);
      const end = Math.min(to, span.at + shift + span.length);
      if (end - at > 1e-6) out.push({ at: at % total, overlap: end - at, chord: chordAt(chords, at) });
    }
  }
  return out;
}
