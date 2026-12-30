import { useWindowDimensions } from 'react-native';

/** The shorter side of a tablet, and of a phone that has been opened. No phone is as wide as this. */
const TABLET = 600;
/**
 * People look at a tablet from further away than at the phone in their hand, and two of them look at the same one. So letters are so many times
 * larger there, as if somebody had asked for it in the settings of the phone: every page can do that already. A column of READING_WIDTH then
 * holds as many of them as the widest phone and a few more, and no line gets longer than an eye can follow.
 */
const FAR = 1.18;

/** Does somebody look at this window from further away? */
export function useBigScreen(): boolean {
  const { width, height } = useWindowDimensions();
  return Math.min(width, height) >= TABLET;
}
/** For the theme only: everybody else reads `useTheme().far`. */
export const useDistance = (): number => (useBigScreen() ? FAR : 1);
/** How many times larger than drawn the letters are here: what somebody has asked for in the phone, and the distance. For whatever measures words. */
export function useLetterSize(): number {
  const { fontScale } = useWindowDimensions();
  return fontScale * useDistance();
}
