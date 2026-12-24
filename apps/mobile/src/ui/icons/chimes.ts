/** Twelve wind chimes. Each calls Brumigos of one element, so its pendants are made of what they love. */
import type { ElementId } from '@game/core';
import { ELEMENT_COLOURS } from '../theme/colours.ts';
import type { Drawing, Tone } from './draw.ts';
import { blob, box, cord, drop, fill, leaf, line, oval, poly, scallop, solid, star, stroke, T, tone } from './draw.ts';

type Pendant = (x: number, y: number, c: Tone, big: boolean) => Drawing;

const small = { rim: 1.6, depth: 1.4 };
const pendants: Record<ElementId, Pendant> = {
  // wool pompom
  cozy: (x, y, c, big) => {
    const r = big ? 7 : 5.4;
    return [
      ...solid(scallop(x, y + r, r, 9, 1), c, small),
      ...stroke(
        `M${x - r * 0.6} ${y + r * 0.7}Q${x} ${y + r * 1.4} ${x + r * 0.6} ${y + r * 0.7}M${x - r * 0.5} ${y + r * 1.3}Q${x} ${y + r * 1.9} ${x + r * 0.5} ${y + r * 1.3}`,
        c.rim,
        1.1,
        0.6,
      ),
    ];
  },
  // seashell
  splash: (x, y, c, big) => {
    const r = big ? 7.4 : 5.8;
    return [
      ...solid(
        `M${x} ${y}C${x + r * 1.5} ${y + r * 0.5} ${x + r * 1.3} ${y + r * 2} ${x} ${y + r * 2.1}C${x - r * 1.3} ${y + r * 2} ${x - r * 1.5} ${y + r * 0.5} ${x} ${y}Z`,
        c,
        small,
      ),
      ...stroke(
        `M${x} ${y + 1.6}V${y + r * 1.9}M${x} ${y + 1.6}L${x + r * 0.62} ${y + r * 1.7}M${x} ${y + 1.6}L${x - r * 0.62} ${y + r * 1.7}`,
        c.rim,
        1.1,
        0.6,
      ),
    ];
  },
  // acorn
  bloom: (x, y, _, big) => {
    const r = big ? 6 : 4.8;
    return [
      ...solid(
        `M${x - r} ${y + r * 0.9}Q${x - r * 0.9} ${y + r * 2.4} ${x} ${y + r * 2.8}Q${x + r * 0.9} ${y + r * 2.4} ${x + r} ${y + r * 0.9}Z`,
        T.tan,
        small,
      ),
      ...solid(
        `M${x - r * 1.2} ${y + r}Q${x - r * 1.2} ${y} ${x} ${y}T${x + r * 1.2} ${y + r}Q${x} ${y + r * 1.5} ${x - r * 1.2} ${y + r}Z`,
        T.leaf,
        small,
      ),
    ];
  },
  // feather
  breeze: (x, y, c, big) => {
    const l = big ? 18 : 14;
    return [
      ...solid(leaf(x, y, x, y + l, big ? 7 : 5.8), c, small),
      ...stroke(
        `M${x} ${y + 2}V${y + l - 2}M${x} ${y + l * 0.5}L${x + 2.4} ${y + l * 0.36}M${x} ${y + l * 0.66}L${x - 2.4} ${y + l * 0.52}`,
        c.rim,
        1.1,
        0.6,
      ),
    ];
  },
  // river stone
  pebble: (x, y, c, big) => solid(oval(x, y + (big ? 6.4 : 5), big ? 6.4 : 5, big ? 6.6 : 5.2), c, small),
  // icicle
  frost: (x, y, c, big) =>
    solid(
      poly(
        [
          [x - 4.2, y],
          [x + 4.2, y],
          [x + 0.6, y + (big ? 18 : 13)],
          [x - 0.6, y + (big ? 18 : 13)],
        ],
        1.2,
      ),
      c,
      small,
    ),
  // copper pipe
  zap: (x, y, _, big) => [
    ...solid(box(x - 3.2, y, 6.4, big ? 18 : 13, 2), tone('#d98243', { rim: '#7a3b14' }), small),
    ...fill(oval(x, y + 3, 1), '#7a3b14'),
  ],
  // teaspoon
  tune: (x, y, _, big) => [
    ...cord(line([x, y + 1], [x, y + (big ? 9 : 6)]), T.steel, 1.8, 1.2),
    ...solid(oval(x, y + (big ? 13 : 9.6), 3.8, big ? 5.4 : 4.4), T.steel, small),
  ],
  // sugar drop
  sweet: (x, y, c, big) => [
    ...solid(drop(x, y, big ? 6.4 : 5, y + (big ? 17 : 13)), c, small),
    ...fill(oval(x - 1.6, y + (big ? 11 : 8.4), 1.3, 1.7), '#ffffff', 0.85),
  ],
  // moon
  dream: (x, y, _, big) => {
    const k = big ? 1.15 : 0.9;
    return solid(
      `M${x + 2 * k} ${y}C${x - 7 * k} ${y - 0.4} ${x - 7 * k} ${y + 14.4 * k} ${x + 2 * k} ${y + 14 * k}C${x - 2.4 * k} ${y + 11 * k} ${x - 2.4 * k} ${y + 3 * k} ${x + 2 * k} ${y}Z`,
      T.lemon,
      small,
    );
  },
  // piece of mirror
  shine: (x, y, _, big) => {
    const r = big ? 8 : 6.2;
    return [
      ...solid(
        poly(
          [
            [x, y],
            [x + r * 0.8, y + r],
            [x, y + r * 2],
            [x - r * 0.8, y + r],
          ],
          1,
        ),
        tone('#e4f4fb', { shade: '#b9def0', light: '#ffffff', rim: '#4a7f9c' }),
        small,
      ),
      ...stroke(line([x - 1.6, y + r * 0.9], [x + 0.6, y + r * 0.5]), '#ffffff', 1.6),
    ];
  },
  // bottle cap
  play: (x, y, c, big) => {
    const r = big ? 7 : 5.6;
    return [
      ...solid(scallop(x, y + r, r, 11, 1), c, small),
      ...solid(star(x, y + r, r * 0.6, r * 0.3, 5, 0.6), T.white, { rim: 0, depth: 0 }),
    ];
  },
};

const chime = (element: ElementId): Drawing => {
  const c = tone(ELEMENT_COLOURS[element].main);
  return [
    ...cord('M24 9V5.6Q24 2.6 27 2.6', T.wood, 1.7),
    ...stroke(line([10.4, 14], [10.4, 23]) + line([24, 14], [24, 26]) + line([37.6, 14], [37.6, 23]), T.wood.rim, 1.5),
    ...solid(
      blob(
        [
          [3.4, 12],
          [8, 8.6],
          [24, 7.6],
          [40, 8.6],
          [44.6, 12],
          [40, 15.6],
          [24, 16.4],
          [8, 15.6],
        ],
        0.8,
      ),
      T.wood,
      { rim: 1.9, depth: 1.6 },
    ),
    ...solid(oval(24, 12, 2.6), c, { rim: 1.3, depth: 0.8 }),
    ...pendants[element](10.4, 22, c, false),
    ...pendants[element](37.6, 22, c, false),
    ...pendants[element](24, 25, c, true),
  ];
};
export const chimeIcons = Object.fromEntries(
  (Object.keys(pendants) as ElementId[]).map((element) => [`chime-${element}`, chime(element)]),
) as Record<`chime-${ElementId}`, Drawing>;
