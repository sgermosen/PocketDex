/**
 * The melody of the game, in C major, three beats per bar. Every other piece quotes it.
 *
 * Its first four notes, G A E D, sing "Mi-ra-bril-la". They belong to C, G, F and D major alike, and those are the only
 * keys in the game: so the motif, and every effect made from its notes, fits over any music that is playing.
 */

/** Pick-up of two short notes, a leap of a fifth up to the light, a step back. */
export const MOTIF = 'G4:.5 A4:.5 | E5:2 D5:1';

/** Eight bars that ask, with the pick-up. The first note falls one beat before the bar. */
export const THEME_ASK = `
  E5:2 D5:1 | C5:1.5 D5:.5 G4:1 | A4:1 C5 E5 | D5:2 G4:.5 A4 |
  E5:2 D5:.5 E5 | G5:1.5 E5:.5 C5:1 | D5:1 E5:.5 D5 B4:1 | C5:2 G4:.5 A4 |`;

/** The same question with a little more courage: it climbs an octave higher. */
export const THEME_CLIMB = `
  E5:2 D5:1 | C5:1.5 D5:.5 G4:1 | A4:1 C5 G5 | F5:1.5 E5:.5 D5:1 |
  E5:1.5 G5:.5 C6:1 | B5:1 A5 E5 | F5:1 E5:.5 D5 B4:1 | C5:3 |`;

/** The middle part: walking down the stairs of an old house, looking at the pictures. */
export const THEME_MIDDLE = `
  A5:1.5 G5:.5 E5:1 | G5:1.5 E5:.5 B4:1 | F5:1.5 E5:.5 A4:1 | E5:2 D5:.5 C5 |
  C5:1 E5 A5 | Ab5:2 G5:1 | G5:1 E5 D5 | C5:1 D5 G4:.5 A4 |`;

/** Coming home. */
export const THEME_HOME = `
  E5:2 D5:1 | C5:1.5 D5:.5 G4:1 | A4:1 C5 E5 | D5:1.5 E5:.5 F5:1 |
  G5:1.5 E5:.5 C5:1 | A5:1.5 G5:.5 E5:1 | D5:1 E5:.5 D5 B4:1 | C5:2 G4:.5 A4 |`;

export const THEME_CHORDS = {
  ask: 'Cadd9 | Am7 | Fmaj7 | G7sus4:2 G7:1 | C/E | Am7 | Dm7:2 G7:1 | C69',
  climb: 'Cadd9 | Am7 | Fmaj9 | G7 | C/E | Am7 | Dm7:2 G7:1 | C69',
  middle: 'Fmaj7 | Em7 | Dm7 | Cmaj7 | Fmaj7 | Fm6 | C/G | G7sus4:2 G7:1',
  home: 'Cadd9 | Am7 | Fmaj7 | G7 | C/E | Fmaj7 | Dm7:1 G7:2 | C69',
} as const;
