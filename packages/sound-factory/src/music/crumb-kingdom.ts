/** Crumb Kingdom: seven in the morning, the toaster is a volcano and somebody hums while the pancakes burn. */
import { singingGlasses, strings } from '../instruments/groups.ts';
import { electricPiano } from '../instruments/keys.ts';
import { brushTap, spoons } from '../instruments/percussion.ts';
import { pizzicato, uprightBass } from '../instruments/plucked.ts';
import { celesta, crockery, marimba } from '../instruments/struck.ts';
import { clarinet } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { touch } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { melody, bars, beat } = sheet(4);

const chords = chart(
  `C6 | Am7 | Dm7 | G7 | Em7 | Am7 | Dm7 G7 | C6 |
   Fmaj7 | Em7 | Dm7 G7 | Cmaj7 | Fmaj7 | Fm6 | Em7 Am7 | D7 G7 |
   C6 | Am7 | Dm7 | G7 | C/E | Fmaj7 | Dm7 G7 | C6`,
  4,
);

const morning = melody(
  `E5:1 r:.5 D5 C5:1 A4 | G4:.5 A4 C5:1 E5 r | F5:1 r:.5 E5 D5:1 A4 | B4:.5 C5 D5:1 r G4:.5 A4 |
   E5:1 r:.5 D5 E5:1 G5 | A5:.5 G5 E5:1 C5 r | D5:.5 E5 F5:1 D5:.5 B4 G4:1 | C5:1.5 r:2.5 |`,
);
const secondHelping = melody(
  `E5:.5 E5 r D5 C5:1 A4 | G4:.5 A4 C5:1 E5 r | F5:.5 F5 r E5 D5:1 A4 | B4:.5 D5 F5:1 E5:.5 D5 B4:1 |
   C5:.5 E5 G5:1 E5 r | A5:1 G5:.5 E5 C5:1 A4 | D5:.5 F5 E5 D5 B4:1 G4 | C5:1.5 r:1.5 G4:.5 A4 |`,
  17,
);
const maple = melody(
  `A4:.5 C5 E5:1 A5:1.5 G5:.5 | E5:1 B4 G5:2 | F5:.5 E5 D5:1 B4 D5 | E5:2 r:2 |
   A4:.5 C5 E5:1 A5:1.5 C6:.5 | Ab5:1 F5 D5 C5 | E5:1 G5 E5 C5 | D5:2 r:1 G4:.5 A4 |`,
  9,
);
const plates = [
  ...melody(
    'r:3 E6:.5 C6 | r:3 C6:.5 E6 | r:3 F6:.5 D6 | r:2.5 G6:.5 r:1 | r:3 B5:.5 E6 | r:3.5 C6:.5 | r:4 | r:2 G5:.5 C6 E6:1 |',
    1,
  ),
  ...melody(
    'r:3.5 C6:.5 | r:3 C6:.5 E6 | r:3.5 D6:.5 | r:3 G6:.5 D6 | r:3 E6:.5 G6 | r:4 | r:4 | r:1.5 E6:.5 G6 C6 r:1 |',
    17,
  ),
];

export const crumbKingdom: Piece = {
  title: 'Breakfast for a king',
  key: 'C major',
  bpm: 112,
  beatsPerBar: 4,
  bars: 24,
  chords,
  phrase: 16,
  swing: 0.61,
  room: { tail: 0.9, size: 0.5, damping: 5000, delay: 0.008 },
  warmth: 0.3,
  parts: {
    marimba: { play: marimba, sings: true, level: 0, room: 0.28, notes: [...morning, ...secondHelping] },
    clarinet: { play: clarinet, sings: true, level: -0.5, pan: 0.15, room: 0.3, notes: maple },
    plates: { play: crockery, level: -9, room: 0.3, notes: plates },
    electricPiano: {
      play: electricPiano,
      level: -7,
      pan: -0.2,
      room: 0.2,
      notes: figure(chords, '. . . 1+2+3 . . . 1+2+3? | . 1+2+3? . . . 1+2+3 . .', 4, {
        step: 0.5,
        voices: 3,
        low: 55,
        high: 70,
        hold: 0.9,
        force: 0.5,
      }),
    },
    pizzicato: {
      play: pizzicato,
      level: -8,
      pan: 0.3,
      room: 0.3,
      notes: bars(
        figure(chords, '1 . 2 . 3 . 2 .', 4, { step: 0.5, voices: 3, low: 57, high: 72, hold: 0.4, force: 0.45 }),
        9,
        16,
      ),
    },
    bass: {
      play: uprightBass,
      level: -5,
      room: 0.06,
      notes: touch(bass(chords, 'r 3 5 a | r 5 3 a', 4, 1, 39, 0.58), 0.85),
    },
    spoons: { play: spoons, level: -17, room: 0.2, notes: beat('..o. .-o. ..o- .-o.', 0.5, 1, 24) },
    brush: {
      play: brushTap,
      level: -16,
      room: 0.15,
      notes: beat('-ooo -oo-', 0.5, 1, 24).concat(beat('.x.x', 1, 9, 24)),
    },
  },
  wonder: {
    glasses: { play: singingGlasses, level: -2, room: 0.5, notes: pad(chords, 3, 67, 84, 0.5) },
    celesta: {
      play: celesta,
      level: 0,
      pan: -0.2,
      room: 0.45,
      notes: figure(chords, '1 . 3 4 . 2 . 5 | . 2 . 4 5 . 3 .', 4, {
        step: 0.5,
        voices: 4,
        low: 72,
        high: 90,
        hold: 0.9,
        force: 0.45,
      }),
    },
    strings: { play: strings, level: -6, room: 0.45, notes: pad(chords, 3, 55, 71, 0.5) },
  },
};
