/** Backyard Wilds: the garden as an ant sees it. A small parade marches through the grass and does not know the way. */
import { strings } from '../instruments/groups.ts';
import { shaker, woodBlock } from '../instruments/percussion.ts';
import { harp, pizzicato, ukulele, uprightBass } from '../instruments/plucked.ts';
import { glockenspiel, marimba } from '../instruments/struck.ts';
import { clarinet, flute, ocarina } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { again, touch } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { melody, bars, beat } = sheet(4);

const chords = chart(
  `G | Em7 | Cmaj7 | D7sus4 D7 | G/B | Em7 | Am7 D7 | G6 |
   C6 | Bm7 | Am7 | G | C6 | Bm7 Em7 | Am7 | D7sus4 D7 |
   G | Em7 | Cmaj7 | D7 | G/B | C6 | Am7 D7 | G6`,
  4,
);

const parade = melody(
  `E5:1 D5:.5 B4 G4:1 r:.5 B4:.5 | D5:.5 E5 G5:1 E5 r:.5 D5:.5 | E5:.5 G5 E5 C5 B4:1 r:1 | A4:1 C5:.5 B4 A4:1 G4:.5 A4 |
   E5:1 D5:.5 B4 D5:1 r:.5 D5:.5 | G5:.5 F#5 E5 D5 E5:1 B4:1 | C5:1 E5:.5 C5 A4:1 F#4 | G4:1.5 r:2.5 |`,
);
const leaf = melody(
  `G5:1.5 E5:.5 C5:1 E5 | F#5:1.5 D5:.5 B4:2 | E5:1.5 C5:.5 A4:1 C5 | D5:1 B4 G4 r |
   E5:.5 G5 B5:1 A5:.5 G5 E5:1 | D5:.5 F#5 A5:1 G5:.5 F#5 E5:1 | C5:.5 E5 G5:1 E5:.5 C5 A4:1 | D5:2 r:1 G4:.5 A4 |`,
  9,
);
const paradeHome = melody(
  `E5:1 D5:.5 B4 G4:1 r:.5 B4:.5 | D5:.5 E5 G5:1 B5 r:.5 A5:.5 | G5:.5 E5 G5 A5 G5:1 E5 | F#5:1 E5:.5 D5 C5:1 A4 |
   B4:.5 D5 G5:1 F#5:.5 D5 B4:1 | E5:.5 G5 C5:1 E5:.5 D5 C5:1 | C5:.5 D5 E5:1 D5:.5 C5 A4:1 | B4:1 G4 r G4:.5 A4 |`,
  17,
);
const friend = melody(
  `E5:1.5 C5:.5 G4:1 C5 | D5:1.5 B4:.5 F#4:2 | C5:1.5 A4:.5 E4:1 A4 | B4:1 G4 D4 r |
   C5:.5 E5 G5:1 F#5:.5 E5 C5:1 | B4:.5 D5 F#5:1 E5:.5 D5 B4:1 | A4:.5 C5 E5:1 C5:.5 A4 E4:1 | A4:2 r:2 |`,
  9,
);

const steps = figure(chords, '1 3 2 3 1 4 2 3', 4, { step: 0.5, voices: 4, low: 55, high: 73, force: 0.45 });
const tiptoe = figure(chords, 'b . 2+3 . f . 2+3 2? | b . 2+3 . f 2? 2+3 .', 4, {
  step: 0.5,
  voices: 3,
  low: 58,
  high: 74,
  hold: 0.4,
  force: 0.5,
  bassNear: 47,
});

/** Birds never sing the same thing twice in a row. */
const birds = [
  ...melody('r:1.5 D6:.25 E6 G6:.5 r:1.5 | r:4 | r:2.5 G6:.25 E6 D6:.5 r:.5 | r:4 |', 1),
  ...melody('r:2 B5:.25 D6 E6 D6 r:1 | r:4 | r:3 A6:.25 G6 E6:.5 | r:1.5 G6:.25 A6 B6:.5 r:1.5 |', 5),
  ...melody('r:3 G6:.25 A6 G6:.5 | r:4 | r:2.5 E6:.25 G6 A6:.5 r:.5 | r:3 D6:.25 G6 B6:.5 |', 9),
  ...melody('r:4 | r:3 B6:.25 A6 F#6:.5 | r:3 A6:.25 G6 E6:.5 | r:2.5 E6:.25 G6 A6:1 |', 13),
  ...melody('r:2.5 D6:.25 E6 G6:.5 r:.5 | r:4 | r:3 G6:.25 E6 D6:.5 | r:3 A6:.25 F#6 D6:.5 |', 17),
  ...melody('r:3 D6:.25 E6 G6:.5 | r:4 | r:4 | r:1.5 B5:.25 D6 G6:.5 B6:1 r:.5 |', 21),
];

export const backyardWilds: Piece = {
  title: 'The way is this way',
  key: 'G major',
  bpm: 104,
  beatsPerBar: 4,
  bars: 24,
  chords,
  phrase: 16,
  swing: 0.53,
  room: { tail: 1.1, size: 0.6, damping: 5200, delay: 0.01 },
  warmth: 0.2,
  parts: {
    ocarina: {
      play: ocarina,
      sings: true,
      level: 0,
      pan: -0.1,
      room: 0.34,
      notes: [...parade, ...leaf, ...paradeHome],
    },
    clarinet: { play: clarinet, sings: true, level: -5, pan: 0.3, room: 0.3, notes: friend },
    marimba: { play: marimba, level: -6, room: 0.25, notes: steps },
    pizzicato: { play: pizzicato, level: -6, room: 0.35, notes: tiptoe },
    ukulele: {
      play: ukulele,
      level: -9,
      pan: -0.35,
      room: 0.2,
      notes: bars(
        figure(chords, '. . 1+2+3+4 . . 4? 1+2+3+4 .', 4, {
          step: 0.5,
          voices: 4,
          low: 60,
          high: 76,
          hold: 0.45,
          force: 0.45,
        }),
        9,
        24,
      ),
    },
    bass: {
      play: uprightBass,
      level: -6,
      room: 0.08,
      notes: touch(bass(chords, 'r . 5 . | r . 5 a', 4, 1, 40, 0.55), 0.8),
    },
    shaker: { play: shaker, level: -19, room: 0.15, notes: beat('o-o- o-oo', 0.5, 1, 24) },
    woodBlock: {
      play: woodBlock,
      level: -17,
      room: 0.3,
      notes: again(beat('...x..-. ........', 0.5, 1, 4, 81), 6, 16),
    },
  },
  wonder: {
    birds: { play: flute, level: -2, pan: 0.35, room: 0.55, notes: birds },
    harp: {
      play: harp,
      level: -2,
      room: 0.45,
      notes: figure(chords, 'b 1 2 3 4 5 6 5 | b 2 3 4 5 6 7 5', 4, {
        step: 0.5,
        voices: 4,
        low: 59,
        high: 77,
        hold: 1.6,
        force: 0.5,
        bassNear: 50,
      }),
    },
    glockenspiel: {
      play: glockenspiel,
      level: -8,
      pan: -0.3,
      room: 0.5,
      notes: figure(chords, '. . . 3 . . 5 . | . 2 . . . 4 . .', 4, {
        step: 0.5,
        voices: 3,
        low: 79,
        high: 95,
        force: 0.4,
      }),
    },
    strings: { play: strings, level: -6, room: 0.5, notes: pad(chords, 3, 66, 81, 0.5) },
  },
};
