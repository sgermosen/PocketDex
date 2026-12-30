/** Three ice lollies march through the summer, faster than they melt. */
import type { Drawing, Point } from '../../../ui/icons/draw.ts';
import { box, curve, inside, oval, poly, line as straight } from '../../../ui/icons/draw.ts';
import { field, grain, hatch, press, rays, ridges, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#133a58';
const TEAL = '#2bb3c6';
const AQUA = '#5cc9d6';
const CREAM = '#fff6dc';
const APRICOT = '#ffc48a';
const SAND = '#f4a45f';
const RED = '#f4525f';
const LEMON = '#ffd84a';
const GREEN = '#5cbf6a';
const VIOLET = '#8d6ad0';
const STICK = '#e9c48d';

const SKY = field(4, 4, 312, 262, 91);
const SUN = [160, 214] as const;
const ROAD = 'M-10 220C70 206 250 206 330 220V280H-10Z';
const ROPE: readonly Point[] = [
  [2, 18],
  [80, 40],
  [160, 46],
  [240, 40],
  [318, 18],
];

interface Lolly {
  /** Between its feet, on the street. */
  x: number;
  y: number;
  /** How high the ice is. */
  h: number;
  /** One above the other. */
  flavours: readonly [string, string];
  /** How far it lifts its feet. */
  step: number;
  /** Somebody has tasted it. */
  bitten?: boolean;
}

export function icePopParade(): Print {
  const { flat, line, piece, dark, shade, limb, smile } = press(INK);
  /** Ice on two legs. */
  const lolly = ({ x, y, h, flavours: [above, below], step, bitten = false }: Lolly, arms: Drawing): Drawing => {
    const [w, foot] = [h * 0.62, y - 40];
    const top = foot - h;
    const round = bitten
      ? `A${w / 2} ${w / 2} 0 0 1 ${x + w * 0.08} ${top + 0.6}a${w * 0.14} ${w * 0.14} 0 0 0 ${w * 0.1} ${w * 0.22}a${w * 0.13} ${w * 0.13} 0 0 0 ${w * 0.18} ${w * 0.14}a${w * 0.12} ${w * 0.12} 0 0 0 ${w * 0.14} ${w * 0.16}`
      : `A${w / 2} ${w / 2} 0 0 1 ${x + w / 2} ${top + w / 2}`;
    const ice = `M${x - w / 2} ${foot - 5}V${top + w / 2}${round}V${foot - 5}Q${x + w / 2} ${foot} ${x + w / 2 - 6} ${foot}H${x - w / 2 + 6}Q${x - w / 2} ${foot} ${x - w / 2} ${foot - 5}Z`;
    const melt = `M${x - w / 2 - 4} ${foot - h * 0.42}C${x - w * 0.36} ${foot - h * 0.5} ${x - w * 0.3} ${foot - h * 0.26} ${x - w * 0.16} ${foot - h * 0.3}C${x} ${foot - h * 0.34} ${x + w * 0.04} ${foot - h * 0.14} ${x + w * 0.18} ${foot - h * 0.2}C${x + w * 0.3} ${foot - h * 0.24} ${x + w * 0.34} ${foot - h * 0.44} ${x + w / 2 + 4} ${foot - h * 0.4}V${foot + 8}H${x - w / 2 - 4}Z`;
    const boot = (bx: number, by: number): Drawing =>
      piece(
        `M${bx - 6} ${by - 15}H${bx + 6}V${by - 6}C${bx + 14} ${by - 6} ${bx + 16} ${by} ${bx + 14} ${by}H${bx - 6}Z`,
        '#7a4a34',
        2.4,
      );
    return [
      ...limb(straight([x - 9, foot - 2], [x - 11 - step, y - 12]), STICK, 6),
      ...boot(x - 11 - step, y - (step > 0 ? 3 : 0)),
      ...limb(straight([x + 9, foot - 2], [x + 12 + step, y - 14 - step * 0.5]), STICK, 6),
      ...boot(x + 12 + step, y - step * 0.7),
      ...piece(ice, above, 3),
      ...inside(ice, [
        ...flat(melt, below),
        ...line(melt, 2.4),
        // the two grooves that every mould leaves
        ...line(`M${x - w * 0.16} ${foot - h * 0.12}v${h * 0.08}M${x + w * 0.16} ${foot - h * 0.12}v${h * 0.08}`, 2.2),
      ]),
      ...shade(ice, hatch(x + w * 0.48, foot - h * 0.36, w * 0.3, h * 0.7, { gap: 6, belly: 1.2, seed: x })),
      { d: oval(x - w * 0.27, foot - h * 0.76, w * 0.06, h * 0.13, 12), fill: CREAM },
      ...line(ice, 3),
      ...smile(x, foot - h * 0.58, h * 0.115, { cheeks: CREAM, open: true, look: 0.5 }),
      ...arms,
    ];
  };
  const flag = 'M280 116C292 108 300 122 314 112V142C300 152 292 138 280 146Z';
  const pennants = Array.from({ length: 9 }, (_, i) => {
    const t = (i + 0.5) / 9;
    const x = 2 + 316 * t;
    const y = 18 + 28.5 * (1 - (2 * t - 1) ** 2);
    return piece(
      poly(
        [
          [x - 13, y - 1],
          [x + 13, y - 1],
          [x, y + 24],
        ],
        2,
      ),
      [RED, LEMON, CREAM, VIOLET, GREEN][i % 5]!,
      2.2,
    );
  }).flat();
  return {
    bend: 'hop',
    inks: { key: INK, second: '#ff7d86', third: '#2bb3c6' },
    layers: [
      {
        marks: [
          { d: SKY, fill: TEAL },
          ...inside(SKY, [
            { d: rays(...SUN, 0, 360, 26, { turn: 3 }), fill: AQUA },
            { d: ridges(...SUN, 150, 290, { rows: 5, per: 40, long: 16, seed: 44 }), fill: CREAM, opacity: 0.55 },
            ...piece(oval(...SUN, 118), APRICOT, 3),
            { d: screen(SUN[0], SUN[1], 60, 116, 8.4, 3), fill: CREAM },
            ...piece(ROAD, SAND, 3),
            { d: grain(4, 222, 312, 44, 60, 19), fill: INK, opacity: 0.6, clip: ROAD },
          ]),
          ...line(curve(ROPE), 2.2),
          ...pennants,
          { d: worn(4, 4, 312, 262, 90, 101), fill: CREAM, opacity: 0.6 },
        ],
      },
      {
        life: 'hop',
        after: 0,
        marks: lolly({ x: 62, y: 240, h: 92, flavours: [LEMON, GREEN], step: 5 }, [
          // the trumpet
          ...limb('M36 158Q28 142 48 134', LEMON, 7),
          ...limb('M86 158Q100 150 88 138', LEMON, 7),
          ...piece('M46 128L92 128L112 114V150L92 137L46 137Z', '#f2b344', 2.6),
          ...piece(oval(112, 132, 5, 18), '#ffe08a', 2.6),
        ]),
      },
      {
        life: 'hop',
        after: 0.33,
        marks: lolly({ x: 156, y: 244, h: 104, flavours: [RED, CREAM], step: 6, bitten: true }, [
          // the drum
          ...piece(box(130, 178, 54, 34, 4), CREAM, 2.8),
          ...line('M130 182L144 208L157 182L170 208L184 182', 2.2),
          ...piece(oval(157, 178, 27, 7), '#ffe9b8', 2.8),
          ...limb('M126 164Q116 172 132 164', RED, 7),
          ...line(straight([130, 164], [150, 174]), 4),
          ...limb('M188 164Q198 158 184 152', RED, 7),
          ...line(straight([186, 152], [168, 172]), 4),
        ]),
      },
      {
        life: 'hop',
        after: 0.66,
        marks: lolly({ x: 252, y: 240, h: 92, flavours: [VIOLET, '#ff9fb4'], step: 5 }, [
          ...line(straight([282, 196], [280, 104]), 4.4),
          ...piece(flag, RED, 2.6),
          ...dark(oval(280, 103, 4)),
          ...limb('M276 164Q290 168 281 154', VIOLET, 7),
          ...limb('M228 160Q214 170 226 178', VIOLET, 7),
        ]),
      },
    ],
  };
}
