/** The seven drawers of the wardrobe, and shapes that other icons share: flower, shoe, paw. */
import type { CosmeticSlot } from '@game/core';
import type { Drawing, Tone } from './draw.ts';
import { box, cord, fill, inside, joined, line, oval, place, RIM, scallop, solid, stroke, T, twin } from './draw.ts';
import { currencyIcons, tabIcons } from './places.ts';

export function flower(cx: number, cy: number, size: number, c: Tone): Drawing {
  const r = size * 0.36;
  return [
    ...joined(
      Array.from({ length: 5 }, (_, i) => {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        return oval(cx + Math.cos(a) * size * 0.44, cy + Math.sin(a) * size * 0.44, r);
      }),
      c,
      { rim: 1.6, depth: 1 },
    ),
    ...solid(oval(cx, cy, size * 0.27), T.lemon, { rim: 1.3, depth: 0.8 }),
  ];
}

/** Trainer seen from the side. */
export function shoe(c: Tone = T.coral): Drawing {
  const upper =
    'M7 14.4C10.4 18 16 17.4 19 12.4C22.4 12 24.6 13.4 26 16.4C29.4 22.6 35 24.4 40.6 26C44 27 45.2 30 45 34H4.4C4 26.4 4.4 19.4 7 14.4Z';
  return [
    ...solid(upper, c, { depth: 2.8 }),
    ...solid('M32.4 34C33.4 28 37.4 25.6 41 26.2C44 27 45.2 30 45 34Z', T.cream, { rim: 1.8, depth: 1.4 }),
    ...stroke(
      line([22.4, 18.6], [18, 21.4]) + line([25.6, 22.4], [21.4, 25.6]) + line([30, 25], [26.4, 28.6]),
      '#fff3d9',
      2.3,
    ),
    ...solid(box(3, 33, 43, 7.4, 3.6), T.white, { depth: 1.8 }),
    ...stroke(line([10, 37], [36, 37]), c.base, 1.7),
  ];
}

const TAILS = ['M20.4 25L12 44L18 41.4L21.4 46L27 28Z', 'M27.6 25L36 44L30 41.4L26.6 46L21 28Z'];
const LOOPS = [
  'M24 19C17 6.6 3.6 6.4 3.6 14.4V25C3.6 32.6 17 31.6 24 21Z',
  'M24 19C31 6.6 44.4 6.4 44.4 14.4V25C44.4 32.6 31 31.6 24 21Z',
];
/** A tied ribbon. With stripes, every part of it has all of them, one below the other. */
export function bow(main: Tone, knot: Tone, stripes: readonly string[] = []): Drawing {
  const part = (d: string, rim: number, depth: number, top: number, tall: number): Drawing =>
    stripes.length === 0
      ? solid(d, main, { rim, depth })
      : [
          ...inside(
            d,
            stripes.flatMap((colour, i) => fill(box(0, top + i * tall, 48, tall + 0.3), colour)),
          ),
          ...stroke(d, main.rim, rim),
        ];
  return [
    ...TAILS.flatMap((d) => part(d, 1.9, 1.8, 25, 4.2)),
    ...LOOPS.flatMap((d) => part(d, RIM, 2.8, 7, 5)),
    ...stroke('M9 17.4Q14 17.4 18.4 20M39 17.4Q34 17.4 29.6 20', main.rim, 1.6, stripes.length ? 0.25 : 0.5),
    ...solid(box(18.4, 14.4, 11.2, 11.6, 4), knot, { rim: 1.9, depth: 1.6 }),
  ];
}

