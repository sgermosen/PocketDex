/**
 * A small printing shop. A poster is printed from a few blocks, one for each ink: flat colours first, the dark lines last and a hair beside
 * them, as it happens on a fair morning. Marks of the gouge do what gradients do elsewhere. Data without React, on a sheet of 320 x 270.
 */
import type { Drawing, Mark, Point } from '../../../ui/icons/draw.ts';
import { arc, leaf, oval } from '../../../ui/icons/draw.ts';
import { alpha } from '../../../ui/theme/colour-math.ts';

export const SHEET = { width: 320, height: 270 } as const;

/** The same numbers every time: a poster is printed once, and every copy is the same. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
    const v = Math.imul(state ^ (state >>> 12), 0x297a2d39);
    return ((v ^ (v >>> 15)) >>> 0) / 4294967296;
  };
}

const n = (v: number): number => Math.round(v * 10) / 10;
const at = (cx: number, cy: number, radius: number, degrees: number): Point => {
  const a = (degrees * Math.PI) / 180;
  return [n(cx + Math.cos(a) * radius), n(cy + Math.sin(a) * radius)];
};

/** A sunburst: one wedge beside the other around a middle. `share` = how much of each step is ink. */
export function rays(
  cx: number,
  cy: number,
  inner: number,
  outer: number,
  count: number,
  { share = 0.5, turn = 0 }: { share?: number; turn?: number } = {},
): string {
  const step = 360 / count;
  let d = '';
  for (let i = 0; i < count; i++) {
    const from = turn + i * step;
    const to = from + step * share;
    const [a, b, c, e] = [
      at(cx, cy, inner, from),
      at(cx, cy, outer, from),
      at(cx, cy, outer, to),
      at(cx, cy, inner, to),
    ];
    d += `M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${c[0]} ${c[1]}L${e[0]} ${e[1]}Z`;
  }
  return d;
}

/** Rings around a middle, every second one is ink. To be filled with `holes`. */
export function rings(cx: number, cy: number, inner: number, outer: number, count: number): string {
  const step = (outer - inner) / (count * 2);
  return Array.from({ length: count * 2 }, (_, i) => oval(cx, cy, n(inner + i * step))).join('');
}

/** One cut of the gouge: a sliver from here to there. */
const sliver = (x: number, y: number, x2: number, y2: number, belly: number): string =>
  leaf(n(x), n(y), n(x2), n(y2), belly);

/** What the gouge leaves around a shape: short ridges that point away from it. */
export function ridges(
  cx: number,
  cy: number,
  from: number,
  to: number,
  {
    rows = 4,
    per = 30,
    long = 12,
    belly = 1,
    seed = 7,
    squeeze = 1,
  }: Partial<Record<'rows' | 'per' | 'long' | 'belly' | 'seed' | 'squeeze', number>> = {},
): string {
  const random = seeded(seed);
  let d = '';
  for (let row = 0; row < rows; row++) {
    const radius = from + ((to - from) * row) / Math.max(1, rows - 1);
    const many = Math.round(per * (0.7 + (0.6 * row) / rows));
    for (let i = 0; i < many; i++) {
      const angle = ((i + (row % 2) * 0.5 + (random() - 0.5) * 0.5) * 360) / many;
      const length = long * (0.55 + random() * 0.8);
      const start = radius + (random() - 0.5) * long * 0.7;
      const [x, y] = at(cx, cy, start, angle);
      const [x2, y2] = at(cx, cy, start + length, angle + (random() - 0.5) * 3);
      d += sliver(x, cy + (y - cy) * squeeze, x2, cy + (y2 - cy) * squeeze, belly * (0.6 + random() * 0.7));
    }
  }
  return d;
}

