/**
 * A little modelling kit for the furniture of the stage: soft, rounded, hand-made looking things out of a few numbers.
 * Everything ends up in one GLB document with vertex colours, one part per finish.
 */
import type { GlbAnimation, GlbDocument, GlbMaterial, MeshPart } from '@game/glb';
import { emptyDocument, hexToLinear } from '@game/glb';
import type { V3 } from '../math.ts';
import { clamp, mix, smooth } from '../math.ts';

export type Finish = 'clay' | 'gloss' | 'metal' | 'cloth' | 'ember' | 'glow' | 'glass';
/** Everything that is neither lamp nor glass. */
export const SOLID: readonly Finish[] = ['clay', 'gloss', 'metal', 'cloth', 'ember'];
/** '#rrggbb', linear light, or a colour for every point of the finished shape (position, normal). */
export type Tint = string | V3 | ((at: V3, normal: V3) => string | V3);

export interface Placed {
  at?: V3;
  /** Degrees, first around x, then z, then y. */
  turn?: V3;
  scale?: number | V3;
  finish?: Finish;
  color: Tint;
  /** Darkens the lower part of the shape like a hand-painted shadow: 0 = not at all. */
  shade?: number;
  /** Number of the joint that moves the whole shape, for figures with a skeleton. */
  joint?: number;
}

const FINISHES: Record<Finish, Omit<GlbMaterial, 'name'>> = {
  clay: { roughness: 0.62, metallic: 0 },
  gloss: { roughness: 0.22, metallic: 0 },
  metal: { roughness: 0.36, metallic: 0.55 },
  cloth: { roughness: 0.95, metallic: 0 },
  /** A warm light inside a figure that needs all of its parts in one material. */
  ember: { roughness: 0.6, metallic: 0, emissive: [1, 0.5, 0.12] },
  glow: { roughness: 1, metallic: 0, emissive: [1, 1, 1] },
  glass: { roughness: 0.08, metallic: 0 },
};

interface Raw {
  points: V3[];
  normals: V3[];
  indices: number[];
}
interface Bucket {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
  joints: number[];
}

const RAD = Math.PI / 180;
const linear = new Map<string, V3>();
export function toLinear(color: string): V3 {
  let value = linear.get(color);
  if (!value) {
    const [r, g, b] = hexToLinear(color);
    value = [r, g, b];
    linear.set(color, value);
  }
  return value;
}
export const blend = (a: string, b: string, t: number): V3 => {
  const [p, q] = [toLinear(a), toLinear(b)];
  return [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
};
const unit = (v: V3): V3 => {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
};
const turned = (v: V3, turn: V3): V3 => {
  let [x, y, z] = v;
  const [a, b, c] = [turn[0] * RAD, turn[1] * RAD, turn[2] * RAD];
  [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  return [x, y, z];
};

/** A closed grid of points: `rows` rings with `columns` points, the last column repeats the first when `wrap`. */
function gridIndices(rows: number, columns: number): number[] {
  const indices: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < columns - 1; c++) {
      const a = r * columns + c;
      indices.push(a, a + 1, a + columns, a + 1, a + columns + 1, a + columns);
    }
  }
  return indices;
}
/** Normals from the neighbours in the grid. `closed` = first and last column are the same place. */
function gridNormals(points: V3[], rows: number, columns: number, closed: boolean): V3[] {
  const at = (r: number, c: number): V3 => {
    const column = closed ? (c + columns - 1) % (columns - 1) : clamp(c, 0, columns - 1);
    return points[clamp(r, 0, rows - 1) * columns + column]!;
  };
  return points.map((_, i) => {
    const [r, c] = [Math.floor(i / columns), i % columns];
    const [a, b, d, e] = [at(r, c + 1), at(r, c - 1), at(r + 1, c), at(r - 1, c)];
    let u: V3 = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const v: V3 = [d[0] - e[0], d[1] - e[1], d[2] - e[2]];
    if (Math.hypot(...u) < 1e-7) {
      // tip of a lathe: look at the ring next to it instead
      const ring = r === 0 ? 1 : rows - 2;
      const [p, q] = [at(ring, c + 1), at(ring, c - 1)];
      u = [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
    }
    return unit([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]);
  });
}

/** Rounds the corners of an outline: every corner point becomes a small curve. */
export function soften(outline: ReadonlyArray<readonly [number, number]>, rounds = 2): Array<[number, number]> {
  let line = outline.map(([a, b]) => [a, b] as [number, number]);
  for (let round = 0; round < rounds; round++) {
    const next: Array<[number, number]> = [line[0]!];
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      if (i > 0) next.push([mix(a[0], b[0], 0.25), mix(a[1], b[1], 0.25)]);
      if (i < line.length - 2) next.push([mix(a[0], b[0], 0.75), mix(a[1], b[1], 0.75)]);
    }
    next.push(line[line.length - 1]!);
    line = next;
  }
  return line;
}

