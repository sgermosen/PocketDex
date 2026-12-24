/** Cozy Hollow: last light in the living room, a blanket fort, and nobody has to go to bed for five more minutes. */
import { choirOo } from '../instruments/groups.ts';
import { electricPiano, feltPiano } from '../instruments/keys.ts';
import { brushSweep, brushTap } from '../instruments/percussion.ts';
import { harp, uprightBass } from '../instruments/plucked.ts';
import { musicBox } from '../instruments/struck.ts';
import { clarinet } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { dynamics, softer } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { at, melody, bars, beat } = sheet(4);

const chords = chart(
  `Fmaj7 | Dm7 | Bbmaj7 | C9sus4 C7 | Fmaj7/A | Dm7 | Gm7 C7 | F69 |
   Bbmaj7 | Am7 | Gm7 C7 | Fmaj7 Dm7 | Bbmaj7 | Am7 Dm7 | Gm7 C7 | F69 C9sus4`,
  4,
);

const tune = melody(
  `E5:1.5 D5:.5 C5:2 | A4:1 C5 F5:1.5 E5:.5 | D5:3 C5:.5 D5 | C5:1 Bb4 G4 G4:.5 A4 |
   E5:1.5 D5:.5 C5:2 | A4:1 C5 G5:1.5 F5:.5 | D5:1 F5 E5:1.5 D5:.5 | C5:2.5 r:1.5 |`,
);
const story = melody(
  `A5:1.5 F5:.5 D5:2 | G5:1.5 E5:.5 C5:2 | F5:1 D5 E5 C5 | A4:2 C5:1 D5 |
   F5:1.5 D5:.5 C5:2 | E5:1.5 C5:.5 A4:2 | Bb4:1 F5 E5 C5 | D5:1 C5:2 r:1 |`,
  9,
);
/** The piano remembers the beginning while the clarinet takes a breath. */
const pickUp = melody('r:3 G4:.5 A4 |', 16);

const rocking = figure(chords, 'b 2 3 4 3 4 2 3', 4, {
  step: 0.5,
  voices: 4,
  low: 53,
  high: 71,
  hold: 2,
  force: 0.42,
  bassNear: 45,
});
const waves = figure(chords, 'b 1 2 3 4 5 4 3', 4, {
  step: 0.5,
  voices: 4,
  low: 57,
  high: 76,
  hold: 2,
  force: 0.5,
  bassNear: 48,
});

export const cozyHollow: Piece = {
  title: 'Five more minutes',
  key: 'F major',
  bpm: 76,
  beatsPerBar: 4,
  bars: 16,
  chords,
  phrase: 16,
  swing: 0.55,
  rubato: 0.05,
  room: { tail: 1.6, size: 0.8, damping: 3600, delay: 0.014 },
  warmth: 0.35,
  parts: {
    piano: { play: feltPiano, sings: true, level: 0, room: 0.3, notes: [...tune, ...pickUp] },
    clarinet: { play: clarinet, sings: true, level: -1, pan: 0.18, room: 0.34, notes: story },
    leftHand: {
      play: feltPiano,
      level: -6.5,
      room: 0.25,
      notes: [...softer(bars(rocking, 1, 8), 0.9), ...bars(rocking, 9, 16)],
    },
    electricPiano: {
      play: electricPiano,
      level: -11,
      room: 0.3,
      chorus: 0.3,
      notes: pad(chords, 4, 53, 70, 0.4, 0.04),
    },
    bass: {
      play: uprightBass,
      level: -6,
      room: 0.1,
      notes: bass(chords, 'r _ . 5 | r _ . a | r _ . 5 | r _ . 5', 4, 1, 38, 0.5),
    },
    brushCircles: { play: brushSweep, level: -19, room: 0.15, notes: beat('oooo', 1, 1, 16) },
    brushTaps: {
      play: brushTap,
      level: -17,
      room: 0.2,
      notes: beat('...- ...- ..-- ...-', 1, 1, 16).concat(beat('.-.-', 1, 9, 16)),
    },
  },
  wonder: {
    musicBox: {
      play: musicBox,
      sings: true,
      level: 0,
      room: 0.5,
      notes: [
        ...bars(
          figure(chords, '. . . . 1 3 4 . | . . 2 3 . . 5 .', 4, {
            step: 0.5,
            voices: 4,
            low: 76,
            high: 93,
            hold: 1,
            force: 0.45,
          }),
          1,
          15,
        ),
        ...melody('r:2 G5:.5 A5 E6:1 | D6:1 r:3 |', 7),
        ...melody('r:2 G5:.5 A5 E6:1 | D6:1 r:3 |', 15),
      ],
    },
    harp: { play: harp, level: -4, room: 0.45, notes: waves },
    choir: {
      play: choirOo,
      level: -5,
      room: 0.6,
      notes: dynamics(pad(chords, 3, 64, 79, 0.5), [
        [0, 0.7],
        [at(9), 1],
        [at(16), 0.7],
      ]),
    },
  },
};
