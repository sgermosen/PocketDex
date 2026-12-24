/** Ribbon shapes, sewing buttons for rarity, the pictures of the message wheel and the seven drawers of the wardrobe. */
import type { CosmeticSlot, EmoteId, Rarity, SealId } from '@game/core';
import { SEAL_PATHS, SEALS } from '@game/core';
import type { Drawing, Tone } from './draw.ts';
import {
  blob,
  box,
  cord,
  drop,
  fill,
  heart,
  inside,
  joined,
  leaf,
  line,
  oval,
  place,
  poly,
  scallop,
  shine,
  solid,
  star,
  stroke,
  T,
  tone,
  twin,
} from './draw.ts';
import { currencyIcons, spark, tabIcons } from './places.ts';

const INK = '#2b2540';

// ---------------------------------------------------------------- ribbons

/** The real line from the rules in a box of the given size, as path data. */
export function sealPath(seal: SealId, size: number, inset = 0): string {
  const k = size - inset * 2;
  const step = Math.max(1, Math.floor(SEAL_PATHS[seal].length / 60));
  const points = SEAL_PATHS[seal].filter((_, i, all) => i % step === 0 || i === all.length - 1);
  return points.map((q, i) => `${i ? 'L' : 'M'}${(inset + q.x * k).toFixed(2)} ${(inset + q.y * k).toFixed(2)}`).join('');
}

const ribbon = (seal: SealId): Drawing => {
  const d = sealPath(seal, 48, 3.4);
  const first = SEAL_PATHS[seal][0]!;
  const x = 3.4 + first.x * 41.2;
  const y = 3.4 + first.y * 41.2;
  return [
    { d, stroke: T.honey.rim, width: 9 },
    { d, stroke: T.honey.base, width: 5.2 },
    { d, stroke: '#fff6cf', width: 1.7, move: [-0.5, -0.7], opacity: 0.95 },
    ...solid(oval(x, y, 3.9), T.white, { rim: 1.7, depth: 1 }),
  ];
};
export const ribbonIcons = Object.fromEntries(SEALS.map((seal) => [`ribbon-${seal}`, ribbon(seal)])) as Record<`ribbon-${SealId}`, Drawing>;

// ---------------------------------------------------------------- rarity: sewing buttons

const holes = (points: readonly (readonly [number, number])[], r: number, colour: string): Drawing => points.flatMap(([x, y]) => fill(oval(x, y, r), colour));
const button = (outline: string, inner: string, c: Tone): Drawing => [
  ...solid(outline, c, { depth: 3.4 }),
  ...solid(inner, tone(c.shade, { light: c.rim, shade: c.base, rim: c.rim }), { rim: 1.3, depth: 1.8 }),
];
const FOUR = [
  [19, 19],
  [29, 19],
  [19, 29],
  [29, 29],
] as const;
const crossStitch = (colour: string): Drawing => stroke(line([19, 19], [29, 29]) + line([29, 19], [19, 29]), colour, 2.3);

const rarities = {
  common: [
    ...button(oval(24, 24, 18), oval(24, 24, 11.6), T.tan),
    ...holes([[19.4, 24], [28.6, 24]], 2.6, T.tan.rim),
    ...stroke(line([19.4, 24], [28.6, 24]), '#fff3d9', 2.3),
    ...shine(15.4, 13.4, 3, 1.4),
  ],
  uncommon: [
    ...button(box(6, 6, 36, 36, 11), box(12.4, 12.4, 23.2, 23.2, 7), T.leaf),
    ...holes(FOUR, 2.5, T.leaf.rim),
    ...crossStitch('#fff3d9'),
    ...shine(13.6, 10.4, 3, 1.3, -20),
  ],
  rare: [
    ...button(scallop(24, 24, 20.4, 8, 3.2, 22.5), oval(24, 24, 12), T.blue),
    ...holes(FOUR, 2.5, T.blue.rim),
    ...crossStitch('#fff3d9'),
    ...shine(14.6, 11.6, 2.8, 1.3),
  ],
  epic: [
    ...solid(heart(24, 25, 41, 38), T.berry, { depth: 3.6 }),
    ...solid(heart(24, 24.4, 28, 25), tone(T.berry.shade, { light: T.berry.rim, shade: T.berry.base, rim: T.berry.rim }), { rim: 1.3, depth: 1.6 }),
    ...holes([[19.2, 19.6], [28.8, 19.6], [19.2, 28], [28.8, 28]], 2.4, T.berry.rim),
    ...stroke(line([19.2, 19.6], [28.8, 28]) + line([28.8, 19.6], [19.2, 28]), '#fff3d9', 2.3),
    ...shine(12.6, 14.4, 2.8, 1.4),
  ],
  legendary: [
    ...solid(star(24, 24, 22.4, 17.4, 12, 3.4), T.honey, { depth: 3 }),
    ...Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6 - Math.PI / 2;
      return fill(oval(24 + Math.cos(a) * 17, 24 + Math.sin(a) * 17, 1.2), '#fff6cf');
    }).flat(),
    ...solid(oval(24, 24, 13.2), tone('#f59f1f', { light: '#a3590f', shade: '#ffc23d', rim: '#a3590f' }), { rim: 1.5, depth: 1.8 }),
    ...holes(FOUR, 2.5, '#7c3f08'),
    ...stroke(line([19, 19], [29, 29]) + line([29, 19], [19, 29]), '#ffffff', 2.4),
  ],
} satisfies Record<Rarity, Drawing>;
export const rarityIcons = Object.fromEntries(Object.entries(rarities).map(([k, d]) => [`button-${k}`, d])) as Record<`button-${Rarity}`, Drawing>;

