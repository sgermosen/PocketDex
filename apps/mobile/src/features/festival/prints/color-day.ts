/** A hand that has just been in every pot of paint, on a day that is exactly as long as its night. */
import type { Drawing, Point } from '../../../ui/icons/draw.ts';
import { arc, blob, inside, oval, star, line as straight } from '../../../ui/icons/draw.ts';
import { dot, field, hatch, press, rays, ridges, seeded, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#241f5e';
const DAY = '#5a9bf0';
const LIGHT_DAY = '#7db4f7';
const NIGHT = '#37307f';
const CREAM = '#fff6df';
const PINK = '#ff5d8f';
const ORANGE = '#ff9a3d';
const LEMON = '#ffd83d';
const GREEN = '#48b86a';
const AQUA = '#33c3cf';
const VIOLET = '#9a5fd6';

const SKY = field(4, 4, 312, 262, 37);
/** From the palm to the tip of every finger, and how thick it is. */
const FINGERS: readonly (readonly [Point, Point, number, string])[] = [
  [[134, 184], [84, 146], 30, PINK],
  [[138, 146], [122, 72], 28, ORANGE],
  [[158, 140], [156, 52], 29, LEMON],
  [[178, 144], [192, 66], 28, GREEN],
  [[194, 160], [224, 98], 24, AQUA],
];
const PALM = blob([
  [128, 146],
  [160, 132],
  [196, 146],
  [204, 184],
  [188, 222],
  [160, 232],
  [132, 222],
  [120, 190],
]);

/** Paint that has landed: a round spot, arms with a drop at the end, and some that flew further. */
function splash(x: number, y: number, r: number, colour: string, seed: number): Drawing {
  const random = seeded(seed);
  const spot = (px: number, py: number, size: number): string => dot(px, py, Math.round(size * 10) / 10);
  const arms = Array.from({ length: 8 }, (_, i) => {
    const angle = (i * Math.PI) / 4 + random() * 0.5;
    const far = r * (0.74 + random() * 0.5);
    const tip: Point = [x + Math.cos(angle) * far, y + Math.sin(angle) * far];
    const lost = r * (1.42 + random() * 0.4);
    return {
      d: straight([x, y], tip),
      thick: r * (0.24 + random() * 0.14),
      tip,
      size: r * (0.17 + random() * 0.09),
      lost: i % 2 ? spot(x + Math.cos(angle) * lost, y + Math.sin(angle) * lost, r * (0.08 + random() * 0.1)) : '',
    };
  });
  const paint = (more: number, ink: string): Drawing => [
    ...arms.map(({ d, thick }) => ({ d, stroke: ink, width: thick + more * 2 })),
    {
      d: spot(x, y, r * 0.62 + more) + arms.map(({ tip, size }) => spot(...tip, size + more)).join(''),
      fill: ink,
    },
  ];
  const lost = arms.map((arm) => arm.lost).join('');
  return [
    ...paint(2.4, INK),
    { d: lost, fill: colour, stroke: INK, width: 2 },
    ...paint(0, colour),
    { d: oval(x - r * 0.22, y - r * 0.26, r * 0.17, r * 0.1, -36), fill: CREAM, opacity: 0.9 },
  ];
}

export function colorDay(): Print {
  const { piece } = press(INK);
  /** The lines of a skin: rings on the tip, creases below. They are left free of paint. */
  const skin = ([[x, y], [tx, ty], thick]: (typeof FINGERS)[number]): Drawing => {
    const turn = (Math.atan2(ty - y, tx - x) * 180) / Math.PI;
    const share = (k: number): Point => [x + (tx - x) * k, y + (ty - y) * k];
    const crease = (k: number): string => {
      const [mx, my] = share(k);
      const a = ((turn + 90) * Math.PI) / 180;
      const half = thick * 0.3;
      return straight(
        [mx - Math.cos(a) * half, my - Math.sin(a) * half],
        [mx + Math.cos(a) * half, my + Math.sin(a) * half],
      );
    };
    return [
      {
        d: [4, 7.4, 10.8].map((r) => arc(tx, ty, r, turn - 128, turn + 128)).join(''),
        stroke: CREAM,
        width: 1.5,
        opacity: 0.9,
      },
      { d: crease(0.36) + crease(0.64), stroke: CREAM, width: 1.7, opacity: 0.9 },
    ];
  };
  const splashes = [
    splash(44, 128, 21, PINK, 5),
    splash(268, 166, 24, ORANGE, 8),
    splash(50, 218, 22, GREEN, 13),
    splash(262, 236, 15, VIOLET, 21),
  ];
  const half = 'M160 -10H330V280H160Z';
  return {
    bend: 'hop',
    inks: { key: INK, second: PINK, third: ORANGE },
    layers: [
      {
        marks: [
          { d: SKY, fill: DAY },
          ...inside(SKY, [
            { d: rays(160, 150, 0, 330, 26, { turn: 3 }), fill: LIGHT_DAY },
            { d: half, fill: NIGHT },
            { d: ridges(160, 150, 104, 240, { rows: 6, per: 30, long: 15, seed: 12 }), fill: CREAM, opacity: 0.32 },
            // the sun of the day looks out on the left, the moon of the night on the right
            ...piece(star(22, 22, 58, 40, 12, 3), LEMON, 2.6),
            ...piece(oval(22, 22, 34), '#ffe88a', 2.6),
            ...piece(
              'M282 18C262 22 250 42 258 60C266 78 288 84 304 72C286 72 274 60 274 44C274 34 277 25 282 18Z',
              '#ffe88a',
              2.6,
            ),
            ...[
              [222, 30, 6],
              [300, 108, 5],
              [236, 200, 4.6],
              [196, 20, 3.6],
              [304, 204, 4],
            ].flatMap(([x, y, r]) => [{ d: star(x!, y!, r!, r! * 0.45, 4, 1), fill: CREAM }]),
          ]),
          ...splashes[0]!,
          ...splashes[3]!,
          { d: worn(4, 4, 312, 262, 90, 53), fill: CREAM, opacity: 0.5 },
        ],
      },
      { life: 'twinkle', after: 0.1, marks: splashes[1]! },
      { life: 'twinkle', after: 0.6, marks: splashes[2]! },
      {
        life: 'sway',
        about: [160, 250],
        marks: [
          // so much paper around it that it stands on the day and on the night
          ...FINGERS.map(([from, to, thick]) => ({ d: straight(from, to), stroke: INK, width: thick + 15 })),
          { d: PALM, fill: INK, stroke: INK, width: 15 },
          ...FINGERS.map(([from, to, thick]) => ({ d: straight(from, to), stroke: CREAM, width: thick + 9 })),
          { d: PALM, fill: CREAM, stroke: CREAM, width: 9 },
          ...FINGERS.map(([from, to, thick, colour]) => ({ d: straight(from, to), stroke: colour, width: thick })),
          { d: PALM, fill: VIOLET },
          {
            d: hatch(196, 200, 44, 70, { gap: 6.4, turn: 24, belly: 1, seed: 6 }),
            fill: INK,
            opacity: 0.55,
            clip: PALM,
          },
          ...FINGERS.flatMap(skin),
          {
            d: 'M126 176C140 160 172 154 198 162M124 196C144 180 164 184 172 224M140 158C136 176 138 200 150 222',
            stroke: CREAM,
            width: 2,
            opacity: 0.95,
          },
          { d: worn(118, 60, 100, 170, 46, 9), fill: CREAM, opacity: 0.9 },
        ],
      },
    ],
  };
}
