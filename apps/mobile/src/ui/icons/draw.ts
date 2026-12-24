/**
 * The drawing language of all icons: a list of marks on a 48 x 48 grid, without React. The app shows them with
 * react-native-svg, tools turn them into plain SVG. Light always comes from the upper left.
 */
import { highlight, mix, shadow, toHsl } from '../theme/colour-math.ts';

export type Point = readonly [x: number, y: number];

export interface Mark {
  /** SVG path data. */
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
  cap?: 'round' | 'butt';
  opacity?: number;
  /** Even-odd filling: holes, and "everything outside this shape". */
  holes?: boolean;
  move?: Point;
  /** Path data that cuts this mark. */
  clip?: string;
  /** Second cut around the first one, for finished pieces inside another shape. */
  within?: string;
  /** Moves, turns and scales the mark together with its clip. */
  place?: Matrix;
}
export type Drawing = Mark[];
export type Matrix = readonly [a: number, b: number, c: number, d: number, e: number, f: number];

/** Replaced by the wanted colour when a one-colour sign is shown. */
export const SIGN = 'sign';
export const SIGN_SHADE = 'sign-shade';

// ---------------------------------------------------------------- paint

export interface Tone {
  base: string;
  shade: string;
  light: string;
  rim: string;
}
export const tone = (base: string, own: Partial<Tone> = {}): Tone => {
  const { s, l } = toHsl(base);
  const pale = l > 0.86 || s < 0.14;
  return {
    base,
    shade: shadow(base, pale ? 0.1 : 0.15),
    light: highlight(base, 0.45),
    // a pale toy gets a quiet outline: its own colour, deepened, would glare
    rim: pale ? shadow(mix(base, '#a79bb0', 0.55), 0.3) : shadow(base, l > 0.62 ? 0.52 : 0.46),
    ...own,
  };
};

export const T = {
  red: tone('#ea4b45'),
  coral: tone('#f4745c'),
  orange: tone('#ff9a3d'),
  honey: tone('#ffc23d', { shade: '#f59f1f', rim: '#a3590f' }),
  lemon: tone('#ffe066', { shade: '#f6bd3a', rim: '#a8690f' }),
  lime: tone('#a5d64a', { rim: '#3f7a2a' }),
  leaf: tone('#62b54d', { rim: '#23683a' }),
  pine: tone('#2f8f5b', { rim: '#12503c' }),
  teal: tone('#27aca0', { rim: '#0d5a5e' }),
  aqua: tone('#4fcbd9', { rim: '#136b83' }),
  sky: tone('#6fbdf2', { rim: '#20639f' }),
  ice: tone('#c9ecfb', { shade: '#a3d6f0', rim: '#3d83ad' }),
  blue: tone('#3f86d8'),
  navy: tone('#3f4f98', { rim: '#1e2558' }),
  indigo: tone('#5c63bb', { rim: '#2a2c6b' }),
  violet: tone('#9168d0', { rim: '#46297f' }),
  lilac: tone('#cbb7f2', { shade: '#ac93e0', rim: '#5f479c' }),
  berry: tone('#d8447f', { rim: '#75194a' }),
  pink: tone('#fb8fb4', { rim: '#a93466' }),
  blush: tone('#ffc4cf', { shade: '#f8a0b2', rim: '#b04d6c' }),
  cream: tone('#fff3d9', { shade: '#f1d9ac', light: '#ffffff', rim: '#a17a48' }),
  white: tone('#fffdf8', { shade: '#e6dfe6', light: '#ffffff', rim: '#7f7597' }),
  sand: tone('#f0cf97', { shade: '#dcae6c', rim: '#8d5f2c' }),
  tan: tone('#d79c5e', { rim: '#7b4822' }),
  wood: tone('#b97843', { rim: '#653519' }),
  cocoa: tone('#8a5236', { rim: '#4a2418' }),
  stone: tone('#b9b3c4', { shade: '#9a92ab', rim: '#574e6d' }),
  slate: tone('#79748f', { rim: '#393350' }),
  steel: tone('#cfd8ea', { shade: '#a9b6d1', light: '#ffffff', rim: '#5a678c' }),
  brass: tone('#f0b545', { shade: '#d4912a', rim: '#83500f' }),
  ink: tone('#453d63', { shade: '#352e50', light: '#6a6190', rim: '#221c36' }),
  skin: tone('#f3bd94', { shade: '#e09f74', rim: '#93553a' }),
  brown: tone('#8f5a3c', { shade: '#77472e', rim: '#4a2717' }),
} as const;

