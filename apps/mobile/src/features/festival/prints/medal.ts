/** A round sign with rays, for each guest of a festival. 100 points wide. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { oval } from '../../../ui/icons/draw.ts';
import { mix } from '../../../ui/theme/colour-math.ts';
import { rays } from './press.ts';
import type { Inks } from './print.ts';

const PAPER = '#fff6e2';
const DISC = oval(50, 50, 47);

export const medalOf = ({ key, second }: Inks): Drawing => [
  { d: DISC, fill: mix(second, PAPER, 0.62) },
  { d: rays(50, 50, 6, 47, 18, { turn: 5 }), fill: mix(second, PAPER, 0.3), clip: DISC },
  { d: DISC, stroke: key, width: 3 },
  { d: oval(50, 50, 42.6), stroke: key, width: 1.1 },
];
