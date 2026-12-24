/** Festival: lanterns in every window. It fits all twelve festivals because it is about coming together, not about a date. */
import { softViolins, strings } from '../instruments/groups.ts';
import { claps, handDrum, shaker, tambourine } from '../instruments/percussion.ts';
import { guitar, mandolin, uprightBass } from '../instruments/plucked.ts';
import { glockenspiel, handbell, marimba } from '../instruments/struck.ts';
import { flute, recorder } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { shift, touch } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { melody, bars, beat } = sheet(4);

const chords = chart(
  `G | D/F# | Em7 | C | G | D/F# | C | D7sus4 D |
   C | G/B | Am7 | D | C | Bm7 Em7 | Am7 | D7sus4 D |
   G | D/F# | Em7 | C | G/B | C | Am7 D | G`,
  4,
);

const lanterns = melody(
  `E5:1 D5:.5 B4 D5:1 G5 | F#5:.5 E5 D5:1 A4 D5 | E5:.5 F#5 G5:1 E5 B4 | C5:1 E5 G5:.5 E5 G4 A4 |
   E5:1 D5:.5 B4 D5:1 G5 | A5:.5 G5 F#5:1 D5 F#5 | E5:.5 G5 E5 D5 C5:1 E5 | D5:2 r:1 G4:.5 A4 |`,
);
const dance = melody(
  `G5:.5 E5 C5:1 G5:.5 E5 C5:1 | D5:.5 G5 B5:1 A5:.5 G5 D5:1 | E5:.5 C5 A4:1 E5:.5 C5 A4:1 | F#5:.5 A5 F#5 E5 D5:1 r |
   G5:.5 E5 C5:1 G5:.5 A5 G5:1 | F#5:.5 D5 B4:1 G5:.5 F#5 E5:1 | C5:.5 D5 E5 G5 A5:1 G5 | D5:2 r:1 G4:.5 A4 |`,
  9,
);
const everybody = melody(
  `E5:1 D5:.5 B4 D5:1 G5 | F#5:.5 E5 D5:1 A4 F#5 | G5:.5 F#5 E5:1 G5 B5 | A5:.5 G5 E5:1 C5:.5 E5 G5:1 |
   B5:1 A5:.5 G5 D5:1 G5 | E5:.5 G5 A5:1 G5 E5 | C5:.5 E5 G5 E5 F#5:1 A5 | G5:2 r:1 G4:.5 A4 |`,
  17,
);

export const festival: Piece = {
  title: 'Lanterns in every window',
  key: 'G major',
  bpm: 118,
  beatsPerBar: 4,
  bars: 24,
  chords,
  phrase: 16,
  swing: 0.53,
  room: { tail: 1.4, size: 0.8, damping: 5200, delay: 0.014 },
  warmth: 0.3,
  shine: 1,
  parts: {
    flute: { play: flute, sings: true, level: 0, pan: -0.12, room: 0.34, notes: [...lanterns, ...everybody] },
    violins: { play: softViolins, sings: true, level: -1, pan: 0.15, room: 0.35, notes: [...dance, ...everybody] },
    recorder: { play: recorder, sings: true, level: -6, pan: 0.3, room: 0.3, notes: bars(dance, 13, 16) },
    marimba: {
      play: marimba,
      level: -6,
      room: 0.25,
      notes: figure(chords, '1 3 4 3 2 3 4 3', 4, { step: 0.5, voices: 4, low: 57, high: 74, force: 0.48 }),
    },
    guitar: {
      play: guitar,
      level: -7,
      pan: -0.35,
      room: 0.2,
      notes: figure(chords, '1+2+3+4 . 3+4? . 1+2+3+4? . 2+3+4 3+4?', 4, {
        step: 0.5,
        voices: 4,
        low: 55,
        high: 71,
        hold: 0.7,
        force: 0.48,
      }),
    },
    mandolin: {
      play: mandolin,
      level: -9,
      pan: 0.4,
      room: 0.22,
      notes: bars(
        figure(chords, '. 4 3 4 . 4 3 4', 4, { step: 0.5, voices: 4, low: 64, high: 81, hold: 0.45, force: 0.46 }),
        9,
        24,
      ),
    },
    strings: { play: strings, level: -10, room: 0.45, notes: pad(chords, 3, 59, 76, 0.5) },
    bass: {
      play: uprightBass,
      level: -5,
      room: 0.06,
      notes: touch(bass(chords, 'r . r 5 | r . 5 a', 4, 1, 40, 0.6), 0.85),
    },
    handDrum: { play: handDrum, level: -10, room: 0.2, notes: beat('x.-ox.o- x.-oo-oo', 0.5, 1, 24, 48) },
    claps: { play: claps, level: -14, room: 0.35, notes: beat('.o.o .o.x', 1, 9, 24) },
    tambourine: { play: tambourine, level: -19, room: 0.25, notes: beat('-.x.-.x-', 0.5, 1, 24) },
    shaker: { play: shaker, level: -20, room: 0.1, notes: beat('o-o-o-o-', 0.5, 1, 24) },
    bells: {
      play: handbell,
      level: -13,
      room: 0.55,
      notes: bars(figure(chords, '3 . 4 .', 4, { step: 1, voices: 4, low: 71, high: 86, force: 0.45 }), 17, 24),
    },
    glockenspiel: { play: glockenspiel, level: -13, pan: -0.3, room: 0.45, notes: shift(bars(dance, 9, 12), 0, 12) },
  },
};
