import { useFonts } from 'expo-font';
import { FONTS } from './type.ts';

/** true = our letters are there, or cannot be read: without them the game is still better than without the game. */
export function useLetters(): boolean {
  const [loaded, problem] = useFonts(FONTS);
  return loaded || problem !== null;
}
