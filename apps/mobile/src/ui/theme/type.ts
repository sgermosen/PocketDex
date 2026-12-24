/** Letters: Baloo 2 for everything that is said with joy, Nunito for everything that is read. */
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
export type FontName = keyof typeof FONTS;

export interface TypeStyle extends TextStyle {
  fontFamily: FontName;
  fontSize: number;
  lineHeight: number;
  /** How far the text size of the phone may enlarge it. Reading text grows most, numbers in small pills least. */
  grow: number;
}

/** Nothing important is smaller than 15, reading text is 17 or more. */
export const TYPE = {
  /** One word on a celebration. */
  display: { fontFamily: 'Baloo2-ExtraBold', fontSize: 38, lineHeight: 44, grow: 1.2 },
  /** Name of a screen or a creature. */
  title: { fontFamily: 'Baloo2-Bold', fontSize: 26, lineHeight: 32, grow: 1.3 },
  heading: { fontFamily: 'Baloo2-Bold', fontSize: 21, lineHeight: 27, grow: 1.4 },
  body: { fontFamily: 'Nunito-SemiBold', fontSize: 17, lineHeight: 24, grow: 1.7 },
  strong: { fontFamily: 'Nunito-ExtraBold', fontSize: 17, lineHeight: 24, grow: 1.7 },
  /** Captions, tags, names under pictures. */
  label: { fontFamily: 'Nunito-ExtraBold', fontSize: 15, lineHeight: 20, grow: 1.5 },
  button: { fontFamily: 'Baloo2-Bold', fontSize: 20, lineHeight: 26, grow: 1.3 },
  buttonBig: { fontFamily: 'Baloo2-Bold', fontSize: 25, lineHeight: 31, grow: 1.2 },
  number: { fontFamily: 'Baloo2-Bold', fontSize: 19, lineHeight: 24, grow: 1.15 },
  /** Story lines of the characters. */
  story: { fontFamily: 'Nunito-ExtraBold', fontSize: 20, lineHeight: 28, grow: 1.5 },
} as const satisfies Record<string, TypeStyle>;
export type TypeName = keyof typeof TYPE;