export interface Modeller {
  /** Turned on a potter's wheel. outline = [radius, height] from the bottom to the top. */
  lathe(outline: ReadonlyArray<readonly [number, number]>, look: Placed, segments?: number): Modeller;
  ball(radius: number | V3, look: Placed, detail?: number): Modeller;
  /** Box with soft edges. size = full width, height, depth; stands on the ground. pieces = into how many fields its width is cut. */
  box(size: V3, round: number, look: Placed, detail?: number, pieces?: number): Modeller;
  /** Rope, branch, handle: a tube along a line of points. radius may change along the way. */
  tube(path: V3[], radius: number | ((t: number) => number), look: Placed, segments?: number): Modeller;
  /** A flat ribbon along a line of points, `wide` metres across in the direction `up`. Seen from both sides only with a material that allows it. */
  band(path: V3[], wide: number | ((t: number) => number), look: Placed, up?: V3): Modeller;
  /** Round piece of ground. height tells the height for a place. rings = how many, or how far each of them is from the middle. */
  land(
    radius: number,
    height: (x: number, z: number) => number,
    look: Placed,
    rings?: number | readonly number[],
    segments?: number,
  ): Modeller;
  /** `only` picks finishes: things that shine or are made of glass need a material and a file of their own. */
  document(name: string, only?: readonly Finish[]): GlbDocument;
  /** A figure: every shape hangs on its joint. */
  figure(name: string, joints: readonly Joint[], clips: readonly GlbAnimation[]): GlbDocument;
}
export interface Joint {
  name: string;
  /** -1 = none. Parents come first. */
  parent: number;
  /** Where it sits in the standing figure. */
  at: V3;
}

/** Smooth line through a few points. */
export function curve(points: V3[], steps = 6): V3[] {
  const line: V3[] = [];
  const at = (i: number): V3 => points[clamp(i, 0, points.length - 1)]!;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      line.push(
        [0, 1, 2].map((k) => {
          const [p, q, r, u] = [a[k]!, b[k]!, c[k]!, d[k]!];
          return (
            0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - u) * t * t + (3 * q - p - 3 * r + u) * t * t * t)
          );
        }) as V3,
      );
    }
  }
  line.push(at(points.length - 1));
  return line;
}

