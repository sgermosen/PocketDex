import { useRef, useState } from 'react';
import type { TextLayoutEvent } from 'react-native';
import { isTorn, SMALLER } from './torn.ts';
import type { Whole } from './whole.ts';

/**
 * Large letters may give back what they have grown, until the longest word fits into its line again: half a word is harder to read than a
 * smaller one. grow = as far as this text may be enlarged, asked = how far it is now, on = it has several lines.
 */
export function useWhole(text: unknown, grow: number, asked: number, on: boolean): Whole {
  const [most, setMost] = useState(grow);
  const last = useRef(text);
  if (last.current !== text) {
    last.current = text;
    if (most !== grow) setMost(grow);
  }
  if (!on || asked <= 1) return { most: grow };
  return {
    most,
    onTextLayout: ({ nativeEvent }: TextLayoutEvent) => {
      const now = Math.min(most, asked);
      if (now > 1 && isTorn(nativeEvent.lines.map((line) => line.text))) setMost(Math.max(1, now * SMALLER));
    },
  };
}
