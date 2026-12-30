/** The sun that does not want to go to bed, and one fire for everybody. */
import type { Drawing, Point } from '../../../ui/icons/draw.ts';
import { arc, curve, drop, inside, oval, line as straight } from '../../../ui/icons/draw.ts';
import { field, grain, hatch, press, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#4f1a1c';
const RUST = '#e0633d';
const AMBER = '#ffb43c';
const LEMON = '#ffdf70';
const CREAM = '#fff4d6';
const DUSK = '#8a3a52';
const NIGHT = '#5b2a55';
const FLAME = '#f2542d';
const WOOD = '#8a5236';

const SKY = field(4, 4, 312, 262, 67);
const SUN = [160, 112] as const;
const FAR = 'M-10 196C34 170 84 168 124 186C170 166 232 160 330 190V280H-10Z';
const NEAR = 'M-10 222C60 204 120 214 160 216C214 218 270 206 330 218V280H-10Z';

/** The rays of an old almanac: a straight one, a wavy one, and so on. */
function crown(inner: number, outer: number, count: number): { straight: string; wavy: string } {
  const point = (radius: number, angle: number): Point => [
    Math.round((SUN[0] + Math.cos(angle) * radius) * 10) / 10,
    Math.round((SUN[1] + Math.sin(angle) * radius) * 10) / 10,
  ];
  const step = (Math.PI * 2) / count;
  const rays = { straight: '', wavy: '' };
  for (let i = 0; i < count; i++) {
    const middle = i * step - Math.PI / 2;
    const half = step * 0.4;
    if (i % 2 === 0) {
      rays.straight += `${straight(point(inner, middle - half), point(outer, middle), point(inner, middle + half))}Z`;
      continue;
    }
    const edge = (side: -1 | 1): Point[] =>
      Array.from({ length: 6 }, (_, k) => {
        const t = k / 6;
        const lean = Math.sin(t * Math.PI * 2) * 0.05;
        return point(inner + (outer - inner) * 0.94 * t, middle + lean + side * half * (1 - t) ** 0.7);
      });
    rays.wavy += `${curve([...edge(-1), point(inner + (outer - inner) * 0.94, middle + 0.02), ...edge(1).reverse()])}Z`;
  }
  return rays;
}

export function longLight(): Print {
  const { flat, line, piece, shade, limb, dark } = press(INK);
  const rays = crown(62, 110, 24);
  const disc = oval(...SUN, 62);
  const [x, y] = SUN;
  const marshmallow = (cx: number, cy: number, turn: number): Drawing => [
    ...piece(oval(cx, cy, 11, 8.4, turn), CREAM, 2.6),
    ...line(arc(cx, cy, 5.6, turn + 200, turn + 300), 1.6),
  ];
  return {
    bend: 'dome',
    inks: { key: INK, second: AMBER, third: FLAME },
    layers: [
      {
        marks: [
          { d: SKY, fill: RUST },
          ...inside(SKY, [
            {
              d: ridges(x, y, 122, 250, { rows: 6, per: 38, long: 18, belly: 1.3, seed: 77 }),
              fill: LEMON,
              opacity: 0.75,
            },
            // where the evening is long the stars wait on the other side of the world
            ...[
              [26, 26],
              [58, 48],
              [292, 30],
              [262, 56],
              [30, 96],
              [296, 98],
            ].map(([sx, sy], i) => ({
              d: `M${sx} ${sy! - 7}L${sx! + 1.8} ${sy! - 1.8}L${sx! + 7} ${sy}L${sx! + 1.8} ${sy! + 1.8}L${sx} ${sy! + 7}L${sx! - 1.8} ${sy! + 1.8}L${sx! - 7} ${sy}L${sx! - 1.8} ${sy! - 1.8}Z`,
              fill: CREAM,
              opacity: i % 2 ? 0.7 : 1,
            })),
          ]),
        ],
      },
      {
        life: 'turn',
        about: [x, y],
        marks: [
          ...flat(rays.wavy, LEMON),
          ...line(rays.wavy, 2.2),
          ...flat(rays.straight, AMBER),
          ...line(rays.straight, 2.4),
        ],
      },
      {
        marks: [
          ...piece(disc, LEMON, 3.2),
          ...shade(disc, hatch(x + 56, y + 14, 34, 96, { gap: 6, belly: 1.3, seed: 5 }), AMBER),
          // wide awake, and it looks down at the fire
          { d: oval(x - 39, y + 15, 10, 7), fill: '#ff9a5c' },
          { d: oval(x + 39, y + 15, 10, 7), fill: '#ff9a5c' },
          ...[-22, 22].flatMap((side) => [
            ...dark(oval(x + side, y - 3, 6.4, 8.4)),
            { d: oval(x + side - 2, y - 6.4, 2.2, 2.8), fill: CREAM },
            { d: oval(x + side + 2.2, y + 1, 1.2, 1.4), fill: CREAM },
            ...line(arc(x + side, y - 13, 9, 215, 325), 2.8),
          ]),
          ...line(arc(x, y + 5, 4.4, 20, 160), 2.4),
          ...piece(
            `M${x - 19} ${y + 18}Q${x} ${y + 24} ${x + 19} ${y + 18}C${x + 17} ${y + 41} ${x - 17} ${y + 41} ${x - 19} ${y + 18}Z`,
            INK,
            2.8,
          ),
          {
            d: oval(x, y + 36, 10, 6),
            fill: FLAME,
            clip: `M${x - 19} ${y + 18}Q${x} ${y + 24} ${x + 19} ${y + 18}C${x + 17} ${y + 41} ${x - 17} ${y + 41} ${x - 19} ${y + 18}Z`,
          },
          ...inside(SKY, [
            ...piece(FAR, DUSK, 2.8),
            { d: grain(4, 180, 312, 40, 50, 15), fill: RUST, clip: FAR },
            ...piece(NEAR, NIGHT, 2.8),
            { d: grain(4, 222, 312, 44, 60, 25), fill: DUSK, clip: NEAR },
            { d: screen(160, 232, 24, 92, 8, 3), fill: AMBER, clip: NEAR },
          ]),
          ...limb(straight([124, 258], [186, 244]), WOOD, 9),
          ...limb(straight([134, 244], [198, 258]), WOOD, 9),
        ],
      },
      {
        life: 'flicker',
        about: [160, 250],
        marks: [
          ...piece(drop(160, 178, 27, 250), FLAME, 3),
          ...piece(drop(137, 206, 13, 248), AMBER, 2.6),
          ...piece(drop(184, 202, 13, 248), AMBER, 2.6),
          ...flat(drop(161, 202, 17, 250), AMBER),
          { d: drop(161, 222, 9, 249), fill: CREAM },
        ],
      },
      {
        marks: [
          // sticks and arms come in from both sides
          ...inside(SKY, [
            ...limb(straight([-4, 246], [112, 206]), WOOD, 3.4, 2.2),
            ...limb(straight([324, 240], [208, 202]), WOOD, 3.4, 2.2),
            ...limb(
              curve([
                [-10, 262],
                [16, 252],
                [34, 236],
              ]),
              '#2f9c94',
              14,
            ),
            ...limb(
              curve([
                [330, 256],
                [304, 248],
                [288, 231],
              ]),
              '#d8537f',
              14,
            ),
          ]),
          ...marshmallow(116, 205, -18),
          ...marshmallow(204, 201, 18),
          ...piece(oval(38, 233, 9), '#8a5638', 2.6),
          ...piece(oval(284, 228, 9), '#f3c9a4', 2.6),
          { d: worn(4, 4, 312, 262, 90, 83), fill: CREAM, opacity: 0.55 },
        ],
      },
    ],
  };
}
