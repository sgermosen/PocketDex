/** The lullaby: for the last minute of the day. The game goes to sleep first, so that nobody feels sent away. */
import { humming, strings } from '../instruments/groups.ts';
import { feltPiano } from '../instruments/keys.ts';
import { harp } from '../instruments/plucked.ts';
import { musicBox } from '../instruments/struck.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { shift, softer } from '../score/notes.ts';
import { figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';

const { melody, bars } = sheet(3);

const chords = chart(
  `Fmaj7 | C/E | Dm7 | C | Fmaj7/A | Bbmaj7 | C7sus4 | C7 |
   Bbmaj7 | Fmaj7/A | Gm7 | C7 | Dm7 | Bbmaj7 | C7sus4:2 C7:1 | F6`,
  3,
);

const cradle = melody(
  `E5:2 D5:1 | C5:2 G4:1 | A4:1.5 C5:.5 D5:1 | C5:2 G4:.5 A4 | E5:2 C5:1 | D5:2 F5:1 | D5:1.5 C5:.5 Bb4:1 | C5:2 r:1 |
   F5:2 D5:1 | E5:2 C5:1 | D5:1.5 C5:.5 Bb4:1 | G4:3 | A4:1 D5 F5 | D5:2 F5:1 | D5:1.5 C5:.5 Bb4:1 | A4:2 G4:.5 A4 |`,
);

export const lullaby: Piece = {
  title: 'The game goes to sleep first',
  key: 'F major',
  bpm: 63,
  beatsPerBar: 3,
  bars: 16,
  chords,
  phrase: 12,
  rubato: 0.1,
  room: { tail: 2.4, size: 0.9, damping: 3000, delay: 0.02 },
  warmth: 0.3,
  shine: -2,
  parts: {
    musicBox: { play: musicBox, sings: true, level: 0, room: 0.4, notes: softer(shift(cradle, 0, 12), 0.75) },
    humming: { play: humming, level: -5, room: 0.5, notes: pad(chords, 3, 57, 73, 0.4) },
    piano: {
      play: feltPiano,
      level: -7,
      room: 0.35,
      notes: figure(chords, 'b . 2 . 3 .', 3, {
        step: 0.5,
        voices: 3,
        low: 55,
        high: 70,
        hold: 2,
        force: 0.34,
        bassNear: 43,
      }),
    },
    harp: {
      play: harp,
      level: -9,
      room: 0.45,
      notes: bars(
        figure(chords, '. 1 . 2 . 3', 3, { step: 0.5, voices: 3, low: 60, high: 76, hold: 2, force: 0.38 }),
        9,
        16,
      ),
    },
    strings: { play: strings, level: -12, room: 0.55, notes: bars(pad(chords, 3, 55, 71, 0.38), 9, 16) },
  },
};