/** Side by side, like shading with a comb: rows of slivers inside of a box, to be cut out with a shape. */
export function hatch(
  x: number,
  y: number,
  w: number,
  h: number,
  {
    gap = 5,
    turn = 0,
    belly = 1,
    seed = 3,
    long = 1,
  }: Partial<Record<'gap' | 'turn' | 'belly' | 'seed' | 'long', number>> = {},
): string {
  const random = seeded(seed);
  const a = (turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const [mx, my] = [x + w / 2, y + h / 2];
  const point = (u: number, v: number): Point => [mx + u * cos - v * sin, my + u * sin + v * cos];
  let d = '';
  for (let v = -h / 2; v <= h / 2; v += gap) {
    const off = (random() - 0.5) * w * 0.16;
    const half = (w / 2) * long * (0.75 + random() * 0.35);
    const [x1, y1] = point(off - half, v);
    const [x2, y2] = point(off + half, v + (random() - 0.5) * gap * 0.3);
    d += sliver(x1, y1, x2, y2, belly * (0.7 + random() * 0.6));
  }
  return d;
}

/** Short cuts that lie on the ground, here and there. */
export function grain(x: number, y: number, w: number, h: number, many: number, seed: number): string {
  const random = seeded(seed);
  let d = '';
  for (let i = 0; i < many; i++) {
    const [px, py, long] = [x + random() * w, y + random() * h, 6 + random() * 16];
    d += sliver(px - long / 2, py, px + long / 2, py + (random() - 0.5) * 1.6, 0.6 + random() * 0.7);
  }
  return d;
}

/** Dots of a screen, as in an old newspaper: large in the middle, smaller towards the edge. */
export function screen(cx: number, cy: number, inner: number, outer: number, gap: number, most: number): string {
  let d = '';
  const rows = Math.ceil(outer / gap);
  for (let row = -rows; row <= rows; row++)
    for (let column = -rows; column <= rows; column++) {
      const x = (column + (row % 2 ? 0.5 : 0)) * gap;
      const y = row * gap * 0.87;
      const far = Math.hypot(x, y);
      if (far < inner || far > outer) continue;
      const r = n(most * (1 - (far - inner) / (outer - inner)) ** 0.7);
      if (r >= 0.5) d += dot(n(cx + x), n(cy + y), r);
    }
  return d;
}
export const dot = (x: number, y: number, r: number): string =>
  `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${n(2 * r)} 0a${r} ${r} 0 1 0 ${n(-2 * r)} 0Z`;

/** Places where the ink did not take: a handful of crumbs and a few hairs. */
export function worn(x: number, y: number, w: number, h: number, many: number, seed: number): string {
  const random = seeded(seed);
  let d = '';
  for (let i = 0; i < many; i++) {
    const [px, py] = [x + random() * w, y + random() * h];
    const size = 0.35 + random() ** 3 * 1.5;
    if (i % 7) d += dot(n(px), n(py), Math.round(size * 10) / 10);
    else d += sliver(px, py, px + (random() - 0.5) * 12, py + (random() - 0.5) * 12, 0.5);
  }
  return d;
}

/** A field of ink whose edge was cut by hand. */
export function field(x: number, y: number, w: number, h: number, seed = 5, round = 7): string {
  const random = seeded(seed);
  const wobble = (): number => (random() - 0.5) * 1.5;
  const points: Point[] = [];
  const side = (x1: number, y1: number, x2: number, y2: number): void => {
    const steps = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 22));
    for (let i = 0; i <= steps; i++) {
      const k = i / steps;
      points.push([n(x1 + (x2 - x1) * k + wobble()), n(y1 + (y2 - y1) * k + wobble())]);
    }
  };
  side(x + round, y, x + w - round, y);
  side(x + w, y + round, x + w, y + h - round);
  side(x + w - round, y + h, x + round, y + h);
  side(x, y + h - round, x, y + round);
  return `${points.map(([px, py], i) => `${i ? 'L' : 'M'}${px} ${py}`).join('')}Z`;
}

