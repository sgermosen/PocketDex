import { PixelRatio } from 'react-native';

/** Phones enlarge every text by themselves, see maxFontSizeMultiplier in Words.tsx. */
export const useLetters = (grow: number): { asked: number; by: number } => ({
  asked: Math.min(PixelRatio.getFontScale(), grow),
  by: 1,
});
export const setLetters = (_times: number): void => {};
