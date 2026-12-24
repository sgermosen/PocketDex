/** The garden at home: watering cans, a hammock, and everybody hums a different part of the same song. */
import { softViolins } from '../instruments/groups.ts';
import { handDrum, shaker } from '../instruments/percussion.ts';
import { guitar, ukulele, uprightBass } from '../instruments/plucked.ts';
import { glockenspiel, kalimba } from '../instruments/struck.ts';
import { ocarina } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { melody, bars, beat } = sheet(4);

const chords = chart(
  `C | Am7 | Fmaj7 | G7sus4 G | C/E | Am7 | Dm7 G7 | C6 |
   Fmaj7 | Em7 | Dm7 | G7 | Fmaj7 | Em7 Am7 | Dm7 G7 | C6 G7sus4`,
  4,
);

const watering = melody(
  `E5:1 D5:.5 C5 G4:1 C5 | E5:.5 G5 E5:1 D5:.5 C5 A4:1 | C5:.5 E5 A5:1 G5:.5 E5 C5:1 | D5:2 r:1 G4:.5 A4 |
   E5:1 D5:.5 C5 G4:1 C5 | E5:.5 G5 A5:1 G5:.5 E5 C5:1 | D5:.5 F5 E5 D5 B4:1 D5 | C5:2 r:2 |`,
);
const hammock = melody(
  `A5:1.5 G5:.5 E5:1 C5 | G5:1.5 E5:.5 B4:2 | F5:1.5 E5:.5 D5:1 A4 | B4:1 D5 G5:2 |
   A5:1.5 G5:.5 E5:1 C5 | G5:1 E5 C5 E5 | D5:1 F5 E5 D5 | C5:2.5 r:.5 G4 A4 |`,
  9,
);
const drops = melody('r:4 | r:4 | r:4 | r:2 G5:.5 B5 D6:1 | r:4 | r:4 | r:4 | r:1 C6:.5 E6 G6:1 r |', 1);

export const garden: Piece = {
  title: 'What grows between friends',
  key: 'C major',
  bpm: 84,
  beatsPerBar: 4,
  bars: 16,
  chords,
  phrase: 16,
  swing: 0.57,
  room: { tail: 1.1, size: 0.6, damping: 4600, delay: 0.01 },
  warmth: 0.3,
  parts: {
    kalimba: { play: kalimba, sings: true, level: 0, pan: 0.08, room: 0.3, notes: watering },
    ocarina: { play: ocarina, sings: true, level: -1, pan: -0.12, room: 0.36, notes: hammock },
    ukulele: {
      play: ukulele,
      level: -5,
      pan: -0.35,
      room: 0.2,
      notes: figure(chords, '1+2+3+4 . . 3+4? . 1+2+3+4? . 3+4?', 4, {
        step: 0.5,
        voices: 4,
        low: 60,
        high: 74,
        hold: 0.9,
        force: 0.46,
      }),
    },
    guitar: {
      play: guitar,
      level: -7,
      pan: 0.35,
      room: 0.22,
      notes: figure(chords, 'b 2 3 4 . 3 2 3', 4, {
        step: 0.5,
        voices: 4,
        low: 53,
        high: 70,
        hold: 2,
        force: 0.44,
        bassNear: 45,
      }),
    },
    bass: {
      play: uprightBass,
      level: -6,
      room: 0.08,
      notes: bass(chords, 'r _ . 5 | r _ 5 a | r _ . 5 | r _ 5 r', 4, 1, 38, 0.52),
    },
    violins: { play: softViolins, level: -11, room: 0.45, notes: bars(pad(chords, 3, 60, 76, 0.45), 9, 16) },
    glockenspiel: { play: glockenspiel, level: -13, pan: 0.3, room: 0.5, notes: drops },
    shaker: { play: shaker, level: -20, room: 0.12, notes: beat('o-o-o-oo', 0.5, 1, 16) },
    handDrum: { play: handDrum, level: -16, room: 0.15, notes: beat('x..-o..-', 0.5, 9, 16, 48) },
  },
};
