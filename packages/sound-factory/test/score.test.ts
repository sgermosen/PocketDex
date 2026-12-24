import { describe, expect, it } from 'vitest';
import { feltPiano } from '../src/instruments/keys.ts';
import { hasPitch, midiSoundOf } from '../src/instruments/names.ts';
import { softKick } from '../src/instruments/percussion.ts';
import type { Piece } from '../src/mix/piece.ts';
import { MUSIC } from '../src/music/index.ts';
import { checkHarmony } from '../src/score/check.ts';
import { chart, chordAt, voicings } from '../src/score/chords.ts';
import { midiFile } from '../src/score/midi.ts';
import type { Note } from '../src/score/notes.ts';
import { dynamics, hits, line, midiOf, nameOf, shift } from '../src/score/notes.ts';
import { bass, figure, pad } from '../src/score/patterns.ts';
import { textScore } from '../src/score/print.ts';
import { sheet } from '../src/score/sheet.ts';

const starts = (notes: readonly Note[]): number[] => notes.map((note) => note.at);
const names = (notes: readonly Note[]): string[] => notes.map((note) => nameOf(note.midi));

describe('the language of notes', () => {
  it('reads pitches, lengths, rests, holds and accents', () => {
    const notes = line('G4:.5 A4 | E5:2 D5:1! | r:1 C5? _:.5 r:.5 |', 3, -1);
    expect(names(notes)).toEqual(['G4', 'A4', 'E5', 'D5', 'C5']);
    expect(starts(notes)).toEqual([-1, -0.5, 0, 2, 4]);
    expect(notes[4]!.length).toBe(1.5);
    expect(notes[3]!.force).toBeGreaterThan(notes[2]!.force);
    expect(notes[4]!.force).toBeLessThan(notes[2]!.force);
  });

  it('stops at a bar that is not full, and at a typo', () => {
    expect(() => line('C4:1 D4 | E4:3 |', 3)).toThrow(/not full/);
    expect(() => line('C4:1 H4', 3)).toThrow(/Cannot read "H4"/);
    expect(() => midiOf('Cis4')).toThrow(/not a pitch/);
  });

  it('knows the names of all keys', () => {
    for (let midi = 21; midi <= 108; midi++) expect(midiOf(nameOf(midi))).toBe(midi);
    expect(midiOf('A4')).toBe(69);
    expect(midiOf('Bb3')).toBe(58);
  });

  it('writes rhythms and curves of loudness', () => {
    expect(starts(hits('x.o-', 0.5))).toEqual([0, 1, 1.5]);
    const louder = dynamics(line('C4:1 C4 C4 C4 C4', 4), [
      [0, 0.5],
      [4, 1],
    ]).map((n) => n.force);
    expect(louder[0]).toBeCloseTo(0.3);
    expect(louder[2]).toBeCloseTo(0.45);
    expect(louder[4]).toBeCloseTo(0.6);
    expect(() => sheet(4).beat('x.o', 1, 1, 2)).toThrow(/whole bars/);
  });
});

describe('chords', () => {
  const chords = chart('C | Am7 G | F/A:1 G7:3 | % |', 4);

  it('are read bar by bar', () => {
    expect(chords.map((span) => [span.at, span.length, span.chord.symbol])).toEqual([
      [0, 4, 'C'],
      [4, 2, 'Am7'],
      [6, 2, 'G'],
      [8, 1, 'F/A'],
      [9, 3, 'G7'],
      [12, 1, 'F/A'],
      [13, 3, 'G7'],
    ]);
    expect(chordAt(chords, 8.5).bass).toBe(9);
    expect(() => chart('C:3 | G', 4)).toThrow();
  });

  it('move as little as possible from one to the next', () => {
    const rows = voicings(chords, 3, 55, 76);
    for (const row of rows) expect(new Set(row).size).toBe(3);
    for (let i = 1; i < rows.length; i++) {
      const steps = rows[i]!.map((midi, v) => Math.abs(midi - rows[i - 1]![v]!));
      expect(Math.max(...steps), `chord ${i}`).toBeLessThanOrEqual(7);
    }
  });

  it('become accompaniments that only use their notes', () => {
    const chords = chart('C | Am7 G | F/A | G7 |', 4);
    const parts = [
      { name: 'figure', notes: figure(chords, 'b 1 2 3 4 3 2 1', 4, { step: 0.5, voices: 4, low: 52, high: 76 }) },
      { name: 'pad', notes: pad(chords, 3, 55, 76, 0.5) },
      { name: 'bass', notes: bass(chords, 'r _ 5 _', 4, 1, 40, 0.5) },
    ].map((part) => ({ ...part, pitched: true }));
    const { chordNotes, clashes } = checkHarmony(chords, parts, 4, 0.6);
    expect(clashes).toEqual([]);
    expect(chordNotes).toBeGreaterThan(0.99);
  });
});

