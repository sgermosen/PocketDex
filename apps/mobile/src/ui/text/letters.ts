/**
 * Only for the test harness: browsers do not know the text size of a phone. Here a test chooses it, and every text grows as it does on a phone,
 * so that a picture from the harness shows what somebody with large letters sees. On phones letters.native.ts takes the place of this file.
 */
import type { ScaledSize } from 'react-native';
import { Dimensions, useWindowDimensions } from 'react-native';

let chosen = 1;
/** Everybody who asks useWindowDimensions() for fontScale hears the same number: React Native's version for browsers always says 1. */
Dimensions.addEventListener('change', (sizes: { window: ScaledSize; screen: ScaledSize }) => {
  sizes.window.fontScale = chosen;
  sizes.screen.fontScale = chosen;
});
/** 1 = as drawn, 2 = the largest letters of most phones. Until the page is loaded again. */
export function setLetters(times: number): void {
  chosen = times;
  (window.visualViewport ?? window).dispatchEvent(new Event('resize'));
}

/** grow = how far a text may be enlarged. asked = how far it shall be. ours = we have to do it, and the phone must not do it once more. */
export function useLetters(grow: number): { asked: number; ours: boolean } {
  return { asked: Math.min(useWindowDimensions().fontScale, grow), ours: true };
}
