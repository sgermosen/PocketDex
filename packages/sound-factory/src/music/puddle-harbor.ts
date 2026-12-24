/** Puddle Harbor: paper boats leave at every tide. A shanty for people whose sea is as deep as a boot. */
import { choirOo } from '../instruments/groups.ts';
import { claps, handDrum } from '../instruments/percussion.ts';
import { guitar, harp, mandolin, uprightBass } from '../instruments/plucked.ts';
import { glass, handbell } from '../instruments/struck.ts';
import { concertina, whistling } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { shift } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

// a beat is an eighth note here, six in a bar
const { melody, bars, beat } = sheet(6);

const chords = chart(
  `D | D | C | G | D | Bm | Em7 A7 | D |
   D | D/F# | G | A7sus4 | D | C | G A7 | D |
   G | D/F# | Em7 | A7sus4 A7 | G | D/F# | C | A7sus4 A7 |
   D | G | D | A | D | C | Em7 A7 | D`,
  6,
);

const verse = melody(
  `E5:2 D5:1 A4:2 D5:1 | F#5:2 E5:1 D5:2 A4:1 | C5:2 E5:1 G5:2 E5:1 | D5:3 B4:1 G4 A4 |
   E5:2 D5:1 A4:2 D5:1 | F#5:2 D5:1 B4:2 D5:1 | E5:1 F#5 G5 E5:2 C#5:1 | D5:4 G4:1 A4 |
   E5:2 D5:1 F#5:2 A5:1 | A5:2 F#5:1 D5:3 | G5:2 F#5:1 D5:2 B4:1 | E5:3 D5:1 E5 F#5 |
   A5:2 F#5:1 D5:2 A4:1 | G5:2 E5:1 C5:2 E5:1 | D5:1 B4 D5 C#5:2 E5:1 | D5:3 r:3 |`,
);
const horizon = melody(
  `B5:3 G5:2 D5:1 | A5:3 F#5:2 D5:1 | G5:2 F#5:1 E5:2 B4:1 | D5:3 C#5 |
   B5:3 D6:2 B5:1 | A5:2 F#5:1 D5:3 | E5:2 G5:1 E5:2 C5:1 | D5:3 C#5:1 G4 A4 |`,
  17,
);
const homeward = melody(
  `E5:2 D5:1 A4:2 D5:1 | G5:2 F#5:1 D5:2 B4:1 | F#5:2 A5:1 F#5:2 D5:1 | E5:3 C#5:1 D5 E5 |
   F#5:2 D5:1 A4:2 D5:1 | E5:2 C5:1 G4:2 C5:1 | B4:1 D5 G5 E5:2 C#5:1 | D5:4 G4:1 A4 |`,
  25,
);

const waves = figure(chords, 'b 1 2 3 4 5 | b 2 3 4 5 4', 6, {
  step: 1,
  voices: 4,
  low: 57,
  high: 76,
  hold: 5,
  force: 0.5,
  bassNear: 50,
});

export const puddleHarbor: Piece = {
  title: 'As deep as a boot',
  key: 'D major with a C from the sea',
  bpm: 216,
  beatsPerBar: 6,
  bars: 32,
  chords,
  phrase: 48,
  rubato: 0.08,
  room: { tail: 1.4, size: 0.75, damping: 4600, delay: 0.012 },
  warmth: 0.3,
  parts: {
    concertina: { play: concertina, sings: true, level: 0, pan: -0.12, room: 0.3, notes: [...verse, ...homeward] },
    whistling: { play: whistling, sings: true, level: -1.5, pan: 0.15, room: 0.4, notes: shift(horizon, 0, 12) },
    guitar: {
      play: guitar,
      level: -5,
      pan: 0.3,
      room: 0.2,
      notes: figure(chords, 'b 2? 3 4! 3? 2 | b 2? 4 3! 4? 2', 6, {
        step: 1,
        voices: 4,
        low: 55,
        high: 72,
        hold: 3,
        force: 0.5,
        bassNear: 45,
      }),
    },
    mandolin: {
      play: mandolin,
      level: -10,
      pan: -0.4,
      room: 0.25,
      notes: bars(
        figure(chords, '. . 2+3+4 . . 2+3+4', 6, { step: 1, voices: 4, low: 62, high: 79, hold: 0.7, force: 0.45 }),
        9,
        32,
      ),
    },
    bass: {
      play: uprightBass,
      level: -6,
      room: 0.08,
      notes: bass(chords, 'r _ . 5 _ . | r _ . 5 . a', 6, 1, 38, 0.55),
    },
    handDrum: { play: handDrum, level: -14, room: 0.2, notes: beat('x.-o.- x.-o-o', 1, 9, 32, 45) },
    claps: { play: claps, level: -18, room: 0.35, notes: beat('...o.. ...o.o', 1, 17, 24) },
    bell: {
      play: handbell,
      level: -15,
      pan: 0.5,
      room: 0.7,
      notes: melody('r:6 | r:3 A5:3 | r:6 | r:6 |', 1).concat(melody('r:6 | r:3 A5:3 | r:6 |', 17)),
    },
  },
  wonder: {
    glass: {
      play: glass,
      level: 0,
      room: 0.55,
      notes: figure(chords, '1 . 3 . 4 . | . 2 . 5 . 4', 6, { step: 1, voices: 4, low: 74, high: 92, force: 0.48 }),
    },
    harp: { play: harp, level: -3, room: 0.45, notes: waves },
    choir: { play: choirOo, level: -4, room: 0.6, notes: pad(chords, 3, 62, 78, 0.5) },
  },
};
