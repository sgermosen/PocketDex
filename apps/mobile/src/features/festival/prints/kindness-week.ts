/** One umbrella for two, held by both of them. */
import type { Drawing } from '../../../ui/icons/draw.ts';
import { heart, inside, oval, line as straight } from '../../../ui/icons/draw.ts';
import { neighbour } from './people.ts';
import { field, grain, press, screen, seeded, worn } from './press.ts';
import type { Print } from './print.ts';

const INK = '#22305f';
const RAINY = '#4f68b2';
const LIGHTER = '#6480c6';
const PEACH = '#ffd9b0';
const RED = '#ef5057';
const CREAM = '#fff6e4';
const LEMON = '#ffd04f';
const WATER = '#bfe0f7';
const TEAL = '#2f9c94';

const SKY = field(4, 4, 312, 262, 151);
const TOP = [160, 24] as const;
const STREET = 'M-10 222C70 212 250 212 330 222V280H-10Z';
const DOME =
  'M34 128C36 62 92 30 160 30C228 30 284 62 286 128C272 116 252 116 244 128C234 114 212 113 202 126C192 112 170 112 160 126C150 112 128 112 118 126C108 113 86 114 76 128C68 116 48 116 34 128Z';

/** After so many points down, and a third of that to the left, the rain looks as before. */
const RAIN = { down: 168, left: 50.4 } as const;

/** Rain falls in lines, all of them leaning the same way. */
function rain(seed: number): string {
  const random = seeded(seed);
  const n = (v: number): number => Math.round(v * 10) / 10;
  const drops = Array.from({ length: 16 }, (_, i) => ({
    x: (i % 2) * (RAIN.left / 2) + random() * 18,
    y: Math.floor(i / 2) * (RAIN.down / 8) + random() * 15,
    long: 7 + random() * 8,
  }));
  let d = '';
  for (let row = -1; row <= 1; row++)
    for (let column = -1; column <= 9; column++)
      for (const { x, y, long } of drops)
        d += `M${n(x + column * RAIN.left - row * RAIN.left)} ${n(y + row * RAIN.down)}l${n(-long * 0.3)} ${n(long)}`;
  return d;
}

export function kindnessWeek(): Print {
  const tools = press(INK);
  const { flat, line, piece, limb } = tools;
  /** A drop that has met something: three small lines that jump away. */
  const splash = (x: number, y: number, turn = 0): Drawing => {
    const jump = [-52, 0, 52].map((lean) => {
      const a = ((lean + turn - 90) * Math.PI) / 180;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      return straight([x + cos * 5, y + sin * 5], [x + cos * 11, y + sin * 11]);
    });
    return [...line(jump.join(''), 4.4), { d: jump.join(''), stroke: WATER, width: 2 }];
  };
  const under = 'M54 96H266L300 236H20Z';
  return {
    bend: 'dome',
    inks: { key: INK, second: RED, third: LEMON },
    layers: [
      {
        marks: [
          { d: SKY, fill: RAINY },
          ...inside(SKY, [
            // clouds, one bank behind the other
            {
              d: 'M-10 60C10 40 34 44 44 58C56 30 100 30 112 54C126 36 156 38 166 56C182 34 220 36 230 58C246 40 274 42 284 60C298 48 320 50 330 62V-10H-10Z',
              fill: LIGHTER,
            },
            {
              d: 'M-10 32C14 18 36 22 46 34C60 14 92 16 104 32C122 18 150 20 160 34C178 16 212 18 222 34C240 20 270 22 280 36C296 26 318 28 330 38V-10H-10Z',
              fill: '#7e98d6',
            },
          ]),
        ],
      },
      { life: 'stream', by: [-RAIN.left, RAIN.down], marks: [{ d: rain(5), stroke: WATER, width: 2 }] },
      {
        marks: [
          ...inside(SKY, [
            // where the umbrella is, it does not rain
            { d: under, fill: PEACH },
            { d: screen(160, 128, 40, 150, 9, 2.8), fill: CREAM, clip: under },
            ...piece(STREET, '#3b4c8c', 3),
            { d: grain(4, 228, 312, 36, 60, 12), fill: LIGHTER },
            ...piece(oval(160, 250, 104, 13), WATER, 2.8),
            ...line('M92 250C108 244 128 244 140 248M176 254C194 258 216 256 230 250', 1.8),
          ]),
        ],
      },
      {
        life: 'sway',
        about: [162, 176],
        marks: [
          ...limb(straight([162, 30], [162, 176]), '#d9a066', 4.6),
          ...piece(DOME, RED, 3.2),
          ...flat(
            'M160 30C132 44 116 82 118 126C128 112 150 112 160 126C170 112 192 112 202 126C204 82 188 44 160 30Z',
            CREAM,
          ),
          ...line(
            'M160 30C132 44 116 82 118 126M160 30C188 44 204 82 202 126M160 30C108 46 78 84 76 128M160 30C212 46 242 84 244 128M160 30V126',
            2.4,
          ),
          { d: 'M58 92C64 74 80 58 98 50', stroke: '#ff9a96', width: 5 },
          ...line(DOME, 3.2),
          ...splash(43, 82, -62),
          ...splash(84, 46, -34),
          ...splash(206, 34, 16),
          ...splash(262, 64, 46),
          ...piece(heart(TOP[0], TOP[1] - 3, 19), LEMON, 2.8),
        ],
      },
      {
        marks: [
          ...neighbour(tools, {
            x: 108,
            y: 246,
            tall: 120,
            skin: '#8a5638',
            hair: '#d8d3dc',
            cut: 'curls',
            coat: TEAL,
            legs: '#5b3a5c',
            shoes: '#5b3a2a',
            left: [76, 206],
            right: [158, 172],
            look: 0.7,
            cheeks: '#d8644e',
          }),
          ...neighbour(tools, {
            x: 212,
            y: 248,
            tall: 92,
            child: true,
            skin: '#f0c39c',
            hair: '#5b3423',
            cut: 'bob',
            coat: LEMON,
            legs: '#5b74b8',
            shoes: RED,
            left: [167, 178],
            right: [244, 214],
            look: -0.7,
            open: true,
            cheeks: '#f08a6a',
          }),
          { d: worn(4, 4, 312, 262, 90, 157), fill: CREAM, opacity: 0.55 },
        ],
      },
    ],
  };
}
