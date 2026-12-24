/** Felt badges of the elements. Every element has its own outline, so nobody needs to see the colour. */
import type { ElementId } from '@game/core';
import { ELEMENTS } from '@game/core';
import { mix } from '../theme/colour-math.ts';
import { ELEMENT_COLOURS } from '../theme/colours.ts';
import type { Drawing } from './draw.ts';
import { blob, box, oval, place, poly, scallop, solid, star, stroke, tone, twin } from './draw.ts';
import { elementIcons } from './elements.ts';

const outlines: Record<ElementId, string> = {
  cozy: scallop(24, 24, 22.4, 14, 1.3),
  splash: twin(24, [
    [24, 1.4],
    [32, 7.4],
    [43, 18],
    [44.6, 31],
    [36, 43],
    [24, 46.4],
  ]),
  bloom: scallop(24, 24, 22.6, 6, 2.6, -90),
  breeze: blob([
    [3, 28],
    [6, 17],
    [15, 13],
    [22, 4],
    [35, 5],
    [40, 14],
    [46, 24],
    [43, 36],
    [33, 41],
    [23, 45],
    [11, 41],
  ]),
  pebble: blob([
    [4, 26],
    [8, 10],
    [24, 3],
    [39, 8],
    [45.4, 23],
    [40, 39],
    [25, 45.4],
    [9, 41],
  ]),
  frost: poly(
    [
      [24, 1],
      [44.4, 12.6],
      [44.4, 35.4],
      [24, 47],
      [3.6, 35.4],
      [3.6, 12.6],
    ],
    5,
  ),
  zap: star(24, 24, 23.4, 18, 8, 3),
  tune: oval(24, 24, 21.8),
  sweet: poly(
    [
      [24, 0.6],
      [47.4, 24],
      [24, 47.4],
      [0.6, 24],
    ],
    14,
  ),
  dream: twin(24, [
    [24, 3],
    [38, 6],
    [45, 20],
    [41, 35],
    [24, 46.6],
  ]),
  shine: star(24, 24, 23.4, 19.4, 12, 3),
  play: box(3, 3, 42, 42, 11),
};

const badge = (element: ElementId): Drawing => {
  const { main } = ELEMENT_COLOURS[element];
  const c = tone(mix(main, '#fffdf6', 0.62));
  const edge = tone(main);
  return [
    ...solid(outlines[element], { ...c, rim: edge.rim }, { depth: 2.2 }),
    ...stroke(outlines[element], main, 3.2).map((mark) => ({ ...mark, clip: outlines[element], width: 7 })),
    ...stroke(outlines[element], edge.rim, 2.1),
    ...place(elementIcons[element], 24, 24.4, 32),
  ];
};

export const badgeIcons = Object.fromEntries(ELEMENTS.map((element) => [`badge-${element}`, badge(element)])) as Record<
  `badge-${ElementId}`,
  Drawing
>;