export function modeller(): Modeller {
  const buckets = new Map<Finish, Bucket>();

  function put(raw: Raw, look: Placed): Modeller {
    const { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, finish = 'clay', color, shade = 0.28, joint = 0 } = look;
    const size: V3 = typeof scale === 'number' ? [scale, scale, scale] : scale;
    let bucket = buckets.get(finish);
    if (!bucket) {
      bucket = { positions: [], normals: [], colors: [], indices: [], joints: [] };
      buckets.set(finish, bucket);
    }
    const first = bucket.positions.length / 3;
    const heights = raw.points.map((p) => p[1]);
    const [low, high] = [Math.min(...heights), Math.max(...heights)];
    raw.points.forEach((p, i) => {
      const n = raw.normals[i]!;
      const place = turned([p[0] * size[0], p[1] * size[1], p[2] * size[2]], turn);
      const world: V3 = [place[0] + at[0], place[1] + at[1], place[2] + at[2]];
      const normal = unit(turned([n[0] / size[0], n[1] / size[1], n[2] / size[2]], turn));
      const own = typeof color === 'function' ? color(world, normal) : color;
      const light = typeof own === 'string' ? toLinear(own) : own;
      const dark =
        finish === 'glow'
          ? 1
          : 1 - shade * (1 - smooth(low, low + (high - low) * 0.55 + 1e-6, p[1])) * clamp(1 - normal[1], 0, 1);
      bucket.positions.push(...world);
      bucket.normals.push(...normal);
      bucket.colors.push(...light.map((v) => Math.round(clamp(v * dark, 0, 1) * 255)), 255);
      bucket.joints.push(joint);
    });
    const mirrored = size[0] * size[1] * size[2] < 0;
    for (let i = 0; i < raw.indices.length; i += 3) {
      const [a, b, c] = [raw.indices[i]!, raw.indices[i + 1]!, raw.indices[i + 2]!];
      bucket.indices.push(first + a, first + (mirrored ? c : b), first + (mirrored ? b : c));
    }
    return kit;
  }

  const kit: Modeller = {
    lathe(outline, look, segments = 28) {
      const points: V3[] = [];
      for (const [radius, y] of outline) {
        for (let c = 0; c <= segments; c++) {
          const angle = (c / segments) * Math.PI * 2;
          points.push([Math.sin(angle) * radius, y, Math.cos(angle) * radius]);
        }
      }
      return put(
        {
          points,
          normals: gridNormals(points, outline.length, segments + 1, true),
          indices: gridIndices(outline.length, segments + 1),
        },
        look,
      );
    },

    ball(radius, look, detail = 16) {
      const [rx, ry, rz] = typeof radius === 'number' ? [radius, radius, radius] : radius;
      const columns = Math.round(detail * 1.5) + 1;
      const points: V3[] = [];
      const normals: V3[] = [];
      for (let r = 0; r <= detail; r++) {
        const polar = Math.PI * (r / detail - 0.5);
        for (let c = 0; c < columns; c++) {
          const angle = (c / (columns - 1)) * Math.PI * 2;
          const n: V3 = [Math.cos(polar) * Math.sin(angle), Math.sin(polar), Math.cos(polar) * Math.cos(angle)];
          points.push([n[0] * rx, n[1] * ry, n[2] * rz]);
          normals.push(unit([n[0] / rx, n[1] / ry, n[2] / rz]));
        }
      }
      return put({ points, normals, indices: gridIndices(detail + 1, columns) }, look);
    },

    box([width, height, depth], round, look, detail = 3, pieces = 1) {
      const half: V3 = [width / 2, height / 2, depth / 2];
      const r = Math.min(round, ...half);
      // the grid is dense at the edges where the box bends, and has one big field between them
      const lines = half.map((end, axis) => {
        const bend = Array.from({ length: detail + 1 }, (_, i) => end - (r * i) / detail);
        const cuts =
          axis === 0 ? Array.from({ length: pieces - 1 }, (_, i) => (end - r) * ((2 * (i + 1)) / pieces - 1)) : [];
        return [...bend.map((at) => -at), ...cuts, ...bend.reverse()];
      });
      const raw: Raw = { points: [], normals: [], indices: [] };
      for (const [u, v, w, sign] of [
        [0, 1, 2, 1],
        [2, 1, 0, -1],
        [0, 2, 1, -1],
      ] as Array<[0 | 1 | 2, 0 | 1 | 2, 0 | 1 | 2, number]>) {
        for (const side of [1, -1]) {
          const first = raw.points.length;
          for (const b of lines[v]!) {
            for (const a of lines[u]!) {
              const outer: V3 = [0, 0, 0];
              outer[u] = a;
              outer[v] = b;
              outer[w] = side * half[w];
              const inner = outer.map((value, k) => clamp(value, -(half[k]! - r), half[k]! - r)) as V3;
              const n = unit([outer[0] - inner[0], outer[1] - inner[1], outer[2] - inner[2]]);
              raw.points.push([inner[0] + n[0] * r, inner[1] + n[1] * r + half[1], inner[2] + n[2] * r]);
              raw.normals.push(n);
            }
          }
          const flip = side * sign < 0;
          for (let i = 0, grid = gridIndices(lines[v]!.length, lines[u]!.length); i < grid.length; i += 3) {
            const [a, b, c] = [first + grid[i]!, first + grid[i + 1]!, first + grid[i + 2]!];
            raw.indices.push(a, flip ? c : b, flip ? b : c);
          }
        }
      }
      return put(raw, look);
    },

    tube(path, radius, look, segments = 8) {
      const points: V3[] = [];
      let side: V3 = [1, 0, 0];
      path.forEach((p, i) => {
        const [a, b] = [path[Math.max(0, i - 1)]!, path[Math.min(path.length - 1, i + 1)]!];
        const along = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
        const dot = side[0] * along[0] + side[1] * along[1] + side[2] * along[2];
        side = [side[0] - along[0] * dot, side[1] - along[1] * dot, side[2] - along[2] * dot];
        if (Math.hypot(...side) < 0.05) side = Math.abs(along[1]) < 0.9 ? [along[2], 0, -along[0]] : [1, 0, 0];
        side = unit(side);
        const other: V3 = [
          along[1] * side[2] - along[2] * side[1],
          along[2] * side[0] - along[0] * side[2],
          along[0] * side[1] - along[1] * side[0],
        ];
        const t = i / Math.max(1, path.length - 1);
        const size = typeof radius === 'number' ? radius : radius(t);
        for (let c = 0; c <= segments; c++) {
          const angle = (c / segments) * Math.PI * 2;
          const [x, y] = [Math.cos(angle) * size, Math.sin(angle) * size];
          points.push([
            p[0] + side[0] * x + other[0] * y,
            p[1] + side[1] * x + other[1] * y,
            p[2] + side[2] * x + other[2] * y,
          ]);
        }
      });
      const raw: Raw = {
        points,
        normals: gridNormals(points, path.length, segments + 1, true),
        indices: gridIndices(path.length, segments + 1),
      };
      return put(raw, look);
    },

    band(path, wide, look, up = [0, 1, 0]) {
      const points: V3[] = [];
      path.forEach((p, i) => {
        const half = (typeof wide === 'number' ? wide : wide(i / Math.max(1, path.length - 1))) / 2;
        for (const side of [-1, 1])
          points.push([p[0] + up[0] * half * side, p[1] + up[1] * half * side, p[2] + up[2] * half * side]);
      });
      return put(
        { points, normals: gridNormals(points, path.length, 2, false), indices: gridIndices(path.length, 2) },
        { shade: 0, ...look },
      );
    },

    land(radius, height, look, rings = 14, segments = 48) {
      const points: V3[] = [];
      // rings are closer together towards the rim
      const away =
        typeof rings === 'number'
          ? Array.from({ length: rings + 1 }, (_, r) => radius * (1 - (1 - r / rings) ** 1.25))
          : rings;
      for (const d of away) {
        for (let c = 0; c <= segments; c++) {
          const angle = -(c / segments) * Math.PI * 2;
          const [x, z] = [Math.sin(angle) * d, Math.cos(angle) * d];
          points.push([x, height(x, z), z]);
        }
      }
      return put(
        {
          points,
          normals: gridNormals(points, away.length, segments + 1, true),
          indices: gridIndices(away.length, segments + 1),
        },
        { shade: 0, ...look },
      );
    },

    document(name, only) {
      const doc = emptyDocument();
      const parts: MeshPart[] = [];
      for (const [finish, bucket] of buckets) {
        if (only && !only.includes(finish)) continue;
        doc.materials.push({ name: finish, ...FINISHES[finish] });
        parts.push({
          positions: new Float32Array(bucket.positions),
          normals: new Float32Array(bucket.normals),
          colors: new Uint8Array(bucket.colors),
          indices:
            bucket.positions.length / 3 > 65535 ? new Uint32Array(bucket.indices) : new Uint16Array(bucket.indices),
          material: doc.materials.length - 1,
        });
      }
      doc.meshes.push({ name, parts });
      doc.nodes.push({ name, mesh: 0 });
      doc.roots.push(0);
      return doc;
    },

    figure(name, joints, clips) {
      const doc = kit.document(name);
      [...buckets.values()].forEach((bucket, i) => {
        const part = doc.meshes[0]!.parts[i]!;
        part.joints = new Uint8Array(bucket.joints.length * 4);
        part.weights = new Uint8Array(bucket.joints.length * 4);
        bucket.joints.forEach((joint, v) => {
          part.joints![v * 4] = joint;
          part.weights![v * 4] = 255;
        });
      });
      doc.nodes[0]!.skin = 0;
      const inverseBind = new Float32Array(joints.length * 16);
      joints.forEach(({ name: own, parent, at }, i) => {
        const from = parent < 0 ? [0, 0, 0] : joints[parent]!.at;
        const children = joints.flatMap((other, k) => (other.parent === i ? [k + 1] : []));
        doc.nodes.push({
          name: own,
          translation: [at[0] - from[0]!, at[1] - from[1]!, at[2] - from[2]!],
          ...(children.length ? { children } : {}),
        });
        if (parent < 0) doc.roots.push(i + 1);
        inverseBind.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[0], -at[1], -at[2], 1], i * 16);
      });
      doc.skins.push({ name: 'rig', joints: joints.map((_, i) => i + 1), inverseBind });
      doc.animations.push(...clips);
      return doc;
    },
  };
  return kit;
}
