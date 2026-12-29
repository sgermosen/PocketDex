/** Measures of the pane on which a ribbon is drawn. */
import type { Vec2 } from '@game/core';
import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { SPACE } from '../ui/index.ts';
import { EDGE } from './tracing.ts';

const MOST = 340;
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
  const size = Math.floor(
    Math.min(MOST, room.width - (EDGE + SPACE.small) * 2, room.height - above - below - EDGE * 2),
  );
  const pane = size + EDGE * 2;
  const top = Math.max(above, Math.min((room.height - pane) / 2, room.height - below - pane));
  return { size, pane, left: (room.width - pane) / 2, top };
}
export type Place = ReturnType<typeof placeOf>;

export interface Glass {
  /** null until the room is known. */
  place: Place | null;
  onRoom(event: LayoutChangeEvent): void;
  onWords(event: LayoutChangeEvent): void;
  onButtons(event: LayoutChangeEvent): void;
}
export function useGlass(): Glass {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [words, setWords] = useState(0);
  const [buttons, setButtons] = useState(0);
  const onRoom = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    setRoom({ width: layout.width, height: layout.height });
  }, []);
  // a shorter sentence is no reason to move the pane under a finger
  const onWords = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    setWords((old) => Math.max(old, layout.height));
  }, []);
  const onButtons = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => setButtons(layout.height), []);
  const known = room.height > 0 && words > 0 && buttons > 0;
  return { place: known ? placeOf(room, words, buttons) : null, onRoom, onWords, onButtons };
}
