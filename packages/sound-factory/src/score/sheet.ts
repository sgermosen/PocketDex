/** Small helpers that let a composer think in bars. Bars are counted from 1. */
import type { Note } from './notes.ts';
import { between, hits, line } from './notes.ts';

export interface Sheet {
  /** Beat on which a bar starts. */
  at(bar: number): number;
  /** A melody that starts in this bar. `pickup` beats of it sound before the bar line. */
  melody(text: string, bar?: number, pickup?: number): Note[];
  /** Only the bars `from` to `to`, both included. */
  bars(notes: readonly Note[], from: number, to: number): Note[];
  /** A rhythm (see `hits`) that is repeated over the bars `from` to `to`, both included. */
  beat(text: string, step: number, from: number, to: number, midi?: number): Note[];
}

export function sheet(beatsPerBar: number): Sheet {
  const at = (bar: number): number => (bar - 1) * beatsPerBar;
  return {
    at,
    melody: (text, bar = 1, pickup = 0) => line(text, beatsPerBar, at(bar) - pickup),
    bars: (notes, from, to) => between(notes, at(from), at(to + 1)),
    beat: (text, step, from, to, midi = 60) => {
      const once = hits(text, step, midi);
      const signs = text.replace(/[\s|]/g, '').length;
      const length = signs * step;
      if (Math.abs(length / beatsPerBar - Math.round(length / beatsPerBar)) > 1e-6)
        throw new Error(`The rhythm "${text}" does not fill whole bars`);
      const out: Note[] = [];
      for (let start = at(from); start < at(to + 1) - 1e-6; start += length) {
        for (const n of once) if (start + n.at < at(to + 1) - 1e-6) out.push({ ...n, at: start + n.at });
      }
      return out;
    },
  };
}
