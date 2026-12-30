/**
 * The same letters as in fonts.ts, but they ask for lower lines: an iPhone puts words into the middle of a line only when it is as high as the font
 * asks for, and cuts off every accent that sticks out. `npx tsx tools/fonts.ts` makes these files and says more.
 */
import type { TextStyle } from 'react-native';
import type { FONTS as OTHERS } from './fonts.ts';

export const FONTS = {
  'Baloo2-SemiBold': require('../../../assets/fonts/Baloo2-SemiBold.ttf') as number,
  'Baloo2-Bold': require('../../../assets/fonts/Baloo2-Bold.ttf') as number,
  'Baloo2-ExtraBold': require('../../../assets/fonts/Baloo2-ExtraBold.ttf') as number,
  'Nunito-SemiBold': require('../../../assets/fonts/Nunito-SemiBold.ttf') as number,
  'Nunito-SemiBoldItalic': require('../../../assets/fonts/Nunito-SemiBoldItalic.ttf') as number,
  'Nunito-ExtraBold': require('../../../assets/fonts/Nunito-ExtraBold.ttf') as number,
} as const satisfies Record<keyof typeof OTHERS | 'Nunito-SemiBoldItalic', number>;

/** An iPhone slants no letters by itself, they need a file of their own. */
export const SLANTED: TextStyle = { fontFamily: 'Nunito-SemiBoldItalic' };
