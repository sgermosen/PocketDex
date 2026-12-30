/** The files of our letters. An iPhone has others: fonts.ios.ts. */
import { Baloo2_600SemiBold } from '@expo-google-fonts/baloo-2/600SemiBold';
import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2/700Bold';
import { Baloo2_800ExtraBold } from '@expo-google-fonts/baloo-2/800ExtraBold';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import type { TextStyle } from 'react-native';

/** For expo-font's useFonts. Only the weights that are used are part of the app. */
export const FONTS = {
  'Baloo2-SemiBold': Baloo2_600SemiBold,
  'Baloo2-Bold': Baloo2_700Bold,
  'Baloo2-ExtraBold': Baloo2_800ExtraBold,
  'Nunito-SemiBold': Nunito_600SemiBold,
  'Nunito-ExtraBold': Nunito_800ExtraBold,
} as const;

/** Android and browsers slant the upright letters themselves. */
export const SLANTED: TextStyle = { fontStyle: 'italic' };
