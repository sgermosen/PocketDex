import { useRef, useState } from 'react';
import type { TextLayoutEvent } from 'react-native';
import { afterLook } from './torn.ts';
import type { Whole } from './whole.ts';

/**
 * Large letters may give back what they have grown, until the longest word fits into its line again: half a word is harder to read than a
 * smaller one. grow = as far as this text may be enlarged, asked = how far it is now, on = it has several lines, hyphens = words in it are kept
 * together at their hyphen.
 */
export function useWhole(text: unknown, grow: number, asked: number, on: boolean, hyphens: boolean): Whole {
  const [fit, setFit] = useState({ most: grow, apart: false });
  const last = useRef(text);
  if (last.current !== text) {
    last.current = text;
    if (fit.most !== grow || fit.apart) setFit({ most: grow, apart: false });
  }
  if (!on || (asked <= 1 && !hyphens)) return { most: grow, apart: false };
  return {
    ...fit,
    onTextLayout: ({ nativeEvent }: TextLayoutEvent) => {
      const lines = nativeEvent.lines.map((line) => line.text);
      const next = afterLook(fit, { grow, asked, hyphens }, lines);
      if (next) setFit(next);
    },
  };
}
