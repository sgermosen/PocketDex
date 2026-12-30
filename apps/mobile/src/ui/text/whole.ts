/** Only for the test harness: there shrink.ts keeps long words whole. On phones whole.native.ts takes the place of this file. */
import type { TextLayoutEvent } from 'react-native';

export interface Whole {
  most: number;
  onTextLayout?: (event: TextLayoutEvent) => void;
}
export const useWhole = (_text: unknown, grow: number, _asked: number, _on: boolean): Whole => ({ most: grow });
