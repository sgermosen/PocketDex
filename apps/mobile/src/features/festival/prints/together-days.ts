/** The family photo that hangs crooked, because it was never taken as planned. */
import type { Drawing, Point } from '../../../ui/icons/draw.ts';
import { arc, box, inside, oval, star } from '../../../ui/icons/draw.ts';
import type { Neighbour } from './people.ts';
import { head } from './people.ts';
import { dot, field, hatch, press, rays, turned, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#4d1a1f';
const CORAL = '#ee7f66';
const BLUSH = '#f79a7f';
const BUTTER = '#ffe1a8';
const CREAM = '#fff6e2';
const GOLD = '#f2b344';
const RED = '#d2493f';
const TEAL = '#2f9c94';
const PLUM = '#7d4a86';

const WALL = field(4, 4, 312, 262, 57);
const GLASS = box(62, 66, 196, 150, 3);

/** Everybody who came: where the head is, how large, and what each of them wears. */
const FAMILY: readonly (Pick<Neighbour, 'skin' | 'hair' | 'cut' | 'look' | 'open' | 'asleep' | 'wobbly'> & {
  at: Point;
  r: number;
  coat: string;
})[] = [
  { at: [100, 116], r: 19, skin: '#f0c39c', hair: '#c9c3cf', cut: 'bun', coat: PLUM },
  { at: [142, 102], r: 19, skin: '#8a5638', hair: '#2b1a1c', cut: 'curls', coat: GOLD, open: true },
  { at: [187, 100], r: 19, skin: '#e0a878', hair: '#4a2b20', cut: 'short', coat: TEAL, look: 0.6 },
  { at: [226, 116], r: 19, skin: '#c98a5e', hair: '#e9e4ea', cut: 'bald', coat: '#5b74b8' },
  { at: [122, 158], r: 18, skin: '#8a5638', hair: '#2b1a1c', cut: 'tails', coat: RED, open: true },
  { at: [203, 158], r: 18, skin: '#f0c39c', hair: '#c0562e', cut: 'bob', coat: '#4fae92', wobbly: true },
];

/** The flower of the wallpaper. */
const flower = (x: number, y: number): string =>
  Array.from({ length: 5 }, (_, i) => {
    const a = (i * 72 - 90) * (Math.PI / 180);
    return dot(Math.round((x + Math.cos(a) * 5) * 10) / 10, Math.round((y + Math.sin(a) * 5) * 10) / 10, 3.2);
  }).join('');

export function togetherDays(): Print {
  const tools = press(INK);
  const { line, piece, dark, shade } = tools;
  const person = ({ at: [x, y], r, coat, ...who }: (typeof FAMILY)[number]): Drawing => {
    const { behind, front } = head(tools, x, y, r, { ...who, cheeks: '#ef7a5c' });
    const shoulders = `M${x - r * 1.5} 236C${x - r * 1.7} ${y + r * 1.5} ${x - r * 0.8} ${y + r * 0.9} ${x} ${y + r * 0.9}C${x + r * 0.8} ${y + r * 0.9} ${x + r * 1.7} ${y + r * 1.5} ${x + r * 1.5} 236Z`;
    return [...behind, ...piece(shoulders, coat, 2.6), ...front];
  };
  const wallpaper = Array.from({ length: 7 }, (_, row) =>
    Array.from({ length: 8 }, (_, column) => flower(20 + column * 42 + (row % 2) * 21, 20 + row * 40)).join(''),
  ).join('');
  /** The one who has moved, right in front: a dog. */
  const dog: Drawing = [
    ...piece('M140 222C138 196 146 184 162 184C178 184 186 196 184 222Z', '#d79c5e', 2.6),
    ...piece('M142 186C132 186 128 204 136 210C144 208 148 198 148 190Z', '#8a5236', 2.4),
    ...piece('M182 186C192 186 196 204 188 210C180 208 176 198 176 190Z', '#8a5236', 2.4),
    ...piece(oval(162, 204, 12, 9), CREAM, 2.2),
    ...dark(oval(162, 199, 4.4, 3)),
    ...dark(oval(153, 192, 2.2, 2.8)),
    ...dark(oval(171, 192, 2.2, 2.8)),
    ...piece('M158 208H166C167 218 157 218 158 208Z', '#f2708a', 2),
  ];
  return {
    bend: 'dome',
    inks: { key: INK, second: '#f4a13f', third: TEAL },
    layers: [
      {
        marks: [
          { d: WALL, fill: CORAL },
          ...inside(WALL, [
            { d: rays(160, 120, 0, 330, 18, { turn: 5 }), fill: BLUSH },
            { d: wallpaper, fill: BUTTER, opacity: 0.85 },
            // the sideboard, with what always stands on it
            ...piece('M-10 248H330V280H-10Z', '#8a4a3a', 2.8),
            { d: hatch(160, 260, 320, 10, { gap: 5, belly: 0.9, seed: 3 }), fill: INK, clip: 'M-10 248H330V280H-10Z' },
          ]),
          ...piece(oval(160, 20, 5), GOLD, 2.4),
        ],
      },
      {
        life: 'sway',
        about: [160, 20],
        marks: turned(
          [
            ...line('M160 20L92 52M160 20L228 52', 2.2),
            ...piece(box(42, 48, 236, 186, 8), GOLD, 3.2),
            ...shade(
              box(42, 48, 236, 186, 8),
              hatch(160, 226, 230, 12, { gap: 4.6, belly: 0.9, seed: 5 }) +
                hatch(270, 140, 14, 176, { gap: 6, belly: 0.9, seed: 9 }),
            ),
            ...line(box(52, 57, 216, 168, 5), 1.8),
            ...piece(GLASS, BUTTER, 3),
            ...inside(GLASS, [
              { d: rays(160, 150, 0, 170, 24, { turn: 2 }), fill: '#ffd38c' },
              ...FAMILY.slice(0, 4).flatMap(person),
              ...FAMILY.slice(4).flatMap(person),
              ...dog,
              // somebody held the camera, and a thumb has come along
              ...piece('M62 188C82 184 98 194 100 212C100 220 96 226 90 230L50 232Z', '#e8b48c', 2.6),
              ...line(arc(84, 206, 9, 190, 330), 1.8),
            ]),
            ...line(GLASS, 3),
          ],
          160,
          20,
          -3.4,
        ),
      },
      {
        life: 'twinkle',
        marks: [...piece(star(262, 58, 31, 13, 8, 2), CREAM, 2.6), { d: star(262, 58, 15, 6, 8, 1), fill: GOLD }],
      },
      { marks: [{ d: worn(4, 4, 312, 262, 90, 71), fill: CREAM, opacity: 0.6 }] },
    ],
  };
}