/** Something that hangs crooked: turned around a point. */
export function turned(marks: Drawing, cx: number, cy: number, degrees: number): Drawing {
  const a = (degrees * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const place = [cos, sin, -sin, cos, cx - cx * cos + cy * sin, cy - cx * sin - cy * cos] as const;
  return marks.map((mark) => ({ ...mark, place }));
}

/** How far the colours lie beside the lines. */
const OFF: Point = [1.3, 1.1];

/** The tools of a printer with this dark ink. */
export function press(ink: string) {
  /** Colour alone, a hair beside its place. */
  const flat = (d: string, colour: string): Drawing => [{ d, fill: colour, move: OFF }];
  /** The dark line alone. */
  const line = (d: string, width = 2.8): Drawing => [{ d, stroke: ink, width }];
  /** Black all over: a silhouette. */
  const dark = (d: string): Drawing => [{ d, fill: ink }];
  /** Colour with its line. */
  const piece = (d: string, colour: string, width = 2.8): Drawing => [...flat(d, colour), ...line(d, width)];
  /** Something long and round: an arm, a rope, a stick. */
  const limb = (d: string, colour: string, width: number, edge = 2.6): Drawing => [
    { d, stroke: ink, width: width + edge * 2 },
    { d, stroke: colour, width, move: [0.5, 0.4] },
  ];
  /** Shade of the lines, inside of a shape: the ink becomes thinner towards the light. */
  const shade = (clip: string, d: string, colour = ink): Drawing => [{ d, fill: colour, clip }];
  /** Two dots, two cheeks and a mouth. `w` = distance of an eye from the middle. */
  const smile = (
    x: number,
    y: number,
    w: number,
    {
      cheeks,
      open = false,
      asleep = false,
      wobbly = false,
      look = 0,
    }: { cheeks?: string; open?: boolean; asleep?: boolean; wobbly?: boolean; look?: number } = {},
  ): Drawing => {
    const eye = w * 0.24;
    const shift = look * w * 0.5;
    const mouth = wobbly
      ? `M${n(x - w * 0.62 + shift)} ${n(y + w * 0.92)}q${n(w * 0.2)} ${n(-w * 0.34)} ${n(w * 0.42)} 0t${n(w * 0.42)} 0t${n(w * 0.42)} ${n(-w * 0.1)}`
      : arc(x + shift, y + w * 0.38, w * 0.62, 24, 156);
    return [
      ...(cheeks
        ? [
            { d: oval(x - w * 1.42 + shift * 0.6, y + w * 0.72, w * 0.42, w * 0.3), fill: cheeks },
            { d: oval(x + w * 1.42 + shift * 0.6, y + w * 0.72, w * 0.42, w * 0.3), fill: cheeks },
          ]
        : []),
      ...(asleep
        ? [
            { d: arc(x - w + shift, y - w * 0.12, w * 0.36, 20, 160), stroke: ink, width: w * 0.2 },
            { d: arc(x + w + shift, y - w * 0.12, w * 0.36, 20, 160), stroke: ink, width: w * 0.2 },
          ]
        : [
            { d: oval(x - w + shift, y, eye, eye * 1.25), fill: ink },
            { d: oval(x + w + shift, y, eye, eye * 1.25), fill: ink },
          ]),
      ...(open && !wobbly
        ? [
            {
              d: `M${n(x - w * 0.62 + shift)} ${n(y + w * 0.5)}h${n(w * 1.24)}c0 ${n(w * 0.95)} ${n(-w * 1.24)} ${n(w * 0.95)} ${n(-w * 1.24)} 0Z`,
              fill: ink,
            },
          ]
        : [{ d: mouth, stroke: ink, width: Math.max(1.4, w * 0.22) }]),
    ];
  };
  return { ink, flat, line, dark, piece, limb, shade, smile };
}
export type Press = ReturnType<typeof press>;

/** Thin colour over a finished picture: morning, dusk, the glow of a lamp. */
export const glaze = (d: string, colour: string, amount: number): Mark => ({ d, fill: alpha(colour, amount) });
