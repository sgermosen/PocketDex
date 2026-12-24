/** Title music: a music box opens, the orchestra comes in on tiptoe, and at the end everybody carries the box home. */
import { choirOo, softViolins, strings } from '../instruments/groups.ts';
import { feltPiano } from '../instruments/keys.ts';
import { triangle } from '../instruments/percussion.ts';
import { harp, uprightBass } from '../instruments/plucked.ts';
import { celesta, musicBox } from '../instruments/struck.ts';
import { clarinet, flute } from '../instruments/winds.ts';
import type { Piece } from '../mix/piece.ts';
import { chart } from '../score/chords.ts';
import { dynamics, shift, softer } from '../score/notes.ts';
import { bass, figure, pad } from '../score/patterns.ts';
import { sheet } from '../score/sheet.ts';
import { THEME_ASK, THEME_CHORDS, THEME_CLIMB, THEME_HOME, THEME_MIDDLE } from './theme.ts';

const { at, melody, bars, beat } = sheet(3);
const { ask, climb, middle, home } = THEME_CHORDS;
const chords = chart([ask, climb, middle, home].join(' | '), 3);

const waltz = figure(chords, 'b 2 3 4 3 2', 3, {
  step: 0.5,
  voices: 4,
  low: 55,
  high: 74,
  hold: 1.4,
  force: 0.46,
  bassNear: 47,
});
const waltzFull = figure(chords, 'b 1+3 4 2 4 3', 3, {
  step: 0.5,
  voices: 4,
  low: 55,
  high: 76,
  hold: 1.4,
  force: 0.5,
  bassNear: 45,
});
const waves = figure(chords, 'b 1 2 3 4 5', 3, {
  step: 0.5,
  voices: 4,
  low: 57,
  high: 77,
  hold: 2.5,
  force: 0.5,
  bassNear: 45,
});

/** "It shines": little sparks behind the long notes of the others. */
const sparks = [
  ...melody(
    'r:1 G5:.5? C6? E6? r:.5 | r:3 | r:1 A5:.5? C6? E6? r:.5 | r:3 | r:1 C6:.5? E6? G6? r:.5 | r:3 | r:3 | r:1 G5:.5? C6? D6? G6? |',
    9,
  ),
  ...melody(
    'r:3 | r:1 G5:.5? B5? D6? r:.5 | r:3 | r:1 G5:.5? B5? E6? r:.5 | r:3 | r:1 C6:.5? D6? F6? r:.5 | r:3 | r:3 |',
    17,
  ),
];

const secondVoice = melody(
  `r:3 | r:1 C5 A4 | A4:2 G4:1 | G4:2 F4:1 | G4:3 | C5:2 G4:1 | A4:1 F4 F4 | E4:3 |
   C5:3 | B4:2 G4:1 | A4:2 F4:1 | G4:3 | A4:2 C5:1 | D5:2 C5:1 | G4:3 | A4:2 F4:1 |
   r:3 | r:1 C5 A4 | A4:2 G4:1 | G4:2 B4:1 | C5:3 | C5:2 A4:1 | A4:1 F4:2 | E4:3 |`,
  9,
);

export const mainTheme: Piece = {
  title: 'Look, it shines',
  key: 'C major',
  bpm: 100,
  beatsPerBar: 3,
  bars: 32,
  chords,
  phrase: 12,
  rubato: 0.07,
  room: { tail: 2.4, size: 1, damping: 4200, delay: 0.022 },
  warmth: 0.25,
  shine: 2,
  parts: {
    musicBox: {
      play: musicBox,
      sings: true,
      level: -1,
      room: 0.4,
      notes: [
        ...shift(melody(THEME_ASK), 0, 12),
        ...sparks,
        // the box leads everybody home with the two notes that the violins have left out
        ...shift(melody(`G4:.5 A4 | ${THEME_HOME}`, 25, 1), 0, 12),
      ],
    },
    flute: {
      play: flute,
      sings: true,
      level: 0,
      pan: -0.25,
      room: 0.42,
      notes: [...melody(THEME_CLIMB, 9), ...softer(bars(melody(THEME_HOME, 25), 25, 31), 0.8)],
    },
    violins: {
      play: softViolins,
      sings: true,
      level: -1.5,
      pan: 0.2,
      room: 0.45,
      notes: melody(THEME_MIDDLE, 17).filter((n) => n.at < at(24) + 2),
    },
    clarinet: { play: clarinet, sings: true, level: -6, pan: 0.35, room: 0.4, notes: secondVoice },
    piano: {
      play: feltPiano,
      level: -5,
      room: 0.28,
      notes: [
        ...bars(waltz, 1, 16),
        ...softer(bars(waltz, 17, 24), 0.8),
        ...bars(waltzFull, 25, 30),
        ...bars(waltz, 31, 32),
      ],
    },
    harp: {
      play: harp,
      level: -7,
      room: 0.4,
      notes: dynamics(bars(waves, 9, 30), [
        [at(9), 0.7],
        [at(17), 1],
        [at(31), 0.8],
      ]),
    },
    strings: {
      play: strings,
      level: -9,
      room: 0.45,
      notes: dynamics(bars(pad(chords, 4, 55, 74, 0.55), 9, 32), [
        [at(9), 0.5],
        [at(15), 0.8],
        [at(22), 1],
        [at(29), 1],
        [at(32), 0.5],
      ]),
    },
    choir: { play: choirOo, level: -12, room: 0.6, notes: bars(pad(chords, 3, 64, 79, 0.5), 25, 32) },
    bass: {
      play: uprightBass,
      level: -7,
      room: 0.12,
      notes: bars(bass(chords, 'r _ . | r _ 5', 3, 1, 40, 0.55), 9, 31),
    },
    celesta: {
      play: celesta,
      level: -9,
      pan: -0.3,
      room: 0.45,
      notes: bars(figure(chords, '. . . 3+5 . .', 3, { step: 0.5, voices: 3, low: 72, high: 86, force: 0.5 }), 17, 30),
    },
    triangle: { play: triangle, level: -20, room: 0.4, notes: beat('-.. ... -.. ...', 1, 17, 31) },
  },
};
