/** Cheer-Off: two teams, one stage, and the only way to win is to be more encouraging than the others. */
import { strings } from '../instruments/groups.ts';
import { claps, handDrum, shaker, softKick, tambourine, woodBlock } from '../instruments/percussion.ts';
import { mandolin, pizzicato, uprightBass } from '../instruments/plucked.ts';
import { glockenspiel, marimba } from '../instruments/struck.ts';
import { recorder, whistling } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { shift, touch } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { melody, bars, beat } = sheet(4);

const chords = chart(
  `D | D | G | A | D | Bm | Em7 | A |
   G | A | F#m7 | Bm | G | D/F# | Em7 | A7sus4 A |
   D | C | G | A | D | G | Em7 A | D`,
  4,
);

const chant = melody(
  `E5:.5 D5 r D5 A4:1 D5 | F#5:.5 E5 D5 E5 F#5:1 r | G5:.5 F#5 r D5 B4:1 D5 | E5:1.5 r:1.5 G4:.5 A4 |
   E5:.5 D5 r D5 A4:1 D5 | F#5:.5 A5 r F#5 D5:1 r | G5:.5 F#5 E5 D5 B4:1 E5 | C#5:1 E5 A4 r |`,
);
const chorus = melody(
  `B5:1 G5:.5 B5 D6:1 B5 | A5:1 E5:.5 A5 C#6:1 A5 | A5:.5 F#5 r F#5 C#5:1 E5 | D5:2 r:2 |
   B5:1 G5:.5 B5 D6:1 B5 | A5:1 F#5:.5 A5 D6:1 A5 | G5:.5 A5 B5 A5 G5:1 E5 | E5:2 r:1 G4:.5 A4 |`,
  9,
);
const together = melody(
  `E5:.5 D5 r D5 A4:1 D5 | E5:.5 G5 r E5 C5:1 E5 | D5:.5 G5 r B5 A5:1 G5 | E5:.5 F#5 G5 F#5 E5:1 C#5 |
   F#5:.5 A5 r A5 D6:1 A5 | B5:.5 A5 G5 F#5 D5:1 B4 | E5:.5 G5 B5 G5 E5:1 C#5 | D5:1 r:2 G4:.5 A4 |`,
  17,
);

export const cheerOff: Piece = {
  title: 'You can do it, you too',
  key: 'D major',
  bpm: 126,
  beatsPerBar: 4,
  bars: 24,
  chords,
  phrase: 16,
  swing: 0.52,
  room: { tail: 1, size: 0.6, damping: 5400, delay: 0.01 },
  warmth: 0.3,
  shine: 1,
  parts: {
    recorder: { play: recorder, sings: true, level: 0, pan: -0.1, room: 0.3, notes: [...chant, ...together] },
    whistling: { play: whistling, sings: true, level: -1, pan: 0.12, room: 0.35, notes: shift(chorus, 0, 12) },
    marimba: {
      play: marimba,
      level: -5,
      pan: 0.2,
      room: 0.22,
      notes: figure(chords, '1 3 . 4 2 . 3 4 | 1 . 3 4 . 2 3 .', 4, {
        step: 0.5,
        voices: 4,
        low: 57,
        high: 76,
        force: 0.52,
      }),
    },
    mandolin: {
      play: mandolin,
      level: -10,
      pan: -0.4,
      room: 0.2,
      notes: figure(chords, '. . 1+2+3 . . . 1+2+3 2?', 4, {
        step: 0.5,
        voices: 4,
        low: 62,
        high: 79,
        hold: 0.35,
        force: 0.5,
      }),
    },
    pizzicato: {
      play: pizzicato,
      level: -7,
      room: 0.3,
      notes: bars(
        figure(chords, '. 1+3 . 1+3 . 2+4 . 2+4?', 4, {
          step: 0.5,
          voices: 4,
          low: 57,
          high: 74,
          hold: 0.3,
          force: 0.5,
        }),
        9,
        24,
      ),
    },
    strings: { play: strings, level: -10, room: 0.4, notes: bars(pad(chords, 3, 62, 78, 0.55), 9, 24) },
    bass: {
      play: uprightBass,
      level: -4,
      room: 0.05,
      notes: touch(bass(chords, 'r . r 5 . r 5 a | r . . r 5 . r .', 4, 0.5, 39, 0.62), 0.85),
    },
    kick: { play: softKick, level: -7, room: 0.05, notes: beat('x..o x... x..o x.o.', 0.5, 1, 24) },
    claps: {
      play: claps,
      level: -11,
      room: 0.3,
      notes: beat('.x.x', 1, 1, 24).concat(beat('........ ......xx', 0.5, 1, 24)),
    },
    handDrum: { play: handDrum, level: -12, room: 0.2, notes: beat('o.-oo.-o o.-oo-oo', 0.5, 1, 24, 50) },
    shaker: { play: shaker, level: -18, room: 0.1, notes: beat('o-x-o-x-', 0.5, 1, 24) },
    tambourine: { play: tambourine, level: -18, room: 0.2, notes: beat('..o...o.', 0.5, 9, 24) },
    woodBlock: { play: woodBlock, level: -17, pan: 0.3, room: 0.25, notes: beat('...o..-. ........', 0.5, 1, 24, 81) },
    glockenspiel: {
      play: glockenspiel,
      level: -13,
      pan: 0.35,
      room: 0.4,
      notes: bars(
        figure(chords, '3 . . . 4 . . .', 4, { step: 0.5, voices: 4, low: 79, high: 95, force: 0.45 }),
        9,
        24,
      ),
    },
  },
};