const slots = {
  hat: [
    ...solid(
      twin(24, [
        [24, 7],
        [35, 10.6],
        [40.4, 22],
        [40, 31],
        [24, 33],
      ]),
      T.teal,
      { depth: 3.4 },
    ),
    ...stroke('M14.6 13L14 30M24 8V31M33.4 13L34 30', T.teal.rim, 1.4, 0.45),
    ...solid(box(5.6, 27, 36.8, 11.4, 5), T.cream, { depth: 2.4 }),
    ...stroke('M13 30V35.4M20.4 30V35.4M27.6 30V35.4M35 30V35.4', T.cream.shade, 2.6),
    ...solid(scallop(24, 7.6, 5.6, 7, 1), T.coral, { rim: 1.9, depth: 1.6 }),
  ],
  outfit: [
    ...solid(
      'M16 6.4L4 13.4Q2.4 14.6 3 16.6L6.4 25.4Q7.4 27 9.2 26.4L13 25V40Q13 43.4 16.4 43.4H31.6Q35 43.4 35 40V25L38.8 26.4Q40.6 27 41.6 25.4L45 16.6Q45.6 14.6 44 13.4L32 6.4Q30 12.4 24 12.4T16 6.4Z',
      T.honey,
      { depth: 3 },
    ),
    ...inside(
      'M16 6.4L4 13.4Q2.4 14.6 3 16.6L6.4 25.4Q7.4 27 9.2 26.4L13 25V40Q13 43.4 16.4 43.4H31.6Q35 43.4 35 40V25L38.8 26.4Q40.6 27 41.6 25.4L45 16.6Q45.6 14.6 44 13.4L32 6.4Q30 12.4 24 12.4T16 6.4Z',
      stroke('M10 23.4H38M10 33.4H38', T.coral.base, 4.4),
    ),
    ...stroke(
      'M16 6.4L4 13.4Q2.4 14.6 3 16.6L6.4 25.4Q7.4 27 9.2 26.4L13 25V40Q13 43.4 16.4 43.4H31.6Q35 43.4 35 40V25L38.8 26.4Q40.6 27 41.6 25.4L45 16.6Q45.6 14.6 44 13.4L32 6.4Q30 12.4 24 12.4T16 6.4Z',
      T.honey.rim,
      2.1,
    ),
  ],
  pack: [
    ...cord('M18 9.4C18 3.4 30 3.4 30 9.4', T.wood, 2.4),
    ...solid(box(3.6, 25, 8, 14, 3), T.leaf, { rim: 1.9, depth: 1.4 }),
    ...solid(box(36.4, 25, 8, 14, 3), T.leaf, { rim: 1.9, depth: 1.4 }),
    ...solid(box(8, 8, 32, 36.4, [13, 7]), T.leaf, { depth: 3.2 }),
    ...solid('M9 19C9 11 14 8 21 8H27C34 8 39 11 39 19Q24 27 9 19Z', T.lime, { depth: 1.8 }),
    ...solid(box(13, 27, 22, 12.6, 4), T.lime, { rim: 1.9, depth: 1.6 }),
    ...solid(box(20.6, 18.6, 6.8, 7, 2), T.brass, { rim: 1.6, depth: 1 }),
    ...stroke(line([17, 31.4], [31, 31.4]), T.lime.rim, 1.5, 0.6),
  ],
  lantern: currencyIcons.light,
  ribbon: bow(T.berry, T.pink),
  trail: [...place(paw(T.coral), 15, 33, 25, -14), ...place(paw(T.teal), 33, 15, 25, 16)],
  globe: tabIcons['tab-globe'],
} satisfies Record<CosmeticSlot, Drawing>;
export const slotIcons = Object.fromEntries(Object.entries(slots).map(([k, d]) => [`slot-${k}`, d])) as Record<
  `slot-${CosmeticSlot}`,
  Drawing
>;

export function paw(c: Tone): Drawing {
  return [
    ...solid(
      twin(24, [
        [24, 20.6],
        [31, 23.4],
        [37, 32],
        [35, 40.4],
        [24, 39.4],
      ]),
      c,
      { rim: 3, depth: 3 },
    ),
    ...solid(oval(9.4, 22.4, 4.8, 6.6, -26), c, { rim: 3, depth: 2 }),
    ...solid(oval(18.4, 11.6, 5, 7, -8), c, { rim: 3, depth: 2 }),
    ...solid(oval(29.6, 11.6, 5, 7, 8), c, { rim: 3, depth: 2 }),
    ...solid(oval(38.6, 22.4, 4.8, 6.6, 26), c, { rim: 3, depth: 2 }),
  ];
}
