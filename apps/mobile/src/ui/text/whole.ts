/** Only for the test harness: there shrink.ts keeps long words whole. On phones whole.native.ts takes the place of this file. */
import type { TextLayoutEvent } from 'react-native';

export interface Whole {
  most: number;
  /** A word with a hyphen is longer than its line: it may break at the hyphen after all. */
  apart: boolean;
  onTextLayout?: (event: TextLayoutEvent) => void;
}
export const useWhole = (_text: unknown, grow: number, _asked: number, _on: boolean, _hyphens: boolean): Whole => ({
  most: grow,
  apart: false,
});
