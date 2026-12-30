import { useRef, useState } from 'react';
import type { TextLayoutEvent } from 'react-native';
import { isTorn, SMALLER } from './torn.ts';
import type { Whole } from './whole.ts';

/**
 * Large letters may give back what they have grown, until the longest word fits into its line again: half a word is harder to read than a
 * smaller one. grow = as far as this text may be enlarged, asked = how far it is now, on = it has several lines, hyphens = words in it are kept
 * together at their hyphen. When such a word is too long even with small letters, it may break there after all, and keeps its size.
 */
export function useWhole(text: unknown, grow: number, asked: number, on: boolean, hyphens: boolean): Whole {
  const [most, setMost] = useState(grow);
  const [apart, setApart] = useState(false);
  const last = useRef(text);
  if (last.current !== text) {
    last.current = text;
    if (most !== grow) setMost(grow);
    if (apart) setApart(false);
  }
  const joined = hyphens && !apart;
  if (!on || (asked <= 1 && !joined)) return { most: grow, apart };
  return {
    most,
    apart,
    onTextLayout: ({ nativeEvent }: TextLayoutEvent) => {
      const now = Math.min(most, asked);
      if ((now <= 1 && !joined) || !isTorn(nativeEvent.lines.map((line) => line.text))) return;
      if (now > 1) return setMost(Math.max(1, now * SMALLER));
      setApart(true);
      setMost(grow);
    },
  };
}
