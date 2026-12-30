/**
 * The names of the streets, for the map on which a grown-up looks for the own one. Anybody can write anything into OpenStreetMap, so a name is
 * cut and cleaned here before it goes to a phone. Pure.
 */
import type { RoadClass, StreetName, Vec2 } from '@game/core';
import type { Line } from '../geometry.ts';
import { clipLine, distanceBetween, distanceToSegment, lineLength } from '../geometry.ts';
import { joinLines } from './rings.ts';

/** A way as it lies on the map, with the words of the sign at its corner. */
export interface NamedWay {
  c: RoadClass;
  name: string;
  line: Line;
}

const MOST_LETTERS = 40;
/** More than this nobody reads, however long the text is that somebody has written into the map. */
const LOOKED_AT = 400;
/** The same street says its name again after so many metres. */
const AGAIN_M = 400;
/** Metres for every letter. Even on the largest map of a tablet no word fits onto a shorter piece. */
const LETTER_M = 3.5;
/** Metres by which a piece may bend and still counts as straight: a long one may bend more, because it is only read from further away. */
const bend = (length: number): number => Math.min(25, Math.max(3, length * 0.03));
/** The word turns with the street around it, so far to both sides, and not with the whole street from one end of the town to the other. */
const AROUND_M = 250;

/** The text for the map, or null when nobody could read it. */
export function cleanName(raw: string): string | null {
  const text = raw
    .slice(0, LOOKED_AT)
    .normalize('NFC')
    .replace(/\s+/gu, ' ')
    // control characters, marks that turn the direction of writing, halves of a letter
    .replace(/\p{C}/gu, '')
    // a tower of accents
    .replace(/(\p{M}{3})\p{M}+/gu, '$1')
    .trim();
  if (!/[\p{L}\p{N}]/u.test(text)) return null;
  const letters = Array.from(text);
  if (letters.length <= MOST_LETTERS) return text;
  return `${letters
    .slice(0, MOST_LETTERS - 1)
    .join('')
    .trimEnd()}…`;
}

const IMPORTANT: readonly RoadClass[] = ['major', 'street', 'path'];

/** Where each name stands: in the middle of the longest straight pieces of its street, so that a word has room there. */
export function namesOn(ways: Iterable<NamedWay>, { width, height }: { width: number; height: number }): StreetName[] {
  const streets = new Map<string, { c: RoadClass; lines: Line[] }>();
  for (const { c, name, line } of ways) {
    const t = cleanName(name);
    if (!t) continue;
    const parts = clipLine(line, width, height);
    // a street that is wide in one half of the town and quiet in the other one is two streets here: only the wide half is seen from far away
    const street = streets.get(`${c} ${t}`);
    if (street) street.lines.push(...parts);
    else if (parts.length) streets.set(`${c} ${t}`, { c, lines: parts });
  }
  const names: StreetName[] = [];
  const known = new Map<string, Vec2[]>();
  const inOrder = [...streets].sort(([, a], [, b]) => IMPORTANT.indexOf(a.c) - IMPORTANT.indexOf(b.c));
  for (const [key, { c, lines }] of inOrder) {
    const t = key.slice(c.length + 1);
    const taken = known.get(t) ?? [];
    known.set(t, taken);
    const pieces = joinLines(lines).flatMap(straightPieces);
    for (const { at, angle, length } of pieces
      .flatMap((p) => placesOn(p, t.length * LETTER_M))
      .sort((a, b) => b.length - a.length)) {
      // both lanes of a wide street have the same name
      if (taken.some((other) => distanceBetween(other, at) < AGAIN_M * 0.95)) continue;
      taken.push(at);
      names.push({ c, t, x: Math.round(at.x), y: Math.round(at.y), a: angle, l: Math.round(length) });
    }
  }
  return names;
}

/** Cuts a line where it bends most, until every piece is as good as straight. */
function straightPieces(line: Line): Line[] {
  const pieces: Line[] = [];
  const open: Array<[from: number, to: number]> = [[0, line.length - 1]];
  for (let next = open.pop(); next; next = open.pop()) {
    const [from, to] = next;
    if (to <= from) continue;
    const [a, b] = [line[from]!, line[to]!];
    let worst = bend(distanceBetween(a, b));
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const distance = distanceToSegment(line[i]!.x, line[i]!.y, a, b);
      if (distance > worst) [worst, at] = [distance, i];
    }
    if (at < 0) pieces.push(line.slice(from, to + 1));
    else open.push([from, at], [at, to]);
  }
  return pieces;
}

interface Place {
  at: Vec2;
  angle: number;
  /** The word may be so long, with its middle here. */
  length: number;
}

/** The middle of a piece, and along a long one every 400 m to both sides of it. */
function placesOn(piece: Line, shortest: number): Place[] {
  const length = lineLength(piece);
  const places: Place[] = [];
  for (let away = 0; length - 2 * away >= shortest; away += AGAIN_M) {
    for (const walked of away ? [length / 2 - away, length / 2 + away] : [length / 2])
      places.push({ at: pointOn(piece, walked), angle: angleAt(piece, walked), length: length - 2 * away });
  }
  return places;
}

function angleAt(piece: Line, walked: number): number {
  const [a, b] = [pointOn(piece, Math.max(0, walked - AROUND_M)), pointOn(piece, walked + AROUND_M)];
  const angle = Math.round((Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI);
  // nothing stands on its head, and there is no -0
  return angle > 90 ? angle - 180 : angle <= -90 ? angle + 180 : angle || 0;
}

function pointOn(line: Line, metres: number): Vec2 {
  let left = metres;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const size = distanceBetween(a, b);
    if (left <= size && size > 0) return { x: a.x + ((b.x - a.x) * left) / size, y: a.y + ((b.y - a.y) * left) / size };
    left -= size;
  }
  return line[line.length - 1]!;
}
