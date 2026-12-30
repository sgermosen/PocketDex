import { useWindowDimensions } from 'react-native';

/** Points of the screen for letters of the usual size. A small phone has 320 of them, and with letters that are twice as large it has 160. */
const ROOMY = 240;

/** Large letters on a narrow phone: there the words need the room more than the pictures beside them, or the longest ones are torn apart. */
export function useCrowded(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale < ROOMY;
}
