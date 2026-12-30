/**
 * Lines that were in the game once. Children do what a funny creature does, and somebody would have copied most of them. This list
 * only remembers: for a new idea there is the copy test in docs/STORY_BIBLE.md, section 4.
 */
import { describe, expect, it } from 'vitest';
import { rawContentIn } from '../src/index.ts';

/** What was written, and the part of it that must not come back. */
type Line = [line: string, idea: RegExp];

const NEVER_AGAIN: Array<[why: string, lines: Record<string, Line>]> = [
  [
    'a deep hole in the sand falls in on whoever sits in it',
    {
      en: ['Shouts "Deeper! Deeper!" from the top tower and never touches the spade.', /\bdeeper!/i],
      es: ['Grita "¡más hondo, más hondo!" desde la torre más alta.', /¡más hondo/i],
    },
  ],
  [
    'nobody disappears in a hole, not even a grown-up',
    {
      en: ['Two hours later only a hat was visible.', /\bonly (?:a|the|his|her) hat\b/i],
      es: ['Dos horas después, solo se le veía el sombrero.', /\bsolo se le veía\b/i],
    },
  ],
  [
    'laces that are tied together make somebody fall on the stairs',
    {
      en: ['Ties your shoelaces together so that nobody is ever apart.', /laces\b[^.]*\btogether\b/i],
      es: ['Te ata un zapato con el otro para que nunca se separen.', /\bata\b[^.]*\b(?:zapato|cordones)/i],
    },
  ],
  [
    'a face over a toaster gets burnt',
    {
      en: ['Waits in the toaster, very quietly, until your nose is right above it.', /\btoaster\b[^.]*\bnose\b/i],
      es: ['Espera en la tostadora, sin hacer ruido, hasta que asomas la nariz.', /\btostadora\b[^.]*\bnariz\b/i],
    },
  ],
  [
    'nobody blows into a toaster either',
    {
      en: ['Blows into everything that does not work: the toaster, the lift.', /\bblows?\b[^.]*\btoaster\b/i],
      es: ['Sopla todo lo que no funciona: la tostadora, el ascensor.', /\bsopla\b[^.]*\btostadora\b/i],
    },
  ],
  [
    'stairs are no slide',
    {
      en: ['Rolls down the stairs and calls it transport.', /\b(?:rolls?|slides?) down the stairs\b/i],
      es: ['Baja rodando la escalera.', /\brodando\b[^.]*\bescaleras?\b/i],
    },
  ],
  [
    'whoever climbs into a freezer cannot open it from inside',
    {
      en: ['Knocks from inside the freezer.', /\binside the (?:freezer|fridge)\b/i],
      es: ['Toca desde adentro del congelador.', /\badentro del (?:congelador|refrigerador)\b/i],
    },
  ],
  [
    'nobody sits in a washing machine',
    {
      en: ['Rides along in the washing machine.', /\brides?\b[^.]*\bwashing machine\b/i],
      es: ['Se cuela en la lavadora y la hace despegar.', /\bse (?:cuela|mete|sube) (?:en|a) la lavadora\b/i],
    },
  ],
  ['a bicycle needs both hands', { en: ['No Hands!', /\bno hands\b/i], es: ['¡Mira, sin manos!', /\bsin manos\b/i] }],
  [
    'a lunch that is swapped at school is a danger for a child with an allergy',
    {
      en: ['Swaps lunches, hats and, on Fridays, left and right.', /\bswaps?\b[^.]*\blunch(?:es)?\b/i],
      es: ['Cambia almuerzos, gorros y, los viernes, la izquierda por la derecha.', /\bcambia[^.]*\balmuerzos?\b/i],
    },
  ],
  [
    'nobody owes a hug',
    {
      en: ['Lets nobody past without a hug.', /\bwithout a hug\./i],
      es: ['Cobra peaje: un abrazo.', /\bpeaje: un abrazo\./i],
    },
  ],
  [
    'a child climbs when something has to go up high',
    { es: ['Si ves un guante perdido, ponlo bien alto para que lo encuentren.', /\bponlo\b[^.]*\balto\b/i] },
  ],
  [
    'a screw among the toys ends up in the mouth of a little sister',
    {
      en: ['Our game has lost a piece. Come on, screw, you are red!', /\bpiece\b.*\bscrew\b/i],
      es: ['Al juego le falta una ficha. ¡Ven, tornillo, eres la roja!', /\bficha\b.*\btornillo\b/i],
    },
  ],
  [
    'what comes out of a well belongs to whoever made the wish',
    { es: ['Tú pides, y la sorpresa se la lleva otra persona.', /\bsorpresa se la lleva\b/i] },
  ],
  [
    'the Count has six watches from the first globe to the last, so he loses none on the way',
    {
      en: ['He forgot one of his watches.', /\b(?:forgot|lost)\b[^.]*\bwatch/i],
      es: ['Se le olvidó un reloj.', /\b(?:olvid|perdi)ó [^.]*\breloj/i],
    },
  ],
];

const textsIn = (part: unknown): string[] => {
  if (typeof part === 'string') return [part];
  return part && typeof part === 'object' ? Object.values(part).flatMap(textsIn) : [];
};

describe.each(NEVER_AGAIN)('%s', (_, lines) => {
  it.each(Object.entries(lines))('stays out of the texts in %s', (language, [line, idea]) => {
    expect(line).toMatch(idea);
    expect(textsIn(rawContentIn(language)).filter((text) => idea.test(text))).toEqual([]);
  });
});
