/** The six frames as drawings on a grid that is 100 wide and as high as the picture. No letters in any of them. Pure. */
import type { Drawing, Point, Tone } from '../../ui/icons/draw.ts';
import { box, cord, curve, fill, heart, leaf, oval, place, solid, star, stroke, T, tone } from '../../ui/icons/draw.ts';
import { alpha, mix } from '../../ui/theme/colour-math.ts';

export const FRAMES = ['none', 'paper', 'felt', 'stars', 'hearts', 'sprouts'] as const;
export type FrameId = (typeof FRAMES)[number];

const WIDE = 100;
const n = (value: number): string => String(Math.round(value * 100) / 100);

/** Everything between the edge of the picture and a hole in its middle. A little more at the outside, so that no seam shines through. */
const around = (high: number, hole: string): string => `M-1 -1H${WIDE + 1}V${n(high + 1)}H-1Z${hole}`;

/** A hole whose edge goes in and out in soft waves. */
function waves(high: number, inset: number, wave: number): string {
  const [w, h] = [WIDE - 2 * inset, high - 2 * inset];
  const [across, down] = [Math.round(w / wave), Math.round(h / wave)];
  const corners: Point[] = [
    [inset, inset],
    [WIDE - inset, inset],
    [WIDE - inset, high - inset],
    [inset, high - inset],
  ];
  let d = `M${inset} ${inset}`;
  corners.forEach(([x, y], side) => {
    const [tx, ty] = corners[(side + 1) % 4]!;
    const count = side % 2 ? down : across;
    const radius = Math.hypot(tx - x, ty - y) / count / 2;
    for (let i = 1; i <= count; i++)
      d += `A${n(radius)} ${n(radius * 0.8)} ${side % 2 ? 90 : 0} 0 1 ${n(x + ((tx - x) * i) / count)} ${n(y + ((ty - y) * i) / count)}`;
  });
  return `${d}Z`;
}

/** A thread that is sewn all the way round. */
function sewn(high: number, inset: number, stitch = 3.4, gap = 2.4): string {
  const [w, h] = [WIDE - 2 * inset, high - 2 * inset];
  const run = (x: number, y: number, dx: number, dy: number, length: number): string => {
    const count = Math.max(1, Math.round((length + gap) / (stitch + gap)));
    const step = (length + gap) / count;
    return Array.from({ length: count }, (_, i) => {
      const [a, b] = [i * step, i * step + step - gap];
      return `M${n(x + dx * a)} ${n(y + dy * a)}L${n(x + dx * b)} ${n(y + dy * b)}`;
    }).join('');
  };
  const soft = 2.6;
  return (
    run(inset + soft, inset, 1, 0, w - 2 * soft) +
    run(WIDE - inset, inset + soft, 0, 1, h - 2 * soft) +
    run(inset + soft, high - inset, 1, 0, w - 2 * soft) +
    run(inset, inset + soft, 0, 1, h - 2 * soft)
  );
}

interface Border {
  colour: string;
  hole: string;
  rim: string;
}
/** A border that lies on the picture: a soft shadow on what is below it, its face, and a rim along the hole. */
const border = (high: number, { colour, hole, rim }: Border): Drawing => [
  { d: hole, stroke: '#4a2a12', width: 3.2, opacity: 0.16, move: [0.5, 0.8] },
  { d: around(high, hole), fill: colour, holes: true },
  { d: hole, stroke: rim, width: 0.9 },
];

/** Small things on the border: in the corners big ones, along the edges little ones. */
function sprinkled(
  high: number,
  inset: number,
  big: (x: number, y: number, turn: number) => Drawing,
  little: (x: number, y: number, i: number) => Drawing,
): Drawing {
  const marks: Drawing = [];
  const along = (from: number, to: number, count: number): number[] =>
    Array.from({ length: count }, (_, i) => from + ((to - from) * (i + 1)) / (count + 1));
  along(9, WIDE - 9, 5).forEach((x, i) => marks.push(...little(x, inset, i), ...little(x, high - inset, i + 1)));
  along(9, high - 9, high > 112 ? 6 : 5).forEach((y, i) =>
    marks.push(...little(inset, y, i + 1), ...little(WIDE - inset, y, i)),
  );
  marks.push(
    ...big(8.4, 8.4, -14),
    ...big(WIDE - 8.4, 8.4, 12),
    ...big(WIDE - 8.4, high - 8.4, -10),
    ...big(8.4, high - 8.4, 14),
  );
  return marks;
}

/** Two leaves on a stem that grow out of the lower edge. */
function sprout(x: number, ground: number, tall: number, lean: number, green: Tone): Drawing {
  const top = ground - tall;
  const [tx, reach] = [x + lean, tall * 0.62];
  return [
    ...cord(
      curve([
        [x, ground + 3],
        [x + lean * 0.2, ground - tall * 0.5],
        [tx, top],
      ]),
      green,
      1.5,
      0.7,
    ),
    ...solid(leaf(tx, top + 0.6, tx - reach, top - tall * 0.3, tall * 0.34), green, { rim: 0.9, depth: 1 }),
    ...solid(leaf(tx, top + 0.6, tx + reach * 0.9, top - tall * 0.42, tall * 0.34), T.lime, { rim: 0.9, depth: 1 }),
  ];
}
const flower = (x: number, y: number, size: number, petals: Tone): Drawing => [
  ...[0, 72, 144, 216, 288].flatMap((angle) => {
    const rad = ((angle - 90) * Math.PI) / 180;
    return solid(oval(x + Math.cos(rad) * size * 0.55, y + Math.sin(rad) * size * 0.55, size * 0.46), petals, {
      rim: 0.7,
      depth: 0.7,
    });
  }),
  ...solid(oval(x, y, size * 0.36), T.honey, { rim: 0.7, depth: 0.6 }),
];

