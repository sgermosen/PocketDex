import { useSyncExternalStore } from 'react';
import { Dimensions } from 'react-native';

/**
 * Android could enlarge texts by itself as an iPhone does. But React Native limits only the letters there (maxFontSizeMultiplier) and forgets the
 * height of their line (TextAttributeProps.kt, 0.88): with the largest letters a line of 19 points becomes 38 high, no longer fits into its badge, and
 * the number in it shrinks to a dot. So here we do it ourselves, as in the browser, and the phone keeps its hands off (allowFontScaling).
 */
export const useLetters = (grow: number): { asked: number; ours: boolean } => ({
  asked: Math.min(useSyncExternalStore(whenItChanges, chosen), grow),
  ours: true,
});
const chosen = (): number => Dimensions.get('window').fontScale;
/** Somebody may go into the settings of the phone in the middle of a game and come back. */
function whenItChanges(tell: () => void): () => void {
  const watching = Dimensions.addEventListener('change', tell);
  return () => watching.remove();
}
export const setLetters = (_times: number): void => {};
