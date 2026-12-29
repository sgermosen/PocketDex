/** Measures of the pane on which a ribbon is drawn. */
import type { Vec2 } from '@game/core';
import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import { SPACE, TOUCH } from '../ui/index.ts';

/** A finger may leave the square of the shape a little, and the light around the ribbon needs room as well. */
export const EDGE = 26;
const MOST = 340;
/** The round buttons in the upper corners of a screen stay free. */
const HEAD = TOUCH + SPACE.small;

/** From the square of the shape, 0-1, to points of the pane. */
export const onGlass = (line: readonly Vec2[], size: number): Vec2[] =>
  line.map(({ x, y }) => ({ x: EDGE + x * size, y: EDGE + y * size }));
/** And back. */
export const offGlass = (points: readonly Vec2[], size: number): Vec2[] =>
  points.map(({ x, y }) => ({ x: (x - EDGE) / size, y: (y - EDGE) / size }));

/**
 * Side and place of the pane: in the middle of the room, because there sits the friend, and higher only as far as the words and
 * buttons at the lower edge need it.
 */
export function placeOf(room: { width: number; height: number }, foot: number) {
  const size = Math.floor(
    Math.min(MOST, room.width - (EDGE + SPACE.small) * 2, room.height - HEAD - foot - SPACE.small - EDGE * 2),
  );
  const pane = size + EDGE * 2;
  const top = Math.min((room.height - pane) / 2, room.height - foot - SPACE.small - pane);
  return { size, pane, left: (room.width - pane) / 2, top: Math.max(0, top) };
}

/** null until the room is known. */
export function useGlass() {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [foot, setFoot] = useState(0);
  const onRoom = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    setRoom({ width: layout.width, height: layout.height });
  }, []);
  // a shorter sentence is no reason to move the pane under a finger
  const onFoot = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    setFoot((old) => Math.max(old, layout.height));
  }, []);
  return { place: room.height > 0 && foot > 0 ? placeOf(room, foot) : null, onRoom, onFoot };
}
