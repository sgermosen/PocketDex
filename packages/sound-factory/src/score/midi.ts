/** Writes a piece as a standard MIDI file, so that a composer can open it in any music program. */
import { midiSoundOf } from '../instruments/names.ts';
import type { Part, Piece } from '../mix/piece.ts';
import type { Note } from './notes.ts';

const TICKS_PER_QUARTER = 480;
const DRUM_CHANNEL = 9;

/** Six beats per bar are written as 6/8, everything else in quarters. */
const eighths = (piece: Piece): boolean => piece.beatsPerBar === 6;
const ticksPerBeat = (piece: Piece): number => (eighths(piece) ? TICKS_PER_QUARTER / 2 : TICKS_PER_QUARTER);

/** Seven bits per byte, the last one without the top bit. */
function variableLength(value: number): number[] {
  const out = [value & 0x7f];
  for (let rest = value >> 7; rest > 0; rest >>= 7) out.unshift((rest & 0x7f) | 0x80);
  return out;
}

const text = (kind: number, words: string): number[] => {
  const bytes = [...Buffer.from(words, 'utf8')];
  return [0xff, kind, ...variableLength(bytes.length), ...bytes];
};

type Event = { tick: number; order: number; bytes: number[] };

function track(events: Event[]): Buffer {
  const body: number[] = [];
  let now = 0;
  for (const { tick, bytes } of events.sort((a, b) => a.tick - b.tick || a.order - b.order)) {
    body.push(...variableLength(tick - now), ...bytes);
    now = tick;
  }
  body.push(0, 0xff, 0x2f, 0);
  const head = Buffer.from('MTrk\0\0\0\0', 'latin1');
  head.writeUInt32BE(body.length, 4);
  return Buffer.concat([head, Buffer.from(body)]);
}

function heading(piece: Piece): Buffer {
  const tempo = Math.round(60_000_000 / (piece.bpm / (eighths(piece) ? 2 : 1)));
  const events: Event[] = [
    { tick: 0, order: 0, bytes: text(0x03, piece.title) },
    { tick: 0, order: 1, bytes: [0xff, 0x51, 3, (tempo >> 16) & 0xff, (tempo >> 8) & 0xff, tempo & 0xff] },
    { tick: 0, order: 2, bytes: [0xff, 0x58, 4, piece.beatsPerBar, eighths(piece) ? 3 : 2, 24, 8] },
  ];
  for (const span of piece.chords)
    events.push({ tick: Math.round(span.at * ticksPerBeat(piece)), order: 3, bytes: text(0x06, span.chord.symbol) });
  return track(events);
}

function voice(piece: Piece, name: string, part: Part, channel: number): Buffer | null {
  const sound = midiSoundOf(part.play);
  if (!sound) return null;
  const perBeat = ticksPerBeat(piece);
  const total = piece.bars * piece.beatsPerBar;
  const events: Event[] = [{ tick: 0, order: 0, bytes: text(0x03, name) }];
  if ('program' in sound) events.push({ tick: 0, order: 1, bytes: [0xc0 | channel, sound.program] });
  const add = (note: Note): void => {
    // a pick-up belongs to the end of the loop
    const at = ((note.at % total) + total) % total;
    const key = 'drum' in sound ? sound.drum : note.midi;
    const start = Math.round(at * perBeat);
    const end = Math.max(start + 1, Math.round((at + note.length) * perBeat) - 1);
    events.push(
      { tick: start, order: 3, bytes: [0x90 | channel, key, Math.max(1, Math.min(127, Math.round(note.force * 127)))] },
      { tick: end, order: 2, bytes: [0x80 | channel, key, 64] },
    );
  };
  part.notes.forEach(add);
  return track(events);
}

export function midiFile(piece: Piece): Buffer {
  const parts = [
    ...Object.entries(piece.parts),
    ...Object.entries(piece.wonder ?? {}).map(([name, part]) => [`wonder: ${name}`, part] as const),
  ];
  let channel = 0;
  const tracks = [heading(piece)];
  for (const [name, part] of parts) {
    const sound = midiSoundOf(part.play);
    const drums = sound !== null && 'drum' in sound;
    const made = voice(piece, name, part, drums ? DRUM_CHANNEL : channel);
    if (!made) continue;
    tracks.push(made);
    if (!drums) channel = (channel + (channel + 1 === DRUM_CHANNEL ? 2 : 1)) % 16;
  }
  const head = Buffer.from('MThd\0\0\0\x06\0\x01\0\0\0\0', 'latin1');
  head.writeUInt16BE(tracks.length, 10);
  head.writeUInt16BE(TICKS_PER_QUARTER, 12);
  return Buffer.concat([head, ...tracks]);
}
