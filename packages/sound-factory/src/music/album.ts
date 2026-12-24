/** The album: turning pages on the living-room floor. A waltz for two hands and a small box. */
import { strings } from '../instruments/groups.ts';
import { feltPiano } from '../instruments/keys.ts';
import { uprightBass } from '../instruments/plucked.ts';
import { musicBox } from '../instruments/struck.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { dynamics, shift } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { at, melody, bars } = sheet(3);

const chords = chart(
  `G | Em7 | Cmaj7 | D7sus4 | G/B | Em7 | Am7:2 D7:1 | G6 |
   C6 | Bm7 | Am7 | Em7 | C6 | G/B | Am7 | D7sus4:2 D7:1 |
   G | Em7 | Cmaj7 | D7 | G/B | C6 | Am7:2 D7:1 | G6`,
  3,
);

const pages = melody(
  `E5:2 D5:1 | B4:2 G4:1 | E5:1 G5 E5 | D5:2 G4:.5 A4 | E5:2 D5:1 | G5:2 B4:1 | C5:1.5 B4:.5 A4:1 | G4:2 r:1 |
   G5:2 E5:1 | F#5:2 D5:1 | E5:1.5 D5:.5 C5:1 | B4:3 | E5:1 G5 A5 | B5:2 G5:1 | E5:1.5 D5:.5 C5:1 | D5:2 G4:.5 A4 |
   E5:2 D5:1 | B4:1 D5 G5 | B5:2 G5:1 | F#5:1.5 E5:.5 D5:1 | D5:1 G5 B5 | A5:1.5 G5:.5 E5:1 | C5:1 E5 F#5 | G5:2 G4:.5 A4 |`,
);
const pressedFlowers = [
  ...melody('r:3 | r:1.5 D6:.5 G6 B6 | r:3 | r:3 | r:3 | r:1.5 D6:.5 E6 G6 | r:3 | r:1 B5:.5 D6 G6 r |', 1),
  ...shift(melody('G5:2 E5:1 | F#5:2 D5:1 | E5:1.5 D5:.5 C5:1 | B4:3 |', 9), 0, 12),
  ...melody('r:3 | r:3 | r:1.5 E6:.5 G6 A6 | r:3 |', 13),
  ...melody('r:3 | r:3 | r:1.5 E6:.5 G6 B6 | r:3 | r:3 | r:1.5 G6:.5 A6 C7 | r:3 | r:1 B5:.5 D6 G6 r |', 17),
];

export const album: Piece = {
  title: 'Pressed flowers',
  key: 'G major',
  bpm: 92,
  beatsPerBar: 3,
  bars: 24,
  chords,
  phrase: 12,
  rubato: 0.09,
  room: { tail: 1.7, size: 0.8, damping: 3900, delay: 0.016 },
  warmth: 0.3,
  parts: {
    piano: { play: feltPiano, sings: true, level: 0, room: 0.32, notes: pages },
    pianoLeft: {
      play: feltPiano,
      level: -6,
      room: 0.28,
      notes: figure(chords, 'b . 2 3 4 3 | b . 2 4 3 2', 3, {
        step: 0.5,
        voices: 4,
        low: 53,
        high: 71,
        hold: 2,
        force: 0.42,
        bassNear: 45,
      }),
    },
    musicBox: { play: musicBox, level: -5, room: 0.45, notes: pressedFlowers },
    strings: {
      play: strings,
      level: -11,
      room: 0.5,
      notes: dynamics(bars(pad(chords, 3, 57, 74, 0.45), 9, 24), [
        [at(9), 0.5],
        [at(14), 1],
        [at(24), 0.5],
      ]),
    },
    bass: {
      play: uprightBass,
      level: -8,
      room: 0.1,
      notes: bars(bass(chords, 'r _ . | r _ 5', 3, 1, 40, 0.48), 9, 24),
    },
  },
};
