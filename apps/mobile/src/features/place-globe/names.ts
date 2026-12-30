/**
 * The names of the streets: with them the own street is found in seconds. Pure: which of them are drawn, and where. They stand on the map and
 * nowhere else, because the name of a street is a position: no log, no other page and no word for a screen reader ever carries one.
 */
import type { AtlasPack, RoadClass, StreetName, Vec2 } from '@game/core';
import type { Mark } from './marks.ts';
import { MARK_R } from './marks.ts';

/** Points. It grows with the letters of the phone, but on a map there is not room for the largest ones. */
export const WORD = { size: 11, grow: 1.45 } as const;
/** Fewer points per metre than this: a footpath is a scratch and is not drawn, and a word without its way says nothing. */
export const PATHS_FROM = 0.12;
/** From so many points per metre on. Quiet streets: a globe of 1.2 km on most phones, the usual 800 m on the smallest one. */
const FROM: Record<RoadClass, number> = { major: 0, street: 0.085, path: PATHS_FROM };
/** Points of air: before and behind a word, above and below it, and around a sign. */
const AIR = { ends: 6, sides: 2, sign: 3 } as const;
/** From middle to middle. A long street says its name again, but not in every block. */
const SAME = 190;
/** The server cuts at 40. Whatever is longer does not come from there. */
const MOST_LETTERS = 80;
const ORDER: Record<RoadClass, number> = { major: 0, street: 1, path: 2 };

/** A name with its place and its room in points, y down. */
export type Word = StreetName;
/** Middle, and how it lies: half its length and half its height, turned by `a` as the street is. */
export interface PlacedWord extends Vec2 {
  t: string;
  a: number;
  long: number;
  high: number;
}

const isLine = (text: unknown): text is string =>
  typeof text === 'string' &&
  text.length > 0 &&
  text.length <= MOST_LETTERS &&
  !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(text);
/** Those of a square that can be drawn. An older square has none, and a newer server may know more kinds of streets. */
export const namesOf = (names: AtlasPack['names']): StreetName[] =>
  (names ?? []).filter(
    ({ c, t, x, y, a, l }) => Object.hasOwn(ORDER, c) && isLine(t) && [x, y, a, l].every(Number.isFinite),
  );

/**
 * Can this name be drawn at all on a map of this scale? Says no to most of them without measuring: even the thinnest letters need more room
 * than such a short piece of street has.
 */
export const mayFit = ({ c, t, l }: StreetName, scale: number, size: number): boolean =>
  scale >= FROM[c] && l * scale >= t.length * size * 0.25;

/** How long a text is when its letters are one point high, or null when there is no picture of one of its letters. */
export function lengthOf(text: string, advance: (letter: string) => number | null): number | null {
  let sum = 0;
  for (const letter of text) {
    const width = advance(letter);
    if (width === null) return null;
    sum += width;
  }
  return sum;
}

/** So many names are looked at before somebody else may have a turn: a tablet asks 3,000 of them, and an old one thinks for a while. */
const AT_ONCE = 50;

/** Those that find room: on a piece of street that is as long as the word, never over a sign or another word. Large roads choose first. */
export function* wordsWithRoom(
  words: readonly Word[],
  signs: readonly Pick<Mark, 'x' | 'y'>[],
  size: number,
  advance: (letter: string) => number | null,
): Generator<void, PlacedWord[]> {
  const shown: PlacedWord[] = [];
  // the order must not depend on what else is in the picture, otherwise words would change places whenever somebody pushes the map
  const inOrder = [...words].sort(
    (p, q) => ORDER[p.c] - ORDER[q.c] || q.l - p.l || (p.t < q.t ? -1 : p.t > q.t ? 1 : 0),
  );
  for (const [i, { t, x, y, a, l }] of inOrder.entries()) {
    if (i % AT_ONCE === AT_ONCE - 1) yield;
    const length = lengthOf(t, advance);
    if (length === null || length * size > l) continue;
    const word: PlacedWord = { t, x, y, a, long: (length * size) / 2, high: size * 0.45 };
    if (signs.some((sign) => coversSign(word, sign))) continue;
    if (shown.some((other) => (other.t === t && Math.hypot(other.x - x, other.y - y) < SAME) || touch(word, other)))
      continue;
    shown.push(word);
  }
  return shown;
}

const RAD = Math.PI / 180;
/** Along the word, and across it. */
const axesOf = ({ a }: PlacedWord): [Vec2, Vec2] => {
  const [x, y] = [Math.cos(a * RAD), -Math.sin(a * RAD)];
  return [
    { x, y },
    { x: -y, y: x },
  ];
};
const dot = (p: Vec2, q: Vec2): number => Math.abs(p.x * q.x + p.y * q.y);

function coversSign(word: PlacedWord, sign: Vec2): boolean {
  const way = { x: sign.x - word.x, y: sign.y - word.y };
  const [along, across] = axesOf(word);
  const reach = MARK_R + AIR.sign;
  return dot(way, along) < word.long + reach && dot(way, across) < word.high + reach;
}

/** Two turned boxes are apart as soon as there is one direction from which a gap can be seen between them. */
export function touch(p: PlacedWord, q: PlacedWord): boolean {
  const way = { x: q.x - p.x, y: q.y - p.y };
  const furthest = p.long + q.long + p.high + q.high + 2 * (AIR.ends + AIR.sides);
  if (Math.abs(way.x) > furthest || Math.abs(way.y) > furthest) return false;
  const [pa, pb] = axesOf(p);
  const [qa, qb] = axesOf(q);
  const reach = (word: PlacedWord, along: Vec2, across: Vec2, axis: Vec2): number =>
    (word.long + AIR.ends) * dot(along, axis) + (word.high + AIR.sides) * dot(across, axis);
  return [pa, pb, qa, qb].every((axis) => dot(way, axis) < reach(p, pa, pb, axis) + reach(q, qa, qb, axis));
}