describe('the teacher of harmony', () => {
  const chords = chart('C | F | G | C', 4);
  const check = (melody: string) =>
    checkHarmony(chords, [{ name: 'tune', notes: line(melody, 4), pitched: true }], 4, 0.6);

  it('likes chord notes and short passing notes', () => {
    expect(check('E4:2 G4 | A4:1 G4:.5 F4 A4:2 | B4:2 D5 | C5:4 |').clashes).toEqual([]);
  });

  it('hears a wrong note and says where it is', () => {
    expect(check('E4:4 | E4:1 Bb4:3 | B4:4 | C5:4 |').clashes).toEqual([expect.stringMatching(/Bb4.*F.*bar 2/)]);
  });

  it('hears two parts that rub', () => {
    const { clashes } = checkHarmony(
      chart('Cmaj7', 4),
      [
        { name: 'one', notes: line('B4:4', 4), pitched: true },
        { name: 'two', notes: line('C5:4', 4), pitched: true },
      ],
      4,
      0.6,
    );
    expect(clashes).toEqual([expect.stringMatching(/B4 against two C5/)]);
  });
});

interface ReadTrack {
  name: string;
  tempo: number;
  notes: Array<{ tick: number; key: number }>;
  /** Notes that were started and never ended. */
  sounding: number;
}

/** Reads what `midiFile` writes, event by event, and throws at everything that a music program could not read. */
function readTracks(file: Buffer): ReadTrack[] {
  const tracks: ReadTrack[] = [];
  let at = 14;
  const number = (): number => {
    let value = 0;
    for (;;) {
      const byte = file[at++]!;
      value = (value << 7) | (byte & 0x7f);
      if (byte < 0x80) return value;
    }
  };
  while (at < file.length) {
    expect(file.toString('latin1', at, at + 4)).toBe('MTrk');
    const end = at + 8 + file.readUInt32BE(at + 4);
    at += 8;
    const track: ReadTrack = { name: '', tempo: 0, notes: [], sounding: 0 };
    let tick = 0;
    let finished = false;
    while (at < end) {
      expect(finished).toBe(false);
      tick += number();
      const status = file[at++]!;
      if (status === 0xff) {
        const kind = file[at++]!;
        const size = number();
        if (kind === 0x03) track.name = file.toString('utf8', at, at + size);
        if (kind === 0x51) track.tempo = file.readUIntBE(at, 3);
        finished = kind === 0x2f;
        at += size;
      } else if (status >> 4 === 0xc) {
        expect(file[at++]).toBeLessThan(128);
      } else {
        const [key, force] = [file[at]!, file[at + 1]!];
        at += 2;
        expect(key).toBeLessThan(128);
        expect(force).toBeGreaterThan(0);
        expect(force).toBeLessThan(128);
        if (status >> 4 === 9) track.notes.push({ tick, key });
        else expect(status >> 4).toBe(8);
        track.sounding += status >> 4 === 9 ? 1 : -1;
      }
    }
    expect(at).toBe(end);
    expect(finished).toBe(true);
    tracks.push(track);
  }
  return tracks;
}

describe('scores for people', () => {
  const { piece } = MUSIC['main-theme'];

  it('can be read back by the program that printed them', () => {
    const printed = textScore(piece, { parts: ['flute'] });
    const bars = printed
      .split('\n')
      .filter((row) => row.startsWith('flute'))
      .map((row) => row.replace(/^flute\s+\| /, ''))
      .join(' ');
    // the flute starts in bar 9 and is silent in bars 17 to 24, which are not printed
    const notes = line(bars, 3);
    const played = [...piece.parts.flute!.notes].sort((a, b) => a.at - b.at);
    expect(names(notes)).toEqual(names(played));
    expect(starts(notes).slice(0, 10)).toEqual(starts(shift(played, -24)).slice(0, 10));
  });

  it('are valid MIDI files', () => {
    const file = midiFile(piece);
    expect(file.toString('latin1', 0, 4)).toBe('MThd');
    expect(file.readUInt16BE(8)).toBe(1);
    expect(file.readUInt16BE(12)).toBe(480);
    const tracks = readTracks(file);
    expect(tracks).toHaveLength(file.readUInt16BE(10));
    expect(tracks.slice(1).map((track) => track.name)).toEqual(Object.keys(piece.parts));
    // 32 bars of 3 quarters, 100 of them per minute
    expect(tracks[0]!.tempo).toBe(600_000);
    const [box] = tracks.slice(1);
    const first = [...piece.parts.musicBox!.notes].sort((a, b) => a.at - b.at);
    expect(box!.notes.map((note) => note.key)).toEqual(first.map((note) => note.midi));
    expect(box!.notes.map((note) => note.tick / 480)).toEqual(first.map((note) => note.at));
    for (const track of tracks) expect(track.sounding, `${track.name} keeps a note forever`).toBe(0);
  });

  it('know a common name for every instrument', () => {
    const pieces: Piece[] = Object.values(MUSIC).map((layer) => layer.piece);
    for (const { parts, wonder } of pieces)
      for (const part of Object.values({ ...parts, ...wonder })) expect(() => midiSoundOf(part.play)).not.toThrow();
    expect(hasPitch(feltPiano)).toBe(true);
    expect(hasPitch(softKick)).toBe(false);
  });
});
