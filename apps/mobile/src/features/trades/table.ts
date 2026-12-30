/** Where everything lies on the table, in points. The other one sits above, this player below. Nothing here knows React. */
import { STANDS } from './hand-art.ts';

export interface Table {
  /** Height of one side of the table. */
  row: number;
  hand: number;
  /** The free place above a hand, so that it lies in the middle of its side. */
  above: number;
  /** Both Brumigos are always the same size: no side looks as if it were worth more. */
  sticker: number;
  /** Where the sticker of this player lies beside its hand. On the other side it is the same, seen in a mirror. */
  at: { x: number; y: number };
  face: number;
  /** Width for the words beside a hand. */
  words: number;
  /** low = the words stand beside the face, because below it there is no room. */
  build: 'low' | 'normal' | 'large';
  /** Every text has one line, and nothing is said that the sticker shows already. */
  tight: boolean;
}

/** From the head of the Brumigo down to the back of the hand, as a share of the hand. */
const HIGH = 0.93;
const LARGEST = 360;
/** Whoever chooses larger letters than this needs them for the sentence and the names. Small words give way. */
export const LARGE_LETTERS = 1.15;
/** In a lower side than this, a face and three lines do not fit below each other without lying on the seam. */
const LOW = { usual: 146, largeLetters: 160 };
/** A side of a tablet, on which everything may grow. */
const LARGE = { row: 200, width: 700 };
/** Lower than this, nobody would see who stands there: then the page scrolls. */
export const LOWEST = 208;

/** letters = how much larger than usual this phone writes. */
export function tableIn(width: number, height: number, letters = 1): Table {
  const row = Math.max(LOWEST, height) / 2;
  // a hand that lies on the seam of the felt looks cut off. Only the lowest table has no room to avoid it
  const air = Math.min(row * 0.18, 8 + (row - LOWEST / 2) / 2);
  const hand = Math.round(Math.min((row - air) / HIGH, width * 0.5, LARGEST));
  const sticker = Math.round(hand * 0.72);
  const above = Math.round((row - hand * HIGH) / 2);
  const tight = letters > LARGE_LETTERS;
  const build =
    row < (tight ? LOW.largeLetters : LOW.usual) ? 'low' : row > LARGE.row && width > LARGE.width ? 'large' : 'normal';
  return {
    row,
    hand,
    above,
    sticker,
    at: { x: Math.round(hand * STANDS.x - sticker / 2), y: above + Math.round(hand * STANDS.y - sticker) },
    face: Math.round(Math.max(40, Math.min(row * 0.3, 120))),
    words: width - hand,
    build,
    tight: tight && build !== 'large',
  };
}

/** The way of a Brumigo to the other hand, at the moment t from 0 to 1. The two pass each other without touching. */
export function hopAt(t: number, table: Pick<Table, 'row' | 'hand' | 'sticker'>, width: number, up: boolean) {
  'worklet';
  const way = up ? 1 : -1;
  const aside = Math.sin(Math.PI * t) * table.sticker * 0.6;
  return {
    x: way * ((width - table.hand) * t - aside),
    y: way * (-table.row * t - aside),
  };
}
