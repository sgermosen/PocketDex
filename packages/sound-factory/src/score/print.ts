/** Prints a piece as text, in the same language in which it was written (see notes.ts). */
import { hasPitch } from '../instruments/names.ts';
import type { Part, Piece } from '../mix/piece.ts';
import type { Note } from './notes.ts';
import { nameOf } from './notes.ts';

const BARS_PER_LINE = 4;
const tidy = (beats: number): string => String(Number(beats.toFixed(3))).replace(/^0\./, '.');
const loudness = (force: number): string => (force >= 0.75 ? '!' : force <= 0.45 ? '?' : '');

interface Stroke {
  at: number;
  length: number;
  what: string;
}

/** Notes that start together become one stroke. A stroke lasts until the next one at most. */
function strokes(part: Part, total: number): Stroke[] {
  const starts = new Map<number, Note[]>();
  for (const note of part.notes) {
    const at = Number((((note.at % total) + total) % total).toFixed(4));
    starts.set(at, [...(starts.get(at) ?? []), note]);
  }
  const sorted = [...starts].sort(([a], [b]) => a - b);
  return sorted.map(([at, notes], i) => {
    const next = sorted[i + 1]?.[0] ?? total;
    const names = hasPitch(part.play)
      ? [...new Set(notes.map((n) => n.midi))].sort((a, b) => a - b).map(nameOf)
      : ['x'];
    const strongest = Math.max(...notes.map((n) => n.force));
    const length = Math.min(next - at, Math.max(...notes.map((n) => n.length)));
    return { at, length, what: `${names.join('+')}|${loudness(strongest)}` };
  });
}

/** One bar of one part: notes, rests and what is held over from the bar before. */
function bar(list: readonly Stroke[], from: number, to: number): string {
  const tokens: string[] = [];
  let now = from;
  for (const { at, length, what } of list) {
    const end = at + length;
    if (end <= from + 1e-3 || at >= to - 1e-3) continue;
    const start = Math.max(at, from);
    if (start > now + 1e-3) tokens.push(`r:${tidy(start - now)}`);
    const [name, accent] = what.split('|');
    const beats = tidy(Math.min(end, to) - start);
    tokens.push(at < from - 1e-3 ? `_:${beats}` : `${name}:${beats}${accent}`);
    now = Math.min(end, to);
  }
  if (now < to - 1e-3) tokens.push(`r:${tidy(to - now)}`);
  return tokens.join(' ');
}

function chordsIn(piece: Piece, from: number, to: number): string {
  const spans = piece.chords.filter((span) => span.at < to - 1e-3 && span.at + span.length > from + 1e-3);
  if (spans.length === 1) return spans[0]!.chord.symbol;
  return spans.map((s) => `${s.chord.symbol}:${tidy(Math.min(to, s.at + s.length) - Math.max(from, s.at))}`).join(' ');
}

export interface PrintOptions {
  /** Only these parts. */
  parts?: readonly string[];
}

export function textScore(piece: Piece, { parts }: PrintOptions = {}): string {
  const { beatsPerBar, bars } = piece;
  const total = bars * beatsPerBar;
  const all = [
    ...Object.entries(piece.parts),
    ...Object.entries(piece.wonder ?? {}).map(([name, part]) => [`~${name}`, part] as const),
  ].filter(([name]) => !parts || parts.includes(name));
  const voices = all.map(([name, part]) => ({ name, list: strokes(part, total) }));
  const width = Math.max(6, ...voices.map(({ name }) => name.length));
  const lines = [
    `"${piece.title}", ${piece.key}, ${beatsPerBar} beats per bar, ${piece.bpm} beats per minute, ${bars} bars`,
  ];
  for (let first = 0; first < bars; first += BARS_PER_LINE) {
    const count = Math.min(BARS_PER_LINE, bars - first);
    const system = Array.from({ length: count }, (_, i) => (first + i) * beatsPerBar);
    const row = (name: string, cells: readonly string[]): string => `${name.padEnd(width)} | ${cells.join(' | ')} |`;
    lines.push('', `bar ${first + 1}`);
    lines.push(
      row(
        'chords',
        system.map((from) => chordsIn(piece, from, from + beatsPerBar)),
      ),
    );
    for (const { name, list } of voices) {
      const cells = system.map((from) => bar(list, from, from + beatsPerBar));
      if (cells.some((cell) => !/^r:[\d.]+$/.test(cell))) lines.push(row(name, cells));
    }
  }
  return lines.join('\n');
}