/** Grass along the lower edge with something that grows in it, and a little green hanging in from above. */
function sprouts(high: number): Drawing {
  const blades = (top: number, wave: number, phase: number): string => {
    const points: Point[] = Array.from({ length: 21 }, (_, i): Point => {
      const x = -4 + (i * 108) / 20;
      const edge = Math.abs(x - 50) / 50;
      return [x, high - top - edge * edge * 4 + (i % 2 ? wave : -wave) + Math.sin(i * 1.7 + phase) * 0.8];
    });
    return `${curve(points)}V${n(high + 4)}H-4Z`;
  };
  const vine = (mirror: boolean): Drawing => {
    const x = (value: number): number => (mirror ? WIDE - value : value);
    const lean = mirror ? -1 : 1;
    return [
      ...cord(
        curve([
          [x(-2), 15],
          [x(5), 6.4],
          [x(15), 4.4],
          [x(27), 5.6],
          [x(35), 1.6],
        ]),
        T.pine,
        1.1,
        0.6,
      ),
      ...(
        [
          [3.6, 9.6, 4, 4],
          [10, 5, 1, 6.4],
          [16.4, 4.4, 3.6, -4],
          [22, 5.2, 0.6, 6],
          [28.6, 5, 4.4, 4.4],
        ] as const
      ).flatMap(([px, py, dx, dy], i) =>
        solid(leaf(x(px), py, x(px) + dx * lean, py + dy, 2.1), i % 2 ? T.lime : T.leaf, { rim: 0.8, depth: 0.8 }),
      ),
    ];
  };
  return [
    ...vine(false),
    ...vine(true),
    ...fill(blades(6.4, 1.3, 0), T.pine.base),
    ...sprout(8, high - 3, 14, -1, T.leaf),
    ...sprout(17.5, high - 2, 8, 1, T.leaf),
    ...sprout(92, high - 3, 13, 1, T.leaf),
    ...sprout(82, high - 2, 9, -1, T.leaf),
    ...flower(26, high - 7.4, 3.6, T.pink),
    ...flower(73.5, high - 6.6, 3.2, T.lemon),
    ...flower(98, high - 8.6, 3, T.lilac),
    ...fill(blades(3.4, 1.1, 2), T.leaf.base),
    ...stroke(blades(3.4, 1.1, 2), T.leaf.light, 0.6, 0.8),
  ];
}

/** `accent` = the colour of the globe, for the frame of felt. `tall` = height of the picture divided by its width. */
export function frameMarks(id: FrameId, tall: number, accent: string): Drawing {
  const high = tall * WIDE;
  switch (id) {
    case 'none':
      return [];
    case 'paper': {
      const hole = box(5.4, 5.4, WIDE - 10.8, high - 10.8, 2.4);
      return border(high, { colour: '#fffdf6', hole, rim: '#dccfb4' });
    }
    case 'felt': {
      const felt = tone(accent);
      const hole = waves(high, 8.4, 8.4);
      return [
        ...border(high, { colour: felt.base, hole, rim: felt.rim }),
        {
          d: hole,
          stroke: alpha('#ffffff', 0.35),
          width: 0.9,
          move: [-0.7, -0.7],
          clip: around(high, box(0, 0, 0, 0)),
        },
        { d: sewn(high, 3.2), stroke: mix(accent, '#ffffff', 0.72), width: 0.95 },
      ];
    }
    case 'stars': {
      const hole = box(7, 7, WIDE - 14, high - 14, 5);
      const tint = [T.lemon, T.ice, T.honey];
      return [
        ...border(high, { colour: '#34407f', hole, rim: '#1b2152' }),
        ...sprinkled(
          high,
          3.5,
          (x, y, turn) => solid(star(x, y, 8.2, 4.2, 5, 1.8, turn - 90), T.honey, { rim: 1.1, depth: 1.4 }),
          (x, y, i) =>
            i % 2
              ? fill(oval(x, y, 0.95), '#cdd8ff')
              : solid(star(x, y, 2.9, 1.5, 5, 0.7, i * 14 - 90), tint[i % 3]!, { rim: 0.6, depth: 0.5 }),
        ),
      ];
    }
    case 'hearts': {
      const hole = waves(high, 7.4, 7.1);
      return [
        ...border(high, { colour: '#ffd3dc', hole, rim: '#e58ba3' }),
        ...sprinkled(
          high,
          3.4,
          (x, y, turn) => place(solid(heart(24, 24, 40, 37), T.red, { rim: 3.2, depth: 4 }), x, y, 17, turn),
          (x, y, i) =>
            i % 2
              ? fill(oval(x, y, 0.95), '#ffffff')
              : place(solid(heart(24, 24, 40, 37), T.pink, { rim: 5, depth: 4 }), x, y, 6.2, i * 9 - 12),
        ),
      ];
    }
    case 'sprouts':
      return sprouts(high);
  }
}
