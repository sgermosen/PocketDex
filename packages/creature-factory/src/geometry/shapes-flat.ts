import { clamp, cross, lerp, normalize, range, smooth, splineAt, steps, subtract, type Vec3 } from './math.ts';
import { leastPoints, outline } from './outlines.ts';
import { Patch } from './patch.ts';
import { type Row, roundings, segments, segmentsAround, tuneQuality } from './profile.ts';

export interface SlabSpec {
  out: string | number[][];
  size?: number[];
  depth?: number;
  bevel?: number;
  puff?: number | number[];
  rings?: number;
  half?: boolean;
  points?: number;
  petals?: number;
  puffs?: number;
  nu?: number;
  [option: string]: unknown;
}

/**
 * Bevelled extrusion of an outline, facing +z. depth: thickness, bevel: edge radius,
 * puff: how much the faces swell (number or [front, back]). Texture is projected from the front.
 * Rings of a swollen face turn from an ellipse in the middle into the outline at the rim, otherwise every
 * corner of the outline would draw a crease up to the centre, like the hips of a roof.
 * half: no bevel and no rings on the back, for badges and plates that lie on something.
 */
export function slab(s: SlabSpec, quality: number): Patch {
  const size = s.size ?? [1, 1];
  const half = Math.max(...size) / 2;
  const q = tuneQuality(quality, half);
  const h = (s.depth ?? 0.1) / 2;
  const bevel = Math.min(s.bevel ?? 0.04, h);
  const [front, back] = Array.isArray(s.puff) ? s.puff : [s.puff ?? 0, s.puff ?? 0];
  const crowd = s.out === 'circle' ? 1.1 : 1.6;
  const least = leastPoints(s.out, s);
  const n = segments(s.nu, Math.round(clamp(segmentsAround(half, q) * crowd, least, 72)), q, least > 10 ? least : 8);
  const points = outline(s.out, { ...s, size }, n)
    .map(([x, y]) => [x * size[0], y * size[1]])
    .reverse();
  const rows = slabRows(h, bevel, [front, back], { small: half * 2 < 0.22, rings: s.rings ?? 0, q }, s.half ?? false);
  // the ellipse in the direction of a point, relative to it
  const oval = (x: number, y: number) => 1 / (Math.hypot(x / size[0], y / size[1]) || 1);
  const inner = Math.min(...points.map(([x, y]) => 1 / oval(x, y)));
  // a stuffed cushion is a dome with four thin corners
  const roundness = s.out === 'cushion' ? 4 : 1.6;
  const patch = new Patch(
    steps(n + 1),
    rows.map((_, j) => j / (rows.length - 1)),
    { poleA: true, poleB: true },
  );
  rows.forEach(([inset, f, z], j) => {
    for (let i = 0; i <= n; i++) {
      const [x, y] = points[i % n];
      const rim = Math.max(0, 1 - inset / (Math.hypot(x, y) || 1));
      const k = (rim + (Math.min(rim, inner * oval(x, y)) - rim) * (1 - f ** roundness)) * f;
      patch.set(i, j, x * k, y * k, z);
      const t = (j * (n + 1) + i) * 2;
      patch.uvs[t] = 0.5 + (x * k) / size[0];
      patch.uvs[t + 1] = 0.5 + (y * k) / size[1];
    }
  });
  patch.planar = true;
  patch.window = [size[0], size[1]];
  patch.backFrom = rows.findIndex(([, , z]) => z < h - bevel - 1e-9);
  // the colour of the edge starts where the rounding has turned halfway to the side
  const turned = rows.findIndex(([inset, f]) => f === 1 && inset <= bevel * 0.4);
  const flatBack = rows.findIndex(([inset, f], j) => j > turned && (f < 1 || inset > bevel * 0.4));
  patch.edge = [turned, flatBack];
  return patch;
}

/** Rows of [inset distance, scale of the face ring (0..1), z], from the middle of the front to that of the back. */
function slabRows(
  h: number,
  bevel: number,
  [front, back]: number[],
  { small, rings: wanted, q }: { small: boolean; rings: number; q: number },
  half: boolean,
): Row[] {
  const rows: Row[] = [];
  const saved = (full: number, least: number) => roundings(full, Math.sqrt(q), Math.min(full, least));
  // rings that a recipe asks for carry a bend, so four of them stay
  const asked = saved(wanted, 4);
  const domed = (puff: number, full: number) => (Math.abs(puff) > 0.001 ? saved(full, 2) : 1);
  const rings = Math.max(asked, domed(front, small ? 2 : 4));
  const backRings = Math.max(asked, domed(back, small ? 1 : 3));
  const swell = (f: number) => (1 - f * f) ** 0.62;
  // rings crowd towards the rim, where a cushion bends most
  const ease = (f: number) => 1 - (1 - f) ** 2;
  for (let k = 0; k < rings; k++) rows.push([bevel, ease(k / rings), h + front * swell(ease(k / rings))]);
  const arc = roundings(bevel > 0.03 ? 4 : small || bevel < 0.015 ? 2 : 3, q);
  for (let k = 0; k <= arc; k++) {
    const a = (k / arc) * (Math.PI / 2);
    rows.push([bevel * (1 - Math.sin(a)), 1, h - bevel * (1 - Math.cos(a))]);
  }
  if (half) return [...rows, [0, 1, -h], [0, 0, -h]];
  for (let k = h - bevel > 0.004 ? 0 : 1; k <= arc; k++) {
    const a = (k / arc) * (Math.PI / 2);
    rows.push([bevel * (1 - Math.cos(a)), 1, -h + bevel * (1 - Math.sin(a))]);
  }
  for (let k = backRings - 1; k >= 0; k--) {
    rows.push([bevel, ease(k / backRings), -h - back * swell(ease(k / backRings))]);
  }
  return rows;
}

