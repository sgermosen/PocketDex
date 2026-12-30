/** Measures of the pane on which a ribbon is drawn. Pure: numbers in, numbers out. */
import type { Vec2 } from '@game/core';
import { SPACE } from '../ui/theme/tokens.ts';
import { EDGE } from './edge.ts';

/** On a phone, and on a tablet: that one lies between two people, and a friend is larger there as well. */
const MOST = { phone: 340, tablet: 480 };
/** Room for a sentence of two lines, so that the pane stays where it is when the words change. */
const TWO_LINES = 88;

/** From the square of the shape, 0-1, to points of the pane. */
export const onGlass = (line: readonly Vec2[], size: number): Vec2[] =>
  line.map(({ x, y }) => ({ x: EDGE + x * size, y: EDGE + y * size }));
/** And back. */
export const offGlass = (points: readonly Vec2[], size: number): Vec2[] =>
  points.map(({ x, y }) => ({ x: (x - EDGE) / size, y: (y - EDGE) / size }));

/**
 * Side and place of the pane. It lies in the middle of the room, because there sits the friend. The words are above it, where no
 * hand covers them, and the buttons below it.
 */
export function placeOf(room: { width: number; height: number }, words: number, buttons: number) {
  const above = Math.max(TWO_LINES, words) + SPACE.small;
  const below = buttons + SPACE.medium;
  const most = Math.min(MOST.tablet, Math.max(MOST.phone, room.width * 0.55));
  const size = Math.floor(
    Math.min(most, room.width - (EDGE + SPACE.small) * 2, room.height - above - below - EDGE * 2),
  );
  const pane = size + EDGE * 2;
  const top = Math.max(above, Math.min((room.height - pane) / 2, room.height - below - pane));
  return { size, pane, left: (room.width - pane) / 2, top };
}
export type Place = ReturnType<typeof placeOf>;
