/** Two who hold each other by the hand, and above them the largest lantern of the street. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { box, curve, heart, inside, line as straight, oval, star } from '../../../ui/icons/draw.ts';
import { neighbour } from './people.ts';
import { field, hatch, press, rings, screen, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#2b184e';
const VIOLET = '#4a3486';
const LILAC = '#6a4fa6';
const ORANGE = '#ff9a6b';
const AMBER = '#ffc04f';
const CREAM = '#fff0cf';
const RED = '#dd4a50';
const TEAL = '#2ba39a';

const SKY = field(4, 4, 312, 262, 23);
const MIDDLE = [160, 82] as const;
const HILL = 'M-10 236C50 214 110 220 160 222C214 220 270 212 330 234V280H-10Z';

export function lanternFriends(): Print {
  const tools = press(INK);
  const { flat, line, piece, dark, shade } = tools;
  const [cx, cy] = MIDDLE;
  /** A small lantern on a thread: its shape, and the light in it. */
  const small = (x: number, y: number, shape: string, colour: string): Drawing => [
    ...line(straight([x, y - 22], [x, y - 12]), 1.8),
    ...piece(shape, colour, 2.4),
    ...dark(box(x - 6, y - 15, 12, 4.4, 1.6)),
    ...line(straight([x, y + 13], [x, y + 21]), 2),
  ];
  const floating = (x: number, y: number, size: number, colour: string): Drawing => [
    ...piece(oval(x, y, size, size * 1.12), colour, 2),
    ...dark(box(x - size * 0.4, y - size * 1.3, size * 0.8, size * 0.32, 1)),
    ...line(straight([x, y + size * 1.1], [x, y + size * 1.7]), 1.6),
  ];
  const body = oval(cx, cy, 58, 48);
  return {
    bend: 'wave',
    inks: { key: INK, second: ORANGE, third: RED },
    layers: [
      {
        marks: [
          { d: SKY, fill: VIOLET },
          ...inside(SKY, [
            { d: rings(cx, cy, 82, 330, 7), fill: LILAC, holes: true },
            { d: screen(cx, cy, 56, 104, 8.4, 3.2), fill: AMBER },
            ...piece(HILL, '#3b2a6e', 2.6),
            { d: hatch(160, 252, 300, 26, { gap: 7, belly: 0.9, seed: 8 }), fill: LILAC, opacity: 0.7, clip: HILL },
          ]),
          ...floating(34, 40, 13, ORANGE),
          ...floating(66, 92, 9, AMBER),
          ...floating(286, 46, 14, TEAL),
          ...floating(250, 98, 9, RED),
          ...floating(94, 30, 8, TEAL),
          ...floating(232, 26, 8, AMBER),
          ...neighbour(tools, {
            x: 108,
            y: 254,
            tall: 104,
            child: true,
            skin: '#8a5638',
            hair: '#2b1a1c',
            cut: 'curls',
            coat: TEAL,
            legs: '#f0b545',
            shoes: RED,
            left: [70, 206],
            right: [158, 214],
            look: 0.8,
            open: true,
            cheeks: '#e0644e',
          }),
          ...neighbour(tools, {
            x: 212,
            y: 254,
            tall: 110,
            child: true,
            skin: '#f3c9a4',
            hair: '#c0562e',
            cut: 'tails',
            coat: ORANGE,
            legs: '#4c62a8',
            shoes: '#5b3a2a',
            left: [160, 212],
            right: [250, 204],
            look: -0.8,
            cheeks: '#f08a6a',
          }),
          // the sticks with their own lanterns
          ...line(straight([70, 206], [36, 140]), 3),
          ...small(36, 166, box(24, 154, 24, 26, 5), AMBER),
          ...dark(heart(36, 168, 11)),
          ...line(straight([250, 204], [286, 140]), 3),
          ...small(286, 166, star(286, 168, 17, 9, 5, 2), RED),
          { d: worn(4, 4, 312, 262, 110, 47), fill: CREAM, opacity: 0.5 },
        ],
      },
      {
        life: 'sway',
        about: [cx, 4],
        marks: [
          ...line(straight([cx, 2], [cx, 32]), 2.4),
          ...piece(body, AMBER, 3),
          ...inside(body, [
            { d: oval(cx, cy, 36, 60), fill: '#ffd98a', move: [1, 1] },
            ...line(
              curve([
                [cx - 20, cy - 52],
                [cx - 40, cy],
                [cx - 20, cy + 52],
              ]),
              1.6,
            ),
            ...line(
              curve([
                [cx + 20, cy - 52],
                [cx + 40, cy],
                [cx + 20, cy + 52],
              ]),
              1.6,
            ),
            { d: hatch(cx + 50, cy + 4, 34, 90, { gap: 6, belly: 1.1, seed: 2 }), fill: INK },
          ]),
          ...line(body, 3),
          ...flat(heart(cx, cy + 3, 46), RED),
          ...line(heart(cx, cy + 3, 46), 2.8),
          { d: oval(cx - 12, cy - 9, 5, 3, -36), fill: CREAM },
          ...piece(box(cx - 24, cy - 54, 48, 9, 3), '#8a3f4e'),
          ...piece(box(cx - 24, cy + 45, 48, 9, 3), '#8a3f4e'),
          ...line(straight([cx, cy + 54], [cx, cy + 62]), 2.4),
          ...piece(oval(cx, cy + 65, 5, 4.4), RED, 2.2),
          ...line(
            `M${cx - 4} ${cy + 70}L${cx - 6} ${cy + 86}M${cx} ${cy + 70}V${cy + 88}M${cx + 4} ${cy + 70}L${cx + 6} ${cy + 86}`,
            2.2,
          ),
        ],
      },
    ],
  };
}
