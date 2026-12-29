/** What becomes of a ribbon when the finger is lifted. Pure: all points lie in the square of the shape, 0-1. */
import type { SealId, Vec2 } from '@game/core';
import { BALANCE, distance, duetHalves, SEAL_PATHS, scoreTrace } from '@game/core';

/** Points of the pane around the square of the shape: a finger may leave it a little, and the light of the ribbon needs room too. */
export const EDGE = 26;
/** After this many ribbons the last one is taken as it is. Nobody practises here. */
export const TRIES = 3;
/** A finger that hardly moves has not begun to draw. */
const TAP = 0.12;
/** Less than this share of a line is no beginning, and no rest, that somebody could go on with. */
const PIECE = 0.12;

const meet = (a: Vec2 | undefined, b: Vec2 | undefined): boolean => !!a && !!b && distance(a, b) < 0.1;

/** The same loop, beginning at the place that is farthest from where it began before. */
function turned(loop: Vec2[]): Vec2[] {
  const far = loop.reduce((best, p, i) => (distance(p, loop[0]!) > distance(loop[best]!, loop[0]!) ? i : best), 0);
  return [...loop.slice(far), ...loop.slice(1, far + 1)];
}

/**
 * One line for one finger, or two halves for two people. The first point of each is where its light waits. On a closed shape
 * both halves would begin at the same point, and two fingers have no room there: they chase each other round instead.
 */
export function strandsOf(seal: SealId, duet: boolean): Vec2[][] {
  if (!duet) return [SEAL_PATHS[seal]];
  const [first, second] = duetHalves(seal);
  if (!meet(first[0], second[0])) return [first, second];
  return meet(first[0], first.at(-1)) ? [turned(first), turned(second)] : [first, [...second].reverse()];
}

const lengthOf = (line: readonly Vec2[]): number =>
  line.reduce((sum, p, i) => (i ? sum + distance(p, line[i - 1]!) : 0), 0);
const nearest = (line: readonly Vec2[], p: Vec2): number =>
  line.reduce((best, q, i) => (distance(p, q) < distance(p, line[best]!) ? i : best), 0);

/** For every point of the right line the closest one of the hand. From there the ribbon glides into its shape. */
export const nearestOf = (line: readonly Vec2[], drawn: readonly Vec2[]): Vec2[] =>
  line.map((p) => drawn[nearest(drawn, p)] ?? p);

/** What is missing behind the end of a hand-drawn piece, in the direction in which the hand came. */
export function restOf(line: readonly Vec2[], drawn: readonly Vec2[]): readonly Vec2[] {
  const last = drawn.at(-1);
  if (!last) return line;
  const end = nearest(line, last);
  const middle = nearest(line, drawn[Math.floor(drawn.length / 2)]!);
  return end >= middle ? line.slice(end) : line.slice(0, end + 1).reverse();
}

/** One line and what has become of it so far. */
export interface Strand {
  line: readonly Vec2[];
  /** Ribbons that were drawn once more. */
  before: number;
  /** Share of the line that is there. More than 0: the ribbon waits until somebody goes on. */
  had: number;
  /** What is still missing. Its first point is the place of the light. */
  rest: readonly Vec2[];
  /** 0-1 as soon as the ribbon lies there. */
  quality: number | null;
}

export const untouched = (line: readonly Vec2[]): Strand => ({ line, before: 0, had: 0, rest: line, quality: null });

/** Somebody begins again at another place, although half a ribbon waits. It counts, otherwise it might never end. */
export const anew = (strand: Strand): Strand =>
  strand.had > 0 ? { ...untouched(strand.line), before: strand.before + 1 } : strand;

/**
 * touch = only a touch, nothing was drawn. more = the finger has let go on the way, the ribbon waits there. again = lovely, and
 * drawn once more. taken = it is a ribbon.
 */
export type Verdict = 'touch' | 'more' | 'again' | 'taken';

export function lifted(
  strand: Strand,
  drawn: readonly Vec2[],
  tolerance: number,
): { verdict: Verdict; strand: Strand } {
  const { line, before, had } = strand;
  const { ok, cover, close, quality } = scoreTrace(line, drawn, tolerance);
  if (!ok && lengthOf(drawn) < TAP) return { verdict: 'touch', strand };
  if (ok || before >= TRIES - 1) return { verdict: 'taken', strand: { ...strand, had: 1, rest: [], quality } };
  const rest = restOf(line, drawn);
  const good = close >= BALANCE.purify.ribbonClose && cover < BALANCE.purify.ribbonCover;
  // whoever goes on has to get further
  if (good && cover >= had + PIECE && rest.length >= line.length * PIECE)
    return { verdict: 'more', strand: { ...strand, had: cover, rest } };
  return { verdict: 'again', strand: { ...untouched(line), before: before + 1 } };
}
