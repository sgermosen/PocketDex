/** The bookmark of a globe: its own sky, its own ground, and its first element behind the glass. So a child who cannot read finds it again. */
import type { RealmDef } from '@game/core';
import type { Drawing } from '../../ui/icons/draw.ts';
import { box, fill, inside, oval, place, shine, solid, stroke, T, tone, twin } from '../../ui/icons/draw.ts';
import { elementIcons } from '../../ui/icons/elements.ts';
import { mix, shadow } from '../../ui/theme/colour-math.ts';

const BALL = oval(24, 21, 18.4);
const FOOT = 'M12.4 36.6Q24 41 35.6 36.6L38.4 43Q39 45.6 36 45.6H12Q9 45.6 9.6 43Z';
const foot: Drawing = solid(FOOT, T.wood, { depth: 2 });

export function littleGlobe({ theme, elements }: Pick<RealmDef, 'theme' | 'elements'>): Drawing {
  const [top, bottom] = theme.sky;
  const [first = 'dream'] = elements;
  return [
    ...foot,
    ...fill(BALL, mix(top, bottom, 0.35)),
    ...inside(BALL, [
      ...fill(oval(24, 30, 25, 14), mix(top, bottom, 0.8)),
      ...fill(oval(24, 40, 27, 14), theme.groundAlt),
      ...fill(oval(16, 41, 22, 13), theme.ground),
    ]),
    ...place(elementIcons[first], 24, 20.5, 25),
    ...stroke(BALL, shadow(mix(top, '#ffffff', 0.15), 0.35), 2.2),
    ...stroke('M10.6 17.6Q12.8 9.6 20 7', '#ffffff', 2.4, 0.85),
    ...shine(35.4, 28.6, 1.6, 1),
  ];
}

const CLOTH = twin(24, [
  [24, 2.4],
  [35, 6.4],
  [42, 17],
  [44.4, 32],
  [46.4, 41],
  [40, 39.6],
  [35, 42.6],
  [29.4, 39.8],
  [24, 42.6],
]);

const cloth = tone('#8d98d8', { rim: '#3d4585' });

/** A globe that is still asleep: somebody has put a cloth over it. The hem has its colour. */
export function coveredGlobe({ theme }: Pick<RealmDef, 'theme'>): Drawing {
  return [
    ...solid(box(9, 38, 30, 8, 3), T.wood, { depth: 2 }),
    ...solid(CLOTH, cloth, { depth: 3.4 }),
    ...inside(CLOTH, [
      ...stroke('M16 9Q11.6 22 10.6 42M32 9Q36.6 22 37.6 42', cloth.shade, 2.2, 0.8),
      ...stroke('M24 5Q23 14 24.4 20', cloth.shade, 1.8, 0.55),
    ]),
    ...place(elementIcons.dream, 24, 21.6, 21),
    ...inside(CLOTH, stroke('M0 38.6Q6 35 10 37.6T18 37.4T24 38.6T31 37.2T39 37.6T48 38', theme.accent, 2.6)),
    ...stroke(CLOTH, cloth.rim, 1.9),
  ];
}
