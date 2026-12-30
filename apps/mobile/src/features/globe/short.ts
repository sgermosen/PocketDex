import { useWindowDimensions } from 'react-native';

export const LARGE_LETTERS = 1.2;
const LOW = 620;

/** Large letters on a low screen: every line that is not needed pushes the button below it behind the tabs. */
export function useShort(): boolean {
  const { height, fontScale } = useWindowDimensions();
  return height < LOW && fontScale > LARGE_LETTERS;
}
