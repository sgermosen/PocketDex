import { describe, expect, it } from 'vitest';
import { checkNotes } from '../src/analyse.ts';
import { decibels, FRAME, SAMPLE_RATE } from '../src/dsp/basics.ts';
import { levelOf } from '../src/dsp/dynamics.ts';
import { loudnessOf } from '../src/dsp/loudness.ts';
import { clicksIn, seamOf } from '../src/files/measure.ts';
import type { MusicId } from '../src/ids.ts';
import { GLOBE_MUSIC_IDS, MUSIC_IDS, wonderOf } from '../src/ids.ts';
import { softViolins } from '../src/instruments/groups.ts';
import { hasPitch } from '../src/instruments/names.ts';
import { brushTap } from '../src/instruments/percussion.ts';
import { guitar, uprightBass } from '../src/instruments/plucked.ts';
import { glockenspiel, musicBox } from '../src/instruments/struck.ts';
import { lengthOf, MUSIC_LUFS, renderLayer } from '../src/mix/mixer.ts';
import type { Part, Piece } from '../src/mix/piece.ts';
import { MUSIC } from '../src/music/index.ts';
import { MOTIF } from '../src/music/theme.ts';
import { chart } from '../src/score/chords.ts';
import { line } from '../src/score/notes.ts';
import { bass, figure } from '../src/score/patterns.ts';
import { sheet } from '../src/score/sheet.ts';

const themes = MUSIC_IDS.filter((id) => MUSIC[id].layer === 'theme');

/** "Mi-ra-bril-la": up a step, up a fifth, down a step. In whatever key, and also across the end of the loop. */
const STEPS = line(MOTIF, 3, -1).flatMap((note, i, all) => (i ? [note.midi - all[i - 1]!.midi] : []));
const singsMotif = (part: Part): boolean => {
  if (!hasPitch(part.play)) return false;
  const pitches = [...part.notes].sort((a, b) => a.at - b.at).map((note) => note.midi);
  const round = (i: number): number => pitches[i % pitches.length]!;
  return pitches.some((_, i) => STEPS.every((step, k) => round(i + k + 1) - round(i + k) === step));
};

describe('the compositions', () => {
  it('have no wrong notes', () => {
    expect(checkNotes()).toEqual([]);
  });

  it.each(themes)('%s lasts between 45 and 90 seconds and is full to the last bar', (id: MusicId) => {
    const { piece } = MUSIC[id];
    const seconds = lengthOf(piece) / SAMPLE_RATE;
    expect(seconds).toBeGreaterThanOrEqual(45);
    expect(seconds).toBeLessThanOrEqual(90);
    const beats = piece.bars * piece.beatsPerBar;
    expect(piece.chords.reduce((sum, span) => sum + span.length, 0)).toBeCloseTo(beats, 6);
    for (const [name, part] of Object.entries({ ...piece.parts, ...piece.wonder }))
      for (const note of part.notes) {
        expect(note.at, `${name} starts too late`).toBeLessThan(beats);
        expect(note.at, `${name} starts too early`).toBeGreaterThanOrEqual(-piece.beatsPerBar);
      }
  });

  it('begin with a motif of four notes', () => {
    expect(STEPS).toEqual([2, 7, -2]);
  });

  it.each(themes)('%s remembers the melody of the game', (id: MusicId) => {
    const { piece } = MUSIC[id];
    expect(Object.values({ ...piece.parts, ...piece.wonder }).some(singsMotif)).toBe(true);
  });

  it('have their own character', () => {
    const titles = themes.map((id) => MUSIC[id].piece.title);
    expect(new Set(titles).size).toBe(themes.length);
    const leads = GLOBE_MUSIC_IDS.map((id) => Object.values(MUSIC[id].piece.parts)[0]!.play);
    expect(new Set(leads).size).toBeGreaterThanOrEqual(6);
  });

  it('give every globe an extra layer of the same piece', () => {
    for (const id of GLOBE_MUSIC_IDS) {
      expect(MUSIC[wonderOf(id)].piece).toBe(MUSIC[id].piece);
      expect(Object.keys(MUSIC[id].piece.wonder ?? {}).length).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('the mixing desk', () => {
  const { melody } = sheet(4);
  const chords = chart('C | Am7 | F | G7', 4);
  const small: Piece = {
    title: 'Four bars for a test',
    key: 'C major',
    bpm: 120,
    beatsPerBar: 4,
    bars: 4,
    chords,
    phrase: 8,
    swing: 0.55,
    rubato: 0.05,
    room: { tail: 1.2, size: 0.8, damping: 4000, delay: 0.015 },
    warmth: 0.3,
    wobble: [4, 2],
    parts: {
      box: {
        play: musicBox,
        sings: true,
        level: 0,
        echo: 0.3,
        notes: melody('E5:2 G5:1 E5 | C5:3 A4:1 | A4:2 C5 | B4:3 G4:.5 A4 |'),
      },
      guitar: {
        play: guitar,
        level: -4,
        chorus: 0.2,
        notes: figure(chords, 'b 2 3 4 3 2 3 2', 4, { step: 0.5, voices: 4, low: 52, high: 72 }),
      },
      bass: { play: uprightBass, level: -5, notes: bass(chords, 'r _ 5 _', 4, 1, 38, 0.5) },
      brush: { play: brushTap, level: -14, notes: sheet(4).beat('.o.o', 1, 1, 4) },
    },
    wonder: {
      violins: { play: softViolins, level: 0, notes: melody('G4:4 | E4:4 | F4:4 | D4:4 |') },
      sparks: { play: glockenspiel, level: -6, notes: melody('r:2 E6:1 G6 | r:4 | r:2 C6:1 A5 | r:4 |') },
    },
  };
  const theme = renderLayer(small, 'theme');
  const wonder = renderLayer(small, 'wonder');

  it('plays the same piece the same way every time', () => {
    const second = renderLayer(small, 'theme');
    expect(second.left).toEqual(theme.left);
    expect(second.right).toEqual(theme.right);
  });

  it('makes both layers equally long, to the sample', () => {
    expect(theme.left.length % FRAME).toBe(0);
    expect(Math.abs(theme.left.length / SAMPLE_RATE - 8)).toBeLessThan(0.012);
    expect(wonder.left.length).toBe(theme.left.length);
  });

  it('delivers the promised loudness without clipping, alone and together', () => {
    for (const sound of [theme, wonder]) expect(loudnessOf(sound)).toBeCloseTo(MUSIC_LUFS, 0);
    let peak = 0;
    for (let i = 0; i < theme.left.length; i++)
      peak = Math.max(peak, Math.abs(theme.left[i]! + wonder.left[i]!), Math.abs(theme.right[i]! + wonder.right[i]!));
    expect(decibels(peak)).toBeLessThan(0);
    expect(levelOf(theme)).toBeLessThan(-4);
  });

  it('closes the loop without a click', () => {
    for (const { left, right } of [theme, wonder]) {
      expect(seamOf([left, right])).toBeLessThan(25);
      expect([...clicksIn(left, true), ...clicksIn(right, true)]).toEqual([]);
    }
  });
});