/** Stage marks: an empty place to sew on and a sewn button. */
export const starIcons = {
  'star-button': [
    ...solid(star(24, 25, 22, 13.6, 5, 7), T.honey, { depth: 3.4 }),
    ...holes([[20, 21.6], [28, 21.6], [20, 29], [28, 29]], 2.2, T.honey.rim),
    ...stroke(line([20, 21.6], [28, 29]) + line([28, 21.6], [20, 29]), '#ffffff', 2.1),
    ...shine(17.4, 13.8, 1.7, 1),
  ],
  'star-empty': [
    ...solid(star(24, 25, 22, 13.6, 5, 7), tone('#efdfc2', { light: '#d3bd96', shade: '#fbf0db', rim: '#b89a6c' }), { depth: 2.4 }),
    ...fill(oval(20, 21.6, 1.7), '#c9ae82'),
    ...fill(oval(28, 21.6, 1.7), '#c9ae82'),
    ...fill(oval(20, 29, 1.7), '#c9ae82'),
    ...fill(oval(28, 29, 1.7), '#c9ae82'),
  ],
} satisfies Record<string, Drawing>;

// ---------------------------------------------------------------- the picture messages

const waving = blob([[15, 44.4], [11.6, 36], [6.6, 30.4], [3.4, 26], [6, 23.2], [10.4, 25], [13.4, 27.6], [10.4, 17.6], [9.4, 10.6], [12.8, 9.4], [15.8, 14.6], [18.4, 20.8], [17.8, 11.6], [18.6, 4.8], [22.4, 4.8], [23.8, 11.8], [24.6, 20], [27, 12.4], [29.6, 7], [33, 8.4], [32, 15.8], [30.4, 23], [33.6, 19.4], [37, 17], [39.4, 19.6], [37, 25], [34, 32], [32, 39.4], [30.4, 44.6]], 0.9);
const round = (c: Tone): Drawing => solid(oval(24, 24.6, 19.6), c, { depth: 3.8 });
const bouquet = 'M15 24H33L27.4 45.4H20.6Z';
const cookie = 'M27.4 5.4C15.4 3.4 4.8 12.6 4.8 24.4C4.8 35.6 13.6 43.6 24.4 43.6C34.6 43.6 43 36 43.4 25.8C40.6 27.4 37.4 26.6 36 24C32.6 24.8 29.6 22.6 29.8 19C26.6 18 25.4 14.6 27 11.8C26.2 9.6 26.4 7.2 27.4 5.4Z';

