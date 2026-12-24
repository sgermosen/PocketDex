/** The campfire: a guitar, somebody hums, somebody else whistles, and the marshmallow is on fire again. */
import { humming } from '../instruments/groups.ts';
import { fingerSnap, handDrum } from '../instruments/percussion.ts';
import { guitar, uprightBass } from '../instruments/plucked.ts';
import { kalimba } from '../instruments/struck.ts';
import { concertina, whistling } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { dynamics, shift } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { at, melody, bars, beat } = sheet(4);

const chords = chart(
  `G | Em7 | Cadd9 | G/B D7sus4 | G | Em7 | Am7 D7 | G |
   Cadd9 | G/B | Am7 | Em7 | Cadd9 | G/B Em7 | Am7 | D7sus4 D7`,
  4,
);

const hum = melody(
  `E4:1.5 D4:.5 B3:1 G3 | B3:1 D4 G4:1.5 E4:.5 | E4:2 D4:1 C4 | B3:1 A3 G3:.5 A3 G3 A3 |
   E4:1.5 D4:.5 B3:1 G3 | B3:1 D4 G4:1.5 B4:.5 | A4:1 G4:.5 E4 F#4:1 D4 | G4:2.5 r:1.5 |`,
);
const whistle = melody(
  `G5:1.5 E5:.5 D5:1 C5 | B4:1 D5 G5:2 | E5:1.5 D5:.5 C5:1 A4 | B4:2 E5:1 G5 |
   E5:1 G5 D5 C5 | B4:1 D5 G5:1.5 E5:.5 | C5:1 E5 D5 C5 | A4:2.5 r:.5 G4 A4 |`,
  9,
);

export const campfire: Piece = {
  title: 'One more marshmallow',
  key: 'G major',
  bpm: 76,
  beatsPerBar: 4,
  bars: 16,
  chords,
  phrase: 16,
  swing: 0.54,
  rubato: 0.04,
  room: { tail: 0.9, size: 0.6, damping: 3200, delay: 0.01 },
  warmth: 0.35,
  shine: 1.5,
  parts: {
    humming: { play: humming, sings: true, level: 0, room: 0.35, notes: shift(hum, 0, 12) },
    whistling: { play: whistling, sings: true, level: -1.5, pan: -0.15, room: 0.4, notes: shift(whistle, 0, 12) },
    guitar: {
      play: guitar,
      level: -1,
      room: 0.2,
      width: 1.2,
      notes: figure(chords, 'b 2 4 3 f? 2 4 3', 4, {
        step: 0.5,
        voices: 4,
        low: 55,
        high: 71,
        hold: 2,
        force: 0.5,
        bassNear: 45,
      }),
    },
    concertina: {
      play: concertina,
      level: -11,
      pan: 0.3,
      room: 0.35,
      notes: dynamics(bars(pad(chords, 3, 59, 74, 0.4), 9, 16), [
        [at(9), 0.6],
        [at(13), 1],
        [at(16), 0.7],
      ]),
    },
    kalimba: {
      play: kalimba,
      level: -10,
      pan: 0.35,
      room: 0.35,
      notes: figure(chords, '. . . . . 3 4 . | . . . 4 . . . .', 4, {
        step: 0.5,
        voices: 4,
        low: 69,
        high: 86,
        force: 0.42,
      }),
    },
    bass: {
      play: uprightBass,
      level: -7,
      room: 0.08,
      notes: bars(bass(chords, 'r _ . 5 | r _ . a', 4, 1, 38, 0.5), 5, 16),
    },
    handDrum: { play: handDrum, level: -15, room: 0.2, notes: beat('x..-..o.', 0.5, 9, 16, 45) },
    snap: { play: fingerSnap, level: -20, pan: -0.4, room: 0.3, notes: beat('.o.o', 1, 9, 16) },
  },
};
