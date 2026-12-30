/** The snow globes on the shelf: the sky and the ground of their theme behind glass. Whoever guards one stands in front of it as a picture. */
import type { RealmTheme } from '@game/core';
import type { Drawing } from '../../ui/icons/draw.ts';
import { arc, box, fill, inside, oval, place, shine, solid, stroke, T, tone, twin } from '../../ui/icons/draw.ts';
import { elementIcons } from '../../ui/icons/elements.ts';
import { mix, shadow } from '../../ui/theme/colour-math.ts';

type Paint = Pick<RealmTheme, 'sky' | 'ground' | 'groundAlt' | 'accent'>;

const GLASS = oval(24, 20.4, 19.4);
const FOOT = 'M11.6 36.4Q24 41.4 36.4 36.4L40 43.6Q40.8 46.6 37.6 46.6H10.4Q7.2 46.6 8 43.6Z';

/** Sky, two hills and the wooden foot. The guardian comes on top of it, then `glassOf`. */
export const globeBehind = ({ sky: [top, bottom], ground, groundAlt }: Paint): Drawing => [
  ...solid(FOOT, T.wood, { depth: 2 }),
  ...fill(GLASS, mix(top, bottom, 0.25)),
  ...inside(GLASS, [
    ...fill(oval(24, 31, 26, 17), mix(top, bottom, 0.62)),
    ...fill(oval(24, 34, 24, 11), mix(top, bottom, 0.95)),
    ...fill(oval(35, 41, 20, 11.6), groundAlt),
    ...fill(oval(15, 42, 22, 11.4), ground),
  ]),
];

/** What the light does on the glass, in front of everything. */
export const glassOf = ({ sky: [top] }: Paint): Drawing => [
  ...stroke(GLASS, shadow(mix(top, '#ffffff', 0.15), 0.35), 2.2),
  ...stroke(arc(24, 20.4, 15.4, 196, 246), '#ffffff', 2.4, 0.85),
  ...shine(36.6, 27.6, 1.5, 1),
];

const CLOTH = twin(24, [
  [24, 1.6],
  [36, 5.6],
  [43.4, 17],
  [45, 32],
  [47, 42],
  [40.6, 40.4],
  [35.2, 43.4],
  [29.4, 40.6],
  [24, 43.4],
]);
const cloth = tone('#8d98d8', { rim: '#3d4585' });

/** Somebody has put a cloth over a globe that is still asleep. Its hem has the colour of the globe. */
export const globeAsleep = ({ accent }: Paint): Drawing => [
  ...solid(box(8.6, 38.6, 30.8, 8, 3), T.wood, { depth: 2 }),
  ...solid(CLOTH, cloth, { depth: 3.4 }),
  ...inside(CLOTH, [
    ...stroke('M15.4 8Q10.8 22 9.8 43M32.6 8Q37.2 22 38.2 43', cloth.shade, 2.2, 0.8),
    ...stroke('M24 4Q23 13 24.4 19', cloth.shade, 1.8, 0.55),
  ]),
  ...place(elementIcons.dream, 24, 21.4, 21),
  ...inside(CLOTH, stroke('M0 39.4Q6 36 10 38.4T18 38.2T24 39.4T31 38T39 38.4T48 39', accent, 2.6)),
  ...stroke(CLOTH, cloth.rim, 1.9),
];
