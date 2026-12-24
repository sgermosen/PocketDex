/** Chord symbols, chord charts and voices that move as little as possible from chord to chord. */
import { pitchClass } from './notes.ts';

export interface Chord {
  symbol: string;
  root: number;
  bass: number;
  /** Pitch classes in order of importance: third, seventh, colour, fifth, root. */
  tones: number[];
}

export interface ChordSpan {
  at: number;
  length: number;
  chord: Chord;
}

/**
 * Semitones above the root, in the order in which voices are handed out. Where the root would rub against a major
 * seventh or a flat ninth it is left to the bass, as every good accompanist does.
 */
const QUALITIES: Record<string, number[]> = {
  '': [4, 7, 0],
  m: [3, 7, 0],
  '5': [7, 0],
  '6': [4, 9, 7, 0],
  m6: [3, 9, 7, 0],
  '69': [4, 9, 2, 7, 0],
  '7': [4, 10, 7, 0],
  maj7: [4, 11, 7, 2],
  m7: [3, 10, 7, 0],
  mmaj7: [3, 11, 7, 2],
  '9': [4, 10, 2, 7, 0],
  maj9: [4, 11, 2, 7],
  m9: [3, 10, 2, 7, 0],
  add9: [4, 2, 7, 0],
  madd9: [3, 2, 7, 0],
  '13': [4, 10, 9, 2, 0],
  '7b9': [4, 10, 1, 7],
  '7#5': [4, 10, 8, 0],
  sus4: [5, 7, 0],
  sus2: [2, 7, 0],
  '7sus4': [5, 10, 7, 0],
  '9sus4': [5, 10, 2, 7, 0],
  dim: [3, 6, 0],
  dim7: [3, 6, 9, 0],
  m7b5: [3, 6, 10, 0],
  aug: [4, 8, 0],
  'maj7#11': [4, 11, 6, 2],
  m11: [3, 10, 5, 7, 0],
};

export function chordOf(symbol: string): Chord {
  const match = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(symbol);
  const quality = match && QUALITIES[match[2]!];
  if (!match || !quality) throw new Error(`Unknown chord "${symbol}"`);
  const root = pitchClass(match[1]!);
  return {
    symbol,
    root,
    bass: match[3] ? pitchClass(match[3]) : root,
    tones: quality.map((interval) => (root + interval) % 12),
  };
}

/** 'C | Am7 G | F:1 G:3': bars, chords in a bar share it equally or say how many beats they take. `%` = the last bar again. */
export function chart(text: string, beatsPerBar: number): ChordSpan[] {
  const out: ChordSpan[] = [];
  let lastBar: string[] = [];
  text
    .trim()
    .replace(/\|$/, '')
    .split('|')
    .forEach((bar, index) => {
      let names = bar.trim().split(/\s+/);
      if (names[0] === '%') names = lastBar;
      lastBar = names;
      let at = index * beatsPerBar;
      for (const name of names) {
        const [symbol, beats] = name.split(':') as [string, string | undefined];
        const length = beats ? Number(beats) : beatsPerBar / names.length;
        out.push({ at, length, chord: chordOf(symbol) });
        at += length;
      }
      if (Math.abs(at - (index + 1) * beatsPerBar) > 1e-6)
        throw new Error(`Bar ${index + 1} of the chart is not full: "${bar}"`);
    });
  return out;
}

export function chordAt(spans: readonly ChordSpan[], beat: number): Chord {
  const total = spans[spans.length - 1]!.at + spans[spans.length - 1]!.length;
  const at = ((beat % total) + total) % total;
  return (spans.find((s) => at >= s.at - 1e-6 && at < s.at + s.length - 1e-6) ?? spans[0]!).chord;
}

/**
 * Gives every chord `count` voices between two pitches. The voices keep common notes and move by small steps,
 * as a good pianist or a string quartet would do.
 */
export function voicings(spans: readonly ChordSpan[], count: number, low: number, high: number): number[][] {
  let previous: number[] | null = null;
  return spans.map(({ chord }) => {
    const pool: number[] = [];
    for (let midi = low; midi <= high; midi++) if (chord.tones.includes(((midi % 12) + 12) % 12)) pool.push(midi);
    const must = chord.tones.slice(0, Math.min(count, chord.tones.length >= 4 ? 2 : 1));
    let best: number[] = [];
    let bestCost = Number.POSITIVE_INFINITY;
    const visit = (from: number, chosen: number[]): void => {
      if (chosen.length === count) {
        const cost = costOf(chosen, chord, must, previous, (low + high) / 2);
        if (cost < bestCost) {
          bestCost = cost;
          best = chosen.slice();
        }
        return;
      }
      for (let i = from; i < pool.length; i++) visit(i + 1, [...chosen, pool[i]!]);
    };
    visit(0, []);
    if (!best.length) throw new Error(`No room for ${count} voices of ${chord.symbol} between ${low} and ${high}`);
    previous = best;
    return best;
  });
}

function costOf(voices: number[], chord: Chord, must: number[], previous: number[] | null, centre: number): number {
  let cost = 0;
  const classes = new Set(voices.map((v) => v % 12));
  for (const tone of must) if (!classes.has(tone)) cost += 14;
  cost += (Math.min(voices.length, chord.tones.length) - classes.size) * 5;
  for (let i = 1; i < voices.length; i++) {
    const gap = voices[i]! - voices[i - 1]!;
    if (gap === 1) cost += 9;
    if (voices[i - 1]! < 60 && gap < 3) cost += 6;
    if (voices[i - 1]! < 52 && gap < 5) cost += 8;
    if (gap > 9) cost += (gap - 9) * 1.5;
  }
  for (let i = 0; i < voices.length; i++)
    for (let j = i + 1; j < voices.length; j++) if (voices[j]! - voices[i]! === 13) cost += 9;
  if (previous) for (let i = 0; i < voices.length; i++) cost += Math.abs(voices[i]! - previous[i]!) ** 1.15;
  const middle = voices.reduce((a, b) => a + b, 0) / voices.length;
  return cost + Math.abs(middle - centre) * (previous ? 0.35 : 1);
}
