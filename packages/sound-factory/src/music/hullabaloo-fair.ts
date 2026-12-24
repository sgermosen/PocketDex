/** Hullabaloo Fair: the carousel turns at dusk, its organ slightly out of breath. Joy with a tear in one eye. */
import { strings } from '../instruments/groups.ts';
import { handDrum, sleighBells, triangle } from '../instruments/percussion.ts';
import { pizzicato, uprightBass } from '../instruments/plucked.ts';
import { glockenspiel, marimba, musicBox } from '../instruments/struck.ts';
import { concertina, pipes } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { shift, touch } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { melody, beat } = sheet(3);

const chords = chart(
  `Dsus2 | Dm | Am | Am | Bb | Bb | F | C7 | Dsus2 | Dm | Am | Am | Gm7 | C7 | F | F |
   Bb | Bb | F/A | F/A | Gm7 | C7 | F | F | Bb | Bb | Am7 | Dm7 | Gm7 | Gm7 | C7sus4 | C7 |
   Dsus2 | Dm | Am | Am | Bb | Bb | F | C7 | Bb | C | Am7 | Dm7 | Gm7 | C7 | F | F`,
  3,
);

const turning = melody(
  `E5:3 | D5:2 A4:1 | C5:1 E5 C5 | A4:3 | D5:1 F5 D5 | Bb4:2 D5:1 | C5:2 A4:1 | Bb4:1 G4 A4 |
   E5:3 | D5:2 F5:1 | E5:1 C5 E5 | A5:3 | G5:1 F5 D5 | E5:1 D5 C5 | F5:3 | r:3 |`,
);
const lights = melody(
  `D5:1 F5 Bb5 | A5:2 G5:1 | F5:1 A5 F5 | C5:3 | D5:1 G5 F5 | E5:2 C5:1 | F5:1 C5 A4 | C5:3 |
   D5:1 F5 Bb5 | D6:2 Bb5:1 | C6:1 A5 G5 | F5:3 | G5:1 Bb5 A5 | G5:1 F5 D5 | F5:2 D5:1 | E5:1 G4 A4 |`,
  17,
);
const lastRound = melody(
  `E5:3 | D5:2 A4:1 | C5:1 E5 C5 | A4:3 | D5:1 F5 D5 | Bb5:2 A5:1 | G5:1 F5 C5 | E5:2 G5:1 |
   F5:2 D5:1 | E5:2 C5:1 | E5:1 G5 E5 | F5:1 E5 D5 | D5:1 Bb4 G4 | Bb4:1 C5 E5 | F5:3 | r:1 G4 A4 |`,
  33,
);

const sparkle = figure(chords, '1 2 3 4 3 2 | 2 3 4 5 4 3', 3, {
  step: 0.5,
  voices: 4,
  low: 77,
  high: 94,
  hold: 1,
  force: 0.42,
});

export const hullabalooFair: Piece = {
  title: 'Once more round',
  key: 'F major, mostly D minor',
  bpm: 160,
  beatsPerBar: 3,
  bars: 48,
  chords,
  phrase: 24,
  rubato: 0.06,
  room: { tail: 1.7, size: 0.9, damping: 4600, delay: 0.018 },
  warmth: 0.32,
  wobble: [4, 1.5],
  parts: {
    organ: {
      play: pipes,
      sings: true,
      level: 0,
      pan: -0.1,
      room: 0.32,
      notes: touch([...turning, ...lastRound], 0.92),
    },
    bells: { play: glockenspiel, sings: true, level: -2, pan: 0.25, room: 0.4, notes: shift(lights, 0, 12) },
    concertina: { play: concertina, sings: true, level: -4, pan: 0.1, room: 0.3, notes: lights },
    off: {
      play: marimba,
      level: -7,
      pan: 0.25,
      room: 0.22,
      notes: figure(chords, '. 1+2+3 1+2+3?', 3, { step: 1, voices: 3, low: 57, high: 72, hold: 0.6, force: 0.45 }),
    },
    organLeft: {
      play: pipes,
      level: -11,
      pan: -0.3,
      room: 0.3,
      notes: figure(chords, '. 1+2+3 1+2+3', 3, { step: 1, voices: 3, low: 55, high: 69, hold: 0.55, force: 0.45 }),
    },
    bass: { play: uprightBass, level: -5, room: 0.08, notes: touch(bass(chords, 'r . . | 5 . .', 3, 1, 39, 0.6), 1.4) },
    drum: { play: handDrum, level: -15, room: 0.25, notes: beat('x.. o..', 1, 1, 48, 43) },
    triangle: { play: triangle, level: -21, room: 0.4, notes: beat('..- ... ..- ...', 1, 17, 32) },
    jingles: { play: sleighBells, level: -20, room: 0.3, notes: beat('.oo', 1, 17, 48) },
  },
  wonder: {
    carousel: { play: glockenspiel, level: -3, pan: -0.2, room: 0.5, notes: sparkle },
    musicBox: {
      play: musicBox,
      level: -1,
      pan: 0.2,
      room: 0.45,
      notes: figure(chords, '. 3 . | 4 . 3 | . 5 4 | . . 3', 3, { step: 1, voices: 4, low: 70, high: 88, force: 0.5 }),
    },
    pizzicato: {
      play: pizzicato,
      level: -5,
      room: 0.35,
      notes: figure(chords, '1 . 2 3 . 2 | 3 . 2 1 . 2', 3, {
        step: 0.5,
        voices: 3,
        low: 62,
        high: 77,
        hold: 0.45,
        force: 0.5,
      }),
    },
    strings: { play: strings, level: -3, room: 0.5, notes: pad(chords, 3, 62, 79, 0.55) },
  },
};
