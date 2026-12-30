/** Which colours can be seen on the paper of a poster, and on the wall behind it. */
import { contrast, readableUnder } from '../../ui/theme/colour-math.ts';
import type { Inks } from './prints/print.ts';

/** The paper that all posters are printed on: older and warmer than that of the pages. */
export const PAPER = '#fbf0d6';
/** The colour of a festival, as deep as it has to be to be seen on this paper. */
export const onPaper = (colour: string): string => readableUnder(colour, PAPER, 1.6);
/** What lies on the paper wears the colour of the festival. The moon has that of paper itself, so there it is the second ink. */
export const colourOf = (accent: string, { second }: Inks): string => (contrast(accent, PAPER) < 1.2 ? second : accent);

/** Clock and battery of the phone stand on the sky of the festival: white or black, whatever can be read better there. */
export const signsOn = (sky: string): 'light' | 'dark' =>
  contrast(sky, '#ffffff') > contrast(sky, '#000000') ? 'light' : 'dark';
