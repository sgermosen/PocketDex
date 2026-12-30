import { PixelRatio } from 'react-native';

/** An iPhone enlarges every text by itself, see maxFontSizeMultiplier in Words.tsx. Android gets it wrong: letters.android.ts. */
export const useLetters = (grow: number): { asked: number; ours: boolean } => ({
  asked: Math.min(PixelRatio.getFontScale(), grow),
  ours: false,
});
export const setLetters = (_times: number): void => {};