// ---------------------------------------------------------------- shapes (all return path data)

const n = (v: number): string => String(Math.round(v * 100) / 100);
const p = (x: number, y: number): string => `${n(x)} ${n(y)}`;

export const oval = (cx: number, cy: number, rx: number, ry = rx, turn = 0): string => {
  const a = (turn * Math.PI) / 180;
  const dx = Math.cos(a) * rx;
  const dy = Math.sin(a) * rx;
  return `M${p(cx - dx, cy - dy)}A${n(rx)} ${n(ry)} ${n(turn)} 1 1 ${p(cx + dx, cy + dy)}A${n(rx)} ${n(ry)} ${n(turn)} 1 1 ${p(cx - dx, cy - dy)}Z`;
};

/** Rounded rectangle; one radius or [top, bottom]. */
export const box = (
  x: number,
  y: number,
  w: number,
  h: number,
  r: number | [top: number, bottom: number] = 0,
): string => {
  const [t, b] = typeof r === 'number' ? [r, r] : r;
  return `M${p(x + t, y)}H${n(x + w - t)}Q${p(x + w, y)} ${p(x + w, y + t)}V${n(y + h - b)}Q${p(x + w, y + h)} ${p(x + w - b, y + h)}H${n(x + b)}Q${p(x, y + h)} ${p(x, y + h - b)}V${n(y + t)}Q${p(x, y)} ${p(x + t, y)}Z`;
};

/** Polygon with soft corners. */
export function poly(points: readonly Point[], round = 2): string {
  const count = points.length;
  let d = '';
  for (let i = 0; i < count; i++) {
    const [px, py] = points[(i + count - 1) % count]!;
    const [x, y] = points[i]!;
    const [qx, qy] = points[(i + 1) % count]!;
    const before = Math.hypot(px - x, py - y) || 1;
    const after = Math.hypot(qx - x, qy - y) || 1;
    const a = Math.min(round, before / 2) / before;
    const b = Math.min(round, after / 2) / after;
    d += `${i ? 'L' : 'M'}${p(x + (px - x) * a, y + (py - y) * a)}Q${p(x, y)} ${p(x + (qx - x) * b, y + (qy - y) * b)}`;
  }
  return `${d}Z`;
}

/** Smooth line through points. */
export function curve(points: readonly Point[], closed = false, bend = 1): string {
  const count = points.length;
  const at = (i: number): Point =>
    closed ? points[(i + count) % count]! : points[Math.min(count - 1, Math.max(0, i))]!;
  let d = `M${p(...points[0]!)}`;
  const steps = closed ? count : count - 1;
  for (let i = 0; i < steps; i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const k = bend / 6;
    d += `C${p(b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k)} ${p(c[0] - (e[0] - b[0]) * k, c[1] - (e[1] - b[1]) * k)} ${p(...c)}`;
  }
  return closed ? `${d}Z` : d;
}
export const blob = (points: readonly Point[], bend = 1): string => curve(points, true, bend);

/** Smooth shape that is the same on both sides of x = cx. Points go from the top middle down the right side. */
export function twin(cx: number, right: readonly Point[], bend = 1): string {
  const other = right
    .filter(([x]) => Math.abs(x - cx) > 0.01)
    .map(([x, y]): Point => [2 * cx - x, y])
    .reverse();
  return blob([...right, ...other], bend);
}

