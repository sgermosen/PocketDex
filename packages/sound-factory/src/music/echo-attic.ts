/** Echo Attic: a mixtape in a shoe box under the roof. It plays a little slower than it used to. */
import { choirAh } from '../instruments/groups.ts';
import { electricPiano, feltPiano } from '../instruments/keys.ts';
import { brushTap, fingerSnap, shaker, softKick, vinyl } from '../instruments/percussion.ts';
import { guitar, uprightBass } from '../instruments/plucked.ts';
import { kalimba, musicBox, vibraphone } from '../instruments/struck.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { at, melody, bars, beat } = sheet(4);

const chords = chart(
  `Em9 | Am7 | D9sus4 | Gmaj9 | Cmaj9 | Bm7 | Am7 | D9sus4 |
   Cmaj9 | Bm7 Em7 | Am7 | Gmaj9 | Cmaj9 | Bm7 Em7 | Am7 | D9sus4`,
  4,
);

const tape = melody(
  `E5:1 D5:.5 B4:1 r:1.5 | r:1 C5:.5 E5 D5:.5 C5:1 A4:.5 | G4:1 A4 r:2 | r:1 B4:.5 D5 F#5:1 G4:.5 A4 |
   E5:1 D5:.5 B4:1 G4:.5 r:1 | r:.5 A4 D5:1 F#5:.5 E5 D5:1 | C5:.5 B4 G4:1 E4 r | r:2 D5:.5 E5 G5:1 |
   B5:1 G5:.5 E5:1 D5:.5 r:1 | F#5:.5 D5 B4:1 E5 r | r:.5 E5 G5:1 E5:.5 D5 C5:1 | D5:1.5 r:2.5 |
   r:1 G4:.5 A4 E5:1 D5 | F#5:.5 E5 D5:1 B4 r | C5:.5 B4 A4 G4 E4:1 G4 | A4:1.5 r:1.5 G4:.5 A4 |`,
);
const remember = melody('r:4 | r:4 | r:2.5 D5:.5 G5 A5 | r:4 | r:4 | r:4 | r:3 G5:.5 E5 | D5:1.5 r:2.5 |', 1).concat(
  melody('r:4 | r:3 G5:.5 F#5 | E5:.5 r:3.5 | r:2 F#5:.5 A5 B5:1 | r:4 | r:3 B4:.5 D5 | r:4 | r:2 E5:1 r:1 |', 9),
);

export const echoAttic: Piece = {
  title: 'Side B',
  key: 'E minor and G major',
  bpm: 72,
  beatsPerBar: 4,
  bars: 16,
  chords,
  phrase: 16,
  swing: 0.59,
  room: { tail: 1.3, size: 0.7, damping: 3000, delay: 0.012 },
  echo: { beats: 0.75, feedback: 0.42 },
  warmth: 0.55,
  wobble: [9, 3],
  shine: -2,
  parts: {
    kalimba: { play: kalimba, sings: true, level: 0, pan: 0.1, room: 0.3, echo: 0.22, notes: tape },
    electricPiano: {
      play: electricPiano,
      level: -4,
      room: 0.25,
      chorus: 0.45,
      notes: figure(chords, '1+2+3+4 . . . . 2?+3? . 1? | 1+2+3+4 . . 3? . . 2?+4? .', 4, {
        step: 0.5,
        voices: 4,
        low: 54,
        high: 72,
        hold: 2.6,
        force: 0.48,
      }),
    },
    piano: { play: feltPiano, level: -9, pan: -0.25, room: 0.4, echo: 0.3, notes: remember },
    guitar: {
      play: guitar,
      level: -11,
      pan: 0.4,
      room: 0.25,
      notes: bars(
        figure(chords, '. . 2 3 . 4 . 3', 4, { step: 0.5, voices: 4, low: 57, high: 74, hold: 1.2, force: 0.42 }),
        9,
        16,
      ),
    },
    bass: {
      play: uprightBass,
      level: -4,
      room: 0.05,
      notes: bass(chords, 'r _ . . r . 5 . | r _ . . 5 . . a', 4, 0.5, 38, 0.56),
    },
    kick: { play: softKick, level: -9, room: 0.04, notes: beat('x....o.. | x.....-.', 0.5, 1, 16) },
    brush: { play: brushTap, level: -11, room: 0.18, notes: beat('..o...o. | ..o...o-', 0.5, 1, 16) },
    snap: { play: fingerSnap, level: -21, room: 0.35, notes: beat('...o', 1, 9, 16) },
    shaker: { play: shaker, level: -21, room: 0.1, notes: beat('o-o-o-o-', 0.5, 1, 16) },
    vinyl: { play: vinyl, level: -26, room: 0, notes: [{ at: 0, length: at(17), midi: 60, force: 0.6 }] },
  },
  wonder: {
    musicBox: {
      play: musicBox,
      level: 0,
      room: 0.4,
      echo: 0.4,
      notes: figure(chords, '. . 3 . 4 . . 2 | . 1 . . 5 . 3 .', 4, {
        step: 0.5,
        voices: 4,
        low: 74,
        high: 91,
        hold: 1,
        force: 0.48,
      }),
    },
    vibraphone: { play: vibraphone, level: -3, room: 0.4, notes: pad(chords, 3, 62, 79, 0.45, 0.25) },
    choir: { play: choirAh, level: -4, room: 0.6, notes: pad(chords, 3, 64, 79, 0.48) },
  },
};
