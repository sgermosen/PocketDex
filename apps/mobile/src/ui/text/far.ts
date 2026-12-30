import { createContext, useContext } from 'react';
import { useWindowDimensions } from 'react-native';

/** The shorter side of a tablet, and of a phone that has been opened. No phone is as wide as this. */
const TABLET = 600;
/**
 * People look at a tablet from further away than at the phone in their hand. So letters on a page are so many times larger there: a column of
 * READING_WIDTH then has room for as many of them as the widest phone and a few more, and no line gets longer than an eye can follow.
 */
export const FAR = 1.18;

/** Does somebody look at this window from further away? */
export function useBigScreen(): boolean {
  const { width, height } = useWindowDimensions();
  return Math.min(width, height) >= TABLET;
}

const FarContext = createContext(1);
/** Around everything that is read on a page: <Page> does it by itself. */
export const FarProvider = FarContext.Provider;
/** How many times larger everything on this page is because somebody looks at it from further away. 1 on every phone. */
export const useFar = (): number => useContext(FarContext);