export const star = (cx: number, cy: number, outer: number, inner: number, tips = 5, round = 2, turn = -90): string =>
  poly(
    Array.from({ length: tips * 2 }, (_, i): Point => {
      const a = ((turn + (i * 180) / tips) * Math.PI) / 180;
      const r = i % 2 ? inner : outer;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    }),
    round,
  );

export const heart = (cx: number, cy: number, w: number, h = w * 0.92): string => {
  const x = (v: number): number => cx + v * w;
  const y = (v: number): number => cy + v * h;
  return `M${p(x(0), y(0.5))}C${p(x(-0.2), y(0.34))} ${p(x(-0.5), y(0.12))} ${p(x(-0.5), y(-0.17))}C${p(x(-0.5), y(-0.38))} ${p(x(-0.37), y(-0.5))} ${p(x(-0.23), y(-0.5))}C${p(x(-0.12), y(-0.5))} ${p(x(-0.04), y(-0.43))} ${p(x(0), y(-0.33))}C${p(x(0.04), y(-0.43))} ${p(x(0.12), y(-0.5))} ${p(x(0.23), y(-0.5))}C${p(x(0.37), y(-0.5))} ${p(x(0.5), y(-0.38))} ${p(x(0.5), y(-0.17))}C${p(x(0.5), y(0.12))} ${p(x(0.2), y(0.34))} ${p(x(0), y(0.5))}Z`;
};

/** Water drop or flame with the tip up. */
export const drop = (cx: number, top: number, r: number, bottom: number): string => {
  const cy = bottom - r;
  return `M${p(cx, top)}C${p(cx + r * 0.42, top + (cy - top) * 0.5)} ${p(cx + r, cy - r * 0.55)} ${p(cx + r, cy)}A${n(r)} ${n(r)} 0 1 1 ${p(cx - r, cy)}C${p(cx - r, cy - r * 0.55)} ${p(cx - r * 0.42, top + (cy - top) * 0.5)} ${p(cx, top)}Z`;
};

/** Shape with soft waves around it: flowers, cookies, badges. */
export const scallop = (cx: number, cy: number, r: number, waves: number, depth: number, turn = 0): string =>
  blob(
    Array.from({ length: waves * 2 }, (_, i): Point => {
      const a = (turn * Math.PI) / 180 + (i * Math.PI) / waves;
      const radius = i % 2 ? r - depth : r;
      return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius];
    }),
    1.15,
  );

export const leaf = (x: number, y: number, x2: number, y2: number, belly: number): string => {
  const mx = (x + x2) / 2;
  const my = (y + y2) / 2;
  const len = Math.hypot(x2 - x, y2 - y) || 1;
  const ox = (-(y2 - y) / len) * belly;
  const oy = ((x2 - x) / len) * belly;
  return `M${p(x, y)}Q${p(mx + ox, my + oy)} ${p(x2, y2)}Q${p(mx - ox, my - oy)} ${p(x, y)}Z`;
};

export const line = (...points: Point[]): string => points.map(([x, y], i) => `${i ? 'L' : 'M'}${p(x, y)}`).join('');

/** Part of a circle, degrees clockwise from the right. */
export const arc = (cx: number, cy: number, r: number, from: number, to: number): string => {
  const at = (deg: number): string =>
    p(cx + Math.cos((deg * Math.PI) / 180) * r, cy + Math.sin((deg * Math.PI) / 180) * r);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return `M${at(from)}A${n(r)} ${n(r)} 0 ${large} ${to > from ? 1 : 0} ${at(to)}`;
};

// ---------------------------------------------------------------- finished parts

export const RIM = 2.1;
const EVERYWHERE = 'M-60 -60H110V110H-60Z';

export interface SolidOptions {
  /** Outline width. 0 = none. */
  rim?: number;
  /** How far the shadow reaches into the shape. */
  depth?: number;
  /** Flat parts have no lit edge. */
  flat?: boolean;
}

