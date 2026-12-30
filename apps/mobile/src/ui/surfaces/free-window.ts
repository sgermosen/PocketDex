import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * The window without the bars at its ends: the clock and the camera above, the line for the thumb or three buttons below. A small phone gives
 * them 72 of its 640 points, a browser none. Whoever makes something smaller on a low phone asks this, or sees it cut off only in a hand.
 */
export function useFreeWindow(): { width: number; height: number; fontScale: number } {
  const { width, height, fontScale } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  return { width, height: height - top - bottom, fontScale };
}