export interface SheetSpec {
  w: number | number[];
  len: number;
  t?: number;
  folds?: number[];
  wrap?: number;
  kick?: number;
  hem?: number;
  hemN?: number;
  flare?: number;
  round?: number;
  push?: number[];
  nu?: number;
  nv?: number;
}

/**
 * Thick cloth hanging from its top edge (y = 0) down to -len, facing +z. w: [top, bottom] width,
 * wrap: radius of the cylinder it hugs (0 = flat), folds: [count, depth, phase], flare: width curve,
 * hem: scallop depth of the lower edge, kick: how far the hem swings away, round: corner radius below,
 * push: extra distances from top to hem, to clear whatever is behind the cloth.
 */
export function sheet(s: SheetSpec, quality: number): Patch {
  const [w0, w1] = Array.isArray(s.w) ? s.w : [s.w, s.w];
  const thickness = s.t ?? 0.03;
  const across = segments(
    s.nu,
    Math.round(clamp(6 + Math.max(w0, w1) * 9 + (s.folds?.[0] ?? 0) * 3, 7, 26) * quality),
    quality,
    4,
  );
  const down = segments(s.nv, Math.round(clamp(4 + s.len * 8, 5, 16) * quality), quality, 4);
  const middle = clothSurface(s, w0, w1);
  // a loop around the thickness: front left to right, then back right to left
  const n = across * 2;
  const rows = [[0, 0], ...range(down + 1).map((j) => [j / down, 1]), [1, 0]];
  const patch = new Patch(
    steps(n + 1),
    rows.map((_, j) => j / (rows.length - 1)),
  );
  rows.forEach(([v, thick], j) => {
    const lip = thick ? 0 : j === 0 ? 1 : -1;
    for (let i = 0; i <= n; i++) {
      const isFront = i % n < across;
      const f = ((i % n) % across) / across;
      const a = isFront ? -1 + 2 * f : 1 - 2 * f;
      const c = middle(a, v);
      const e = 0.01;
      const du = subtract(middle(a + e, v), middle(a - e, v));
      const dv = subtract(middle(a, Math.max(0, v - e)), middle(a, Math.min(1, v + e)));
      const normal = normalize(cross(du, dv));
      const edge = Math.max(0, 1 - Math.abs(a) ** 10) ** 0.5;
      const o = (isFront ? 1 : -1) * (thickness / 2) * edge * (thick ? 1 : 0.35);
      patch.set(i, j, c[0] + normal[0] * o, c[1] + normal[1] * o + lip * thickness * 0.35, c[2] + normal[2] * o);
      const k = (j * (n + 1) + i) * 2;
      patch.uvs[k] = (a + 1) / 2;
      patch.uvs[k + 1] = 1 - v;
    }
  });
  // the grid runs from top to bottom, so outward faces are mirrored
  patch.flip = true;
  patch.planar = true;
  patch.window = [(w0 + w1) / 2, s.len];
  return patch;
}

/** The middle layer of the cloth at a (-1 left .. 1 right) and v (0 top .. 1 hem). */
function clothSurface(s: SheetSpec, w0: number, w1: number): (a: number, v: number) => Vec3 {
  const [folds, foldDepth, phase = 0] = s.folds ?? [0, 0];
  const { len } = s;
  const wrap = s.wrap ?? 0;
  const corner = Math.min(s.round ?? Math.min(w1, len) * 0.24, len * 0.9);
  return (a, v) => {
    const full = lerp(w0, w1, v ** (s.flare ?? 1)) / 2;
    const c = clamp((v * len - (len - corner)) / corner);
    const half = Math.max(full * 0.3, full - corner * (1 - Math.sqrt(1 - c * c * 0.985)));
    const x = a * half;
    const push = s.push ? splineAt(s.push, v) : 0;
    const z = foldDepth * Math.cos(a * Math.PI * folds + phase) * v ** 0.8 + (s.kick ?? 0) * v * v + push;
    const scallop = Math.abs(Math.cos((a * (s.hemN ?? 5) * Math.PI) / 2));
    const y = -len * v + (s.hem ?? 0) * scallop * smooth(0.55, 1, v);
    if (!wrap) return [x, y, z];
    const angle = x / wrap;
    return [Math.sin(angle) * (wrap + z), y, Math.cos(angle) * (wrap + z) - wrap];
  };
}