/** One moulded piece: face, shadow at the lower right, lit edge at the upper left, coloured outline. */
export function solid(d: string, c: Tone, { rim = RIM, depth = 2.6, flat = false }: SolidOptions = {}): Drawing {
  return [
    { d, fill: c.base },
    ...(flat
      ? []
      : [{ d: EVERYWHERE + d, holes: true, fill: c.light, clip: d, move: [depth * 0.42, depth * 0.5] as Point }]),
    { d: EVERYWHERE + d, holes: true, fill: c.shade, clip: d, move: [-depth * 0.75, -depth] as Point },
    ...(rim ? [{ d, stroke: c.rim, width: rim }] : []),
  ];
}

/** Marks that only show inside a shape: stripes, patches, labels. */
export const inside = (clip: string, marks: Drawing): Drawing =>
  marks.map((m) => (m.clip ? { ...m, within: clip } : { ...m, clip }));

export const fill = (d: string, colour: string, opacity?: number): Drawing => [
  { d, fill: colour, ...(opacity === undefined ? {} : { opacity }) },
];
export const stroke = (d: string, colour: string, width: number, opacity?: number): Drawing => [
  { d, stroke: colour, width, ...(opacity === undefined ? {} : { opacity }) },
];

/** A round cord, handle or stem with outline and light. */
export const cord = (d: string, c: Tone, width: number, rim = RIM * 0.8): Drawing => [
  { d, stroke: c.rim, width: width + rim * 2 },
  { d, stroke: c.base, width },
  { d, stroke: c.light, width: Math.max(0.7, width * 0.3), move: [-width * 0.14, -width * 0.18], opacity: 0.85 },
];

/** The window reflection of shiny vinyl. */
export const shine = (x: number, y: number, rx = 2.4, ry = 1.3, turn = -35, opacity = 0.85): Drawing => [
  { d: oval(x, y, rx, ry, turn), fill: '#ffffff', opacity },
];

/** Two dots and a small smile, for things that are alive. */
export const face = (cx: number, cy: number, w: number, ink = '#2b2540'): Drawing => [
  ...fill(oval(cx - w, cy, w * 0.24, w * 0.32), ink),
  ...fill(oval(cx + w, cy, w * 0.24, w * 0.32), ink),
  ...stroke(
    `M${p(cx - w * 0.42, cy + w * 0.42)}Q${p(cx, cy + w * 1.02)} ${p(cx + w * 0.42, cy + w * 0.42)}`,
    ink,
    w * 0.26,
  ),
];

const multiply = (m: Matrix, k: Matrix): Matrix => [
  m[0] * k[0] + m[2] * k[1],
  m[1] * k[0] + m[3] * k[1],
  m[0] * k[2] + m[2] * k[3],
  m[1] * k[2] + m[3] * k[3],
  m[0] * k[4] + m[2] * k[5] + m[4],
  m[1] * k[4] + m[3] * k[5] + m[5],
];

/** Puts a finished 48 x 48 drawing somewhere else, for example as an emblem on another icon. */
export function place(marks: Drawing, cx: number, cy: number, size: number, turn = 0): Drawing {
  const k = size / 48;
  const a = (turn * Math.PI) / 180;
  const cos = Math.cos(a) * k;
  const sin = Math.sin(a) * k;
  const m: Matrix = [cos, sin, -sin, cos, cx - 24 * cos + 24 * sin, cy - 24 * sin - 24 * cos];
  return marks.map((mark) => ({ ...mark, place: mark.place ? multiply(m, mark.place) : m }));
}

/** Several overlapping pieces that belong together: one outline around all of them. */
export function joined(parts: readonly string[], c: Tone, options: SolidOptions = {}): Drawing {
  const rim = options.rim ?? RIM;
  return [
    ...parts.map((d): Mark => ({ d, stroke: c.rim, width: rim * 1.9 })),
    ...parts.flatMap((d) => solid(d, c, { ...options, rim: 0 })),
  ];
}
