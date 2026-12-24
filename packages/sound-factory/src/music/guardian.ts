/** A guardian: something very large that has been kind for a very long time. Awe first, then warmth. */
import { choirAh, choirOo, softViolins, strings } from '../instruments/groups.ts';
import { softKick } from '../instruments/percussion.ts';
import { harp, pizzicato, uprightBass } from '../instruments/plucked.ts';
import { handbell, marimba, timpani } from '../instruments/struck.ts';
import { clarinet, flute } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import type { Note } from '../score/notes.ts';
import { dynamics, softer } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { at, melody, bars, beat } = sheet(4);

const chords = chart(
  `Dsus2 | Dm | Bbmaj7 | C | Dsus2 | Dm | Bbmaj7 | C |
   Gm7 | Am7 | Bbmaj7 | C7sus4 C | Fmaj7 | C/E | Dm7 | Bbmaj7 |
   Gm7 | Fmaj7/A | Bbmaj7 | C7sus4 C`,
  4,
);

/** The melody of the game, twice as slow, as if the hills were humming it. */
const giant = melody(`E5:3 D5:1 | A4:4 | F5:3 D5:1 | E5:2 G4:1 A4 | E5:3 D5:1 | F5:4 | D5:1 F5 A5:2 | G5:2 r:2 |`);
const kindness = melody(
  `Bb4:1 D5 G5:2 | E5:1 G5 A5:2 | A5:2 F5:1 D5 | F5:2 E5:1 C5 | A5:3 G5:1 | G5:2 E5 | F5:1.5 E5:.5 D5:1 A4 | D5:3 r:1 |
   G5:2 F5:1 D5 | C5:1 E5 A5:2 | A5:1 F5 D5 F5 | F5:2 E5:1 G4:.5 A4 |`,
  9,
);
const answer = melody('A4:4 | A4:3 F4:1 | F4:2 D4 | G4:2 E4 | A4:4 | A4:2 D5 | F4:2 A4 | E4:2 G4 |', 1).concat(
  melody('r:4 | r:4 | r:4 | r:4 | C5:2 E5 | C5:2 G4 | A4:2 F4 | F4:2 A4 | D5:2 Bb4 | A4:2 C5 | F4:2 A4 | C5:2 G4 |', 9),
);

const steps: Note[] = figure(chords, 'b . 1 b . 2 b 1 | b . 1 b . 3 2 1', 4, {
  step: 0.5,
  voices: 3,
  low: 53,
  high: 67,
  force: 0.5,
  bassNear: 50,
});

export const guardian: Piece = {
  title: 'Older than the hills',
  key: 'D minor, home in F major',
  bpm: 96,
  beatsPerBar: 4,
  bars: 20,
  chords,
  phrase: 16,
  rubato: 0.04,
  room: { tail: 3, size: 1.3, damping: 3900, delay: 0.03 },
  warmth: 0.35,
  parts: {
    violins: { play: softViolins, sings: true, level: 0, pan: 0.05, room: 0.45, notes: kindness },
    clarinet: { play: clarinet, sings: true, level: -1, pan: -0.2, room: 0.45, notes: giant },
    flute: { play: flute, sings: true, level: -6, pan: 0.2, room: 0.5, notes: softer(bars(giant, 1, 7), 0.8) },
    lowStrings: {
      play: strings,
      level: -3,
      room: 0.4,
      notes: dynamics(pad(chords, 4, 48, 69, 0.55), [
        [0, 0.6],
        [at(8), 0.9],
        [at(13), 1.1],
        [at(20), 0.8],
      ]),
    },
    innerVoice: { play: choirOo, level: -5, room: 0.6, notes: answer },
    choir: { play: choirAh, level: -8, room: 0.65, notes: bars(pad(chords, 3, 62, 77, 0.55), 13, 20) },
    marimba: { play: marimba, level: -6, room: 0.3, notes: steps },
    pizzicato: {
      play: pizzicato,
      level: -9,
      room: 0.35,
      notes: bars(
        figure(chords, '. . 2 . . 3 . .', 4, { step: 0.5, voices: 3, low: 60, high: 74, hold: 0.4, force: 0.5 }),
        9,
        20,
      ),
    },
    harp: {
      play: harp,
      level: -8,
      room: 0.45,
      notes: bars(
        figure(chords, 'b 1 2 3 4 5 4 3', 4, {
          step: 0.5,
          voices: 4,
          low: 57,
          high: 76,
          hold: 2,
          force: 0.5,
          bassNear: 48,
        }),
        13,
        20,
      ),
    },
    bass: { play: uprightBass, level: -5, room: 0.12, notes: bass(chords, 'r _ _ 5 | r _ _ a', 4, 1, 38, 0.6) },
    timpani: {
      play: timpani,
      level: -9,
      room: 0.4,
      notes: melody(
        'D3:3 A2:1 | D3:4 | Bb2:3.5 Bb2:.5 | C3:2 C3:1 G2 | D3:3 A2:1 | D3:4 | Bb2:4 | C3:1.5 C3:.5 C3:1 C3 | G2:4 | A2:4 | Bb2:4 | C3:2 C3:.5 C3 C3 C3 | F3:3 C3:1 | C3:4 | D3:3 A2:1 | Bb2:3 r:1 | G2:4 | A2:4 | Bb2:4 | C3:2 C3:1 G2 |',
      ),
    },
    heartbeat: { play: softKick, level: -12, room: 0.2, notes: beat('x-..x-..', 0.5, 1, 20) },
    bell: {
      play: handbell,
      level: -14,
      pan: 0.4,
      room: 0.7,
      notes: melody(
        'A5:4 | r:4 | r:4 | r:4 | A5:4 | r:4 | r:4 | r:4 | D5:4 | r:4 | r:4 | r:4 | C6:4 | r:4 | r:4 | r:4 | D5:4 |',
      ),
    },
  },
};
