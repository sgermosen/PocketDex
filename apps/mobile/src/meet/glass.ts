import { useCallback, useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';
import type { Place } from './pane.ts';
import { placeOf } from './pane.ts';

export interface Glass {
  /** null until the room is known. */
  place: Place | null;
  onRoom(event: LayoutChangeEvent): void;
  onWords(event: LayoutChangeEvent): void;
  onButtons(event: LayoutChangeEvent): void;
}
/** Measures the room, the words and the buttons, and knows where the pane lies between them. */
export function useGlass(): Glass {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [words, setWords] = useState(0);
  const [buttons, setButtons] = useState(0);
  // a pane that is hidden for a while has no size. It comes back where it was
  const onRoom = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.height > 0) setRoom({ width: layout.width, height: layout.height });
  }, []);
  // a shorter sentence is no reason to move the pane under a finger
  const onWords = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    setWords((old) => Math.max(old, layout.height));
  }, []);
  const onButtons = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => {
    if (layout.height > 0) setButtons(layout.height);
  }, []);
  const known = room.height > 0 && words > 0 && buttons > 0;
  return { place: known ? placeOf(room, words, buttons) : null, onRoom, onWords, onButtons };
}