const emotes = {
  hi: [
    ...solid(waving, T.skin, { depth: 3 }),
    ...stroke('M13 27.4Q18.4 31 17.6 37', T.skin.rim, 1.6, 0.55),
    ...stroke('M37.4 6.4Q42.4 9.4 43.4 15M33 1.6Q35 2 36 2.6M2.6 33Q3 38.4 7.4 42', '#d9810f', 2.6),
  ],
  heart: [...solid(heart(24, 25.4, 42, 38), T.red, { depth: 4 }), ...shine(13.4, 15.4, 4.4, 2.2)],
  laugh: [
    ...round(T.lemon),
    ...stroke('M10.4 20Q14.4 15 18.4 20M29.6 20Q33.6 15 37.6 20', INK, 2.8),
    ...fill('M12.6 25.4H35.4Q35 39 24 39T12.6 25.4Z', '#6b2138'),
    ...fill('M14 25.4H34V28.6H14Z', '#ffffff'),
    ...fill(oval(24, 36.4, 6, 3.2), '#fb8fb4'),
    ...stroke('M12.6 25.4H35.4Q35 39 24 39T12.6 25.4Z', INK, 2),
    ...solid(drop(6.8, 20, 3, 29.4), T.aqua, { rim: 1.4, depth: 0.8 }),
    ...solid(drop(41.2, 20, 3, 29.4), T.aqua, { rim: 1.4, depth: 0.8 }),
  ],
  wow: [
    ...round(T.aqua),
    ...fill(oval(16.4, 21.4, 5, 6), '#ffffff'),
    ...stroke(oval(16.4, 21.4, 5, 6), INK, 1.6),
    ...fill(oval(31.6, 21.4, 5, 6), '#ffffff'),
    ...stroke(oval(31.6, 21.4, 5, 6), INK, 1.6),
    ...fill(oval(16.8, 22, 2.6, 3.2), INK),
    ...fill(oval(31.2, 22, 2.6, 3.2), INK),
    ...fill(oval(16, 20.6, 0.9), '#ffffff'),
    ...fill(oval(30.4, 20.6, 0.9), '#ffffff'),
    ...stroke('M11.6 12.4Q15.4 9.6 19 11.4M36.4 12.4Q32.6 9.6 29 11.4', INK, 2.2),
    ...fill(oval(24, 35.4, 4, 5), '#6b2138'),
    ...stroke(oval(24, 35.4, 4, 5), INK, 2),
  ],
  'lets-go': [
    ...stroke('M2.6 22H8.6M1.6 30H7M4 38H9', '#d9810f', 2.6),
    ...place(shoe(), 23, 24, 42, -12),
  ],
  wait: [
    ...solid('M5 40.4C4.6 36.4 8 34.4 13 34.4H33.6C35 28 35.4 22 36.4 18.4Q37.4 15.4 40 16.4T43.4 21C44.6 27.4 44.4 36 41 39Q39.4 41 36 41H6.6Q5 41 5 40.4Z', T.lime, { depth: 2.2 }),
    ...cord('M38 17.4L35.4 10.4M41.4 17.6L43.6 10.6', T.lime, 1.8, 1.3),
    ...solid(oval(19, 25, 14.4), T.coral, { depth: 3.4 }),
    ...stroke('M19 25C22.6 25 22.6 20 18.4 20S12.4 27.6 18.4 30.4S30 27 28 20.4', T.coral.rim, 2.4),
    ...fill(oval(37.8, 23.6, 1.3, 1.7), INK),
    ...fill(oval(41.8, 23.6, 1.3, 1.7), INK),
    ...stroke('M38.2 28Q39.8 29.6 41.4 28', INK, 1.6),
  ],
  thanks: [
    ...cord(line([24, 34], [16, 16]), T.leaf, 1.8, 1.2),
    ...cord(line([24, 34], [32, 16]), T.leaf, 1.8, 1.2),
    ...flower(14.4, 15, 10.4, T.pink),
    ...flower(33.6, 15, 10.4, T.sky),
    ...flower(24, 10.4, 11.4, T.coral),
    ...solid(bouquet, T.cream, { depth: 2.4 }),
    ...solid('M15 24H33L30.6 29.4Q24 32.6 17.4 29.4Z', T.cream, { rim: 1.7, depth: 1 }),
    ...solid(box(18.4, 33, 11.2, 4.4, 2), T.berry, { rim: 1.6, depth: 1 }),
  ],
  hug: [
    ...solid(twin(24, [[24, 13], [33, 14.4], [40, 23], [40.4, 36], [35, 43], [24, 44]]), T.honey, { depth: 3.4 }),
    ...solid(oval(16, 12.6, 6, 6.6, -14), T.honey, { rim: 1.9, depth: 1.6 }),
    ...solid(oval(32, 12.6, 6, 6.6, 14), T.honey, { rim: 1.9, depth: 1.6 }),
    ...stroke('M13.6 23Q16.4 19.6 19.4 23M28.6 23Q31.4 19.6 34.4 23', INK, 2.5),
    ...stroke('M21.4 26.4Q24 29 26.6 26.4', INK, 2.1),
    ...solid(heart(24, 35.6, 15, 14), T.red, { rim: 1.8, depth: 1.8 }),
    ...solid(oval(14.6, 35.4, 6.4, 4.4, 22), T.honey, { rim: 1.9, depth: 1.4 }),
    ...solid(oval(33.4, 35.4, 6.4, 4.4, -22), T.honey, { rim: 1.9, depth: 1.4 }),
  ],
  dance: [
    ...cord('M20 36V9.4L40 5.4V31.4', T.violet, 3.4),
    ...stroke(line([20, 15.4], [40, 11.4]), T.violet.rim, 7.4),
    ...stroke(line([20, 14], [40, 10]), T.violet.base, 5.4),
    ...solid(oval(14.4, 37, 7, 5.6, -18), T.violet, { depth: 2 }),
    ...solid(oval(34.4, 32.4, 7, 5.6, -18), T.violet, { depth: 2 }),
    ...spark(8.6, 14.4, 5, '#ffe58a'),
    ...spark(42.4, 43, 4, '#ffe58a'),
  ],
  snack: [
    ...solid(cookie, T.tan, { depth: 3.6 }),
    ...[[14, 18], [17.4, 31], [27.4, 34], [35, 32], [22.4, 23.6], [11.4, 27]].flatMap(([x, y]) => solid(oval(x!, y!, 2.6, 2.3), T.cocoa, { rim: 1, depth: 0.7 })),
    ...fill(oval(38, 12, 1.8), T.tan.base),
    ...stroke(oval(38, 12, 1.8), T.tan.rim, 1.3),
    ...fill(oval(42.4, 17.6, 1.3), T.tan.rim),
  ],
  home: [
    ...solid(box(32, 6, 6.6, 12, 1.4), T.wood, { rim: 1.9, depth: 1.4 }),
    ...solid(box(8.4, 20, 31.2, 24, 3), T.cream, { depth: 3 }),
    ...solid(poly([[2.6, 24.4], [24, 4.4], [45.4, 24.4], [41.4, 27.6], [6.6, 27.6]], 2.4), T.coral, { depth: 2.8 }),
    ...solid('M19.4 44V34.6Q19.4 30.4 24 30.4T28.6 34.6V44Z', T.teal, { rim: 1.8, depth: 1.6 }),
    ...fill(oval(26.4, 38, 0.9), '#ffe066'),
    ...solid(box(11.4, 31, 5.6, 5.6, 1), tone('#ffe58a', { rim: '#a17a48' }), { rim: 1.5, depth: 0 }),
    ...solid(box(31, 31, 5.6, 5.6, 1), tone('#ffe58a', { rim: '#a17a48' }), { rim: 1.5, depth: 0 }),
  ],
  cheer: [
    ...cord(line([24, 28], [24, 43]), T.wood, 3.4),
    ...Array.from({ length: 11 }, (_, i) => {
      const a = (i * Math.PI * 2) / 11;
      return solid(leaf(24, 19, 24 + Math.cos(a) * 19.6, 19 + Math.sin(a) * 17, 5), i % 2 ? T.berry : T.honey, { rim: 1.6, depth: 1.2 });
    }).flat(),
    ...solid(oval(24, 19, 5.4), T.coral, { rim: 1.7, depth: 1.2 }),
  ],
} satisfies Record<EmoteId, Drawing>;
export const emoteIcons = Object.fromEntries(Object.entries(emotes).map(([k, d]) => [`emote-${k}`, d])) as Record<`emote-${EmoteId}`, Drawing>;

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
  const upper = 'M7 14.4C10.4 18 16 17.4 19 12.4C22.4 12 24.6 13.4 26 16.4C29.4 22.6 35 24.4 40.6 26C44 27 45.2 30 45 34H4.4C4 26.4 4.4 19.4 7 14.4Z';
  return [
    ...solid(upper, c, { depth: 2.8 }),
    ...solid('M32.4 34C33.4 28 37.4 25.6 41 26.2C44 27 45.2 30 45 34Z', T.cream, { rim: 1.8, depth: 1.4 }),
    ...stroke(line([22.4, 18.6], [18, 21.4]) + line([25.6, 22.4], [21.4, 25.6]) + line([30, 25], [26.4, 28.6]), '#fff3d9', 2.3),
    ...solid(box(3, 33, 43, 7.4, 3.6), T.white, { depth: 1.8 }),
    ...stroke(line([10, 37], [36, 37]), c.base, 1.7),
  ];
}

