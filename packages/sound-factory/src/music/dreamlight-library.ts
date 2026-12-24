/** Dreamlight Library: no roof, only stars. Somebody reads one more chapter while a very old clock pretends to sleep. */
import { choirAh, choirOo, strings } from '../instruments/groups.ts';
import { clockwork } from '../instruments/percussion.ts';
import { harp, uprightBass } from '../instruments/plucked.ts';
import { celesta, musicBox, vibraphone } from '../instruments/struck.ts';
import { flute } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import type { Note } from '../score/notes.ts';
import { dynamics } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { at, melody, bars } = sheet(4);

const chords = chart(
  `Gmaj7 | A/G | F#m7 | Bm7 | Em7 | A7sus4 A7 | Dmaj9 | D/F# |
   Gmaj7 | A/G | F#m7 | Bm7 | Em7 F#m7 | Gmaj7 | A7sus4 | A7sus4 A7`,
  4,
);

const chapter = melody(
  `E5:1.5 D5:.5 B4:2 | C#5:1.5 D5:.5 E5:2 | A5:1.5 F#5:.5 C#5:2 | D5:3 G4:.5 A4 |
   E5:1.5 D5:.5 G5:2 | D5:1 E5 C#5:1.5 A4:.5 | F#5:1.5 E5:.5 A4:2 | D5:2.5 r:1.5 |`,
);
const stars = melody(
  `D6:1.5 B5:.5 A5:2 | C#6:1.5 A5:.5 E5:2 | A5:1 C#6 E6:1.5 C#6:.5 | D6:2 F#5:1 A5 |
   G5:1.5 B5:.5 A5:1 F#5 | D5:1 F#5 B5:2 | E5:1 A5 D6 B5 | A5:2.5 r:1.5 |`,
  9,
);
const margin = melody(
  'r:4 | r:2 A5:.5 E6 C#6:1 | r:4 | r:2 B5:.5 F#6 D6:1 | r:4 | r:4 | r:2 E6:.5 F#6 A6:1 | r:1 A5:.5 D6 F#6:1 G4:.5? A4? |',
  9,
);

const tickTock: Note[] = Array.from({ length: 64 }, (_, i) => ({
  at: i,
  length: 0.4,
  midi: i % 2 ? 68 : 80,
  force: i % 4 === 0 ? 0.6 : 0.45,
}));

export const dreamlightLibrary: Piece = {
  title: 'One more chapter',
  key: 'D major with its head in the stars',
  bpm: 76,
  beatsPerBar: 4,
  bars: 16,
  chords,
  phrase: 16,
  rubato: 0.05,
  room: { tail: 3, size: 1.2, damping: 4600, delay: 0.03 },
  warmth: 0.2,
  shine: 2.5,
  parts: {
    celesta: { play: celesta, sings: true, level: 0, pan: 0.08, room: 0.45, notes: [...chapter, ...margin] },
    flute: { play: flute, sings: true, level: -1, pan: -0.15, room: 0.5, notes: stars },
    harp: {
      play: harp,
      level: -4,
      room: 0.42,
      notes: figure(chords, 'b 1 2 3 4 3 2 3 | b 1 2 4 5 4 3 2', 4, {
        step: 0.5,
        voices: 4,
        low: 54,
        high: 73,
        hold: 2.4,
        force: 0.46,
        bassNear: 45,
      }),
    },
    strings: {
      play: strings,
      level: -6,
      room: 0.55,
      notes: dynamics(pad(chords, 4, 54, 73, 0.52), [
        [0, 0.6],
        [at(9), 0.85],
        [at(13), 1],
        [at(16), 0.6],
      ]),
    },
    vibraphone: { play: vibraphone, level: -10, room: 0.45, notes: bars(pad(chords, 3, 62, 78, 0.42, 0.2), 9, 16) },
    bass: { play: uprightBass, level: -4.5, room: 0.12, notes: bass(chords, 'r _ _ . | r _ . 5', 4, 1, 40, 0.5) },
    clockwork: { play: clockwork, level: -19, room: 0.5, notes: tickTock },
  },
  wonder: {
    musicBox: {
      play: musicBox,
      level: 0,
      room: 0.5,
      notes: figure(chords, '. . 1 2 3 . 4 . | . 3 . 5 . . 4 .', 4, {
        step: 0.5,
        voices: 4,
        low: 78,
        high: 95,
        hold: 1,
        force: 0.45,
      }),
    },
    choirHigh: { play: choirAh, level: -2, room: 0.65, notes: pad(chords, 3, 66, 82, 0.5) },
    choirLow: { play: choirOo, level: -8, room: 0.6, notes: pad(chords, 2, 57, 69, 0.45) },
    glints: {
      play: vibraphone,
      level: -5,
      room: 0.5,
      notes: figure(chords, '1 . . 3 . . 4 .', 4, { step: 0.5, voices: 4, low: 66, high: 83, hold: 2, force: 0.42 }),
    },
  },
};
