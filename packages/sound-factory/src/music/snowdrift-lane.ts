/** Snowdrift Lane: the street under fresh snow. Every note leaves a footprint, so there are not many. */
import { choirAh, strings } from '../instruments/groups.ts';
import { feltPiano } from '../instruments/keys.ts';
import { sleighBells } from '../instruments/percussion.ts';
import { harp, uprightBass } from '../instruments/plucked.ts';
import { celesta, glass, musicBox } from '../instruments/struck.ts';
import { clarinet } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { dynamics, softer } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { at, melody, bars, beat } = sheet(4);

const chords = chart(
  `Fmaj7 | C/E | Dm7 | Cadd9 | Fmaj7 | Em7 | Dm7 | G7sus4 |
   Am7 | Em7 | Fmaj7 | C/E | Dm7 | Em7 Am7 | Fmaj7 | G7sus4`,
  4,
);

const footprints = melody(
  `E5:1.5 D5:.5 C5:1 G4 | C5:1.5 D5:.5 G4:2 | A4:1 C5 F5 E5 | D5:3 G4:.5 A4 |
   E5:1.5 D5:.5 C5:1 A5 | G5:1.5 E5:.5 B4:2 | D5:1 F5 A5 G5 | D5:2.5 r:1.5 |
   E5:1 G5 C6:1.5 B5:.5 | G5:2 E5:1 D5 | C5:1 E5 A5 G5 | E5:3 r:1 |
   F5:1.5 E5:.5 D5:1 A4 | G4:1 B4 C5:1.5 D5:.5 | E5:1 C5 A4 C5 | D5:3 G4:.5 A4 |`,
);
const echoes = [
  ...melody('r:4 | r:3 C6:.5 D6 | r:4 | r:1 D6:.5 G6 E6:1 r | r:4 | r:3 E6:.5 G6 | r:4 | r:1 G5:.5 C6 D6:1 r |', 1),
  ...melody('r:4 | r:3 B5:.5 D6 | r:4 | r:1 G5:.5 C6 E6:1 G6 | r:4 | r:4 | r:3 A5:.5 C6 | r:1 D6:.5 G6 C6:1 r |', 9),
];
const chimney = melody('A4:3 G4:1 | G4:3 E4:1 | A4:2 C5 | G4:2 r | A4:3 F4:1 | G4:2 E4 | A4:2 C5 | G4:2 r |', 9);

export const snowdriftLane: Piece = {
  title: 'First footprints',
  key: 'C major, looking at F',
  bpm: 72,
  beatsPerBar: 4,
  bars: 16,
  chords,
  phrase: 16,
  rubato: 0.09,
  room: { tail: 2.8, size: 1.1, damping: 5200, delay: 0.026 },
  warmth: 0.2,
  shine: 1,
  parts: {
    piano: { play: feltPiano, sings: true, level: 0, room: 0.42, notes: footprints },
    pianoLeft: {
      play: feltPiano,
      level: -7,
      room: 0.35,
      notes: figure(chords, 'b 2 3 . 4 . 3 . | b 2 3 . 4 . 2 .', 4, {
        step: 0.5,
        voices: 4,
        low: 52,
        high: 71,
        hold: 3,
        force: 0.4,
        bassNear: 43,
      }),
    },
    celesta: { play: celesta, level: -6, pan: 0.3, room: 0.55, notes: echoes },
    strings: {
      play: strings,
      level: -9,
      room: 0.55,
      notes: dynamics(pad(chords, 4, 55, 74, 0.5), [
        [0, 0.5],
        [at(8), 0.7],
        [at(12), 1],
        [at(16), 0.6],
      ]),
    },
    clarinet: { play: clarinet, sings: true, level: -8, pan: -0.25, room: 0.45, notes: chimney },
    harp: {
      play: harp,
      level: -8,
      room: 0.5,
      notes: softer(
        bars(
          figure(chords, '. . . . b 1 2 3 | 4 . . . . . . .', 4, {
            step: 0.5,
            voices: 4,
            low: 60,
            high: 79,
            hold: 3,
            force: 0.5,
            bassNear: 52,
          }),
          1,
          16,
        ),
        0.9,
      ),
    },
    bass: { play: uprightBass, level: -8, room: 0.12, notes: bass(chords, 'r _ _ .', 4, 1, 40, 0.5) },
    sleighBells: {
      play: sleighBells,
      level: -21,
      pan: -0.5,
      room: 0.6,
      notes: beat('-.-. -.-.', 1, 5, 8).concat(beat('-.-.', 1, 9, 16)),
    },
  },
  wonder: {
    glass: {
      play: glass,
      level: 0,
      room: 0.6,
      notes: figure(chords, '. 1 . 3 . 4 . . | 2 . . 5 . 3 . .', 4, {
        step: 0.5,
        voices: 4,
        low: 76,
        high: 93,
        force: 0.45,
      }),
    },
    musicBox: {
      play: musicBox,
      level: -3,
      pan: -0.25,
      room: 0.5,
      notes: figure(chords, '. . . . . . 4 5 | . . 6 . . . . .', 4, {
        step: 0.5,
        voices: 3,
        low: 72,
        high: 88,
        force: 0.42,
      }),
    },
    choir: { play: choirAh, level: -2, room: 0.65, notes: pad(chords, 3, 64, 81, 0.5) },
    harp: {
      play: harp,
      level: -5,
      room: 0.5,
      notes: figure(chords, 'b 1 2 3 4 3 2 1', 4, {
        step: 0.5,
        voices: 4,
        low: 59,
        high: 76,
        hold: 2,
        force: 0.45,
        bassNear: 52,
      }),
    },
  },
};