// ---------------------------------------------------------------- wardrobe drawers

const slots = {
  hat: [
    ...solid(twin(24, [[24, 7], [35, 10.6], [40.4, 22], [40, 31], [24, 33]]), T.teal, { depth: 3.4 }),
    ...stroke('M14.6 13L14 30M24 8V31M33.4 13L34 30', T.teal.rim, 1.4, 0.45),
    ...solid(box(5.6, 27, 36.8, 11.4, 5), T.cream, { depth: 2.4 }),
    ...stroke('M13 30V35.4M20.4 30V35.4M27.6 30V35.4M35 30V35.4', T.cream.shade, 2.6),
    ...solid(scallop(24, 7.6, 5.6, 7, 1), T.coral, { rim: 1.9, depth: 1.6 }),
  ],
  outfit: [
    ...solid('M16 6.4L4 13.4Q2.4 14.6 3 16.6L6.4 25.4Q7.4 27 9.2 26.4L13 25V40Q13 43.4 16.4 43.4H31.6Q35 43.4 35 40V25L38.8 26.4Q40.6 27 41.6 25.4L45 16.6Q45.6 14.6 44 13.4L32 6.4Q30 12.4 24 12.4T16 6.4Z', T.honey, { depth: 3 }),
    ...inside('M16 6.4L4 13.4Q2.4 14.6 3 16.6L6.4 25.4Q7.4 27 9.2 26.4L13 25V40Q13 43.4 16.4 43.4H31.6Q35 43.4 35 40V25L38.8 26.4Q40.6 27 41.6 25.4L45 16.6Q45.6 14.6 44 13.4L32 6.4Q30 12.4 24 12.4T16 6.4Z', stroke('M10 23.4H38M10 33.4H38', T.coral.base, 4.4)),
    ...stroke('M16 6.4L4 13.4Q2.4 14.6 3 16.6L6.4 25.4Q7.4 27 9.2 26.4L13 25V40Q13 43.4 16.4 43.4H31.6Q35 43.4 35 40V25L38.8 26.4Q40.6 27 41.6 25.4L45 16.6Q45.6 14.6 44 13.4L32 6.4Q30 12.4 24 12.4T16 6.4Z', T.honey.rim, 2.1),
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
  ribbon: [
    ...solid('M20.4 25L12 44L18 41.4L21.4 46L27 28Z', T.berry, { rim: 1.9, depth: 1.8 }),
    ...solid('M27.6 25L36 44L30 41.4L26.6 46L21 28Z', T.berry, { rim: 1.9, depth: 1.8 }),
    ...solid('M24 19C17 6.6 3.6 6.4 3.6 14.4V25C3.6 32.6 17 31.6 24 21Z', T.berry, { depth: 2.8 }),
    ...solid('M24 19C31 6.6 44.4 6.4 44.4 14.4V25C44.4 32.6 31 31.6 24 21Z', T.berry, { depth: 2.8 }),
    ...stroke('M9 17.4Q14 17.4 18.4 20M39 17.4Q34 17.4 29.6 20', T.berry.rim, 1.6, 0.5),
    ...solid(box(18.4, 14.4, 11.2, 11.6, 4), T.pink, { rim: 1.9, depth: 1.6 }),
  ],
  trail: [...place(paw(T.coral), 15, 33, 25, -14), ...place(paw(T.teal), 33, 15, 25, 16)],
  globe: tabIcons['tab-globe'],
} satisfies Record<CosmeticSlot, Drawing>;
export const slotIcons = Object.fromEntries(Object.entries(slots).map(([k, d]) => [`slot-${k}`, d])) as Record<`slot-${CosmeticSlot}`, Drawing>;

export function paw(c: Tone): Drawing {
  return [
    ...solid(twin(24, [[24, 20.6], [31, 23.4], [37, 32], [35, 40.4], [24, 39.4]]), c, { rim: 3, depth: 3 }),
    ...solid(oval(9.4, 22.4, 4.8, 6.6, -26), c, { rim: 3, depth: 2 }),
    ...solid(oval(18.4, 11.6, 5, 7, -8), c, { rim: 3, depth: 2 }),
    ...solid(oval(29.6, 11.6, 5, 7, 8), c, { rim: 3, depth: 2 }),
    ...solid(oval(38.6, 22.4, 4.8, 6.6, 26), c, { rim: 3, depth: 2 }),
  ];
}
