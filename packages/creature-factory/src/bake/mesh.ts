import type { MeshPart } from '@game/glb';
import type { Piece } from '../assemble.ts';
import type { DensityField } from '../geometry/occlusion.ts';
import type { Patch } from '../geometry/patch.ts';
import { type ColorLookup, type Rgb, shade, toLinear } from '../paint/color.ts';
import { type Skeleton, type Weights, weightsOf } from '../rig/skeleton.ts';
import type { Decal } from './face.ts';
import { colourAlong, type Skin, type Zone } from './skin.ts';

/** From creature space to the space of the file: feet on the ground, one unit high. */
export interface FileSpace {
  scale: number;
  lift: number;
}

interface Source {
  patch: Patch;
  uv(column: number, row: number, area?: Zone['area']): [number, number];
  /** Rows of flat parts whose pixels lie somewhere else in the texture. */
  zones?: readonly Zone[];
  /** Linear RGBA multiplier of a point. */
  color?(index: number, row: number): readonly [number, number, number, number];
  weights?(y: number, v: number): Weights;
}

/** Merges patches into one primitive. */
export function mergeParts(
  sources: readonly Source[],
  space: FileSpace,
  material: number,
  origin = [0, 0, 0],
): MeshPart {
  const extra = ({ zones, patch }: Source) => ((zones?.length ?? 1) - 1) * patch.columns;
  const count = sources.reduce((n, s) => n + s.patch.count + extra(s), 0);
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const colors = sources.some((s) => s.color) ? new Uint8Array(count * 4).fill(255) : undefined;
  const joints = sources.some((s) => s.weights) ? new Uint8Array(count * 4) : undefined;
  const weights = joints ? new Uint8Array(count * 4) : undefined;
  const triangles: number[] = [];
  let first = 0;
  for (const source of sources) {
    const { patch, uv, color, weights: carry, zones = [{ from: 0 }] as readonly Partial<Zone>[] } = source;
    const { positions: p, normals: n, columns, rows, vs } = patch;
    // a row between two zones is written twice, once for each of them
    const lines = zones.flatMap(({ from = 0, area }, z) => {
      const end = zones[z + 1]?.from ?? rows;
      const start = z ? from - 1 : 0;
      return Array.from({ length: end - start }, (_, i) => ({ row: start + i, area }));
    });
    for (const [line, { row, area }] of lines.entries()) {
      for (let column = 0; column < columns; column++) {
        const k = row * columns + column;
        const o = first + line * columns + column;
        const y = p[k * 3 + 1];
        positions[o * 3] = p[k * 3] * space.scale - origin[0];
        positions[o * 3 + 1] = (y + space.lift) * space.scale - origin[1];
        positions[o * 3 + 2] = p[k * 3 + 2] * space.scale - origin[2];
        normals.set(unit(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]), o * 3);
        uvs.set(uv(column, row, area), o * 2);
        if (colors && color) {
          const c = color(k, row);
          for (let i = 0; i < 4; i++) colors[o * 4 + i] = Math.round(Math.min(1, Math.max(0, c[i])) * 255);
        }
        if (joints && weights && carry) {
          const [a, wa, b, wb] = carry(y, vs[row]);
          // a joint without weight must be the first one, or strict readers complain
          joints[o * 4] = a;
          joints[o * 4 + 1] = wb ? b : 0;
          if (a === b) weights[o * 4] = 255;
          else {
            weights[o * 4] = wa;
            weights[o * 4 + 1] = wb;
          }
          if (a === b) joints[o * 4 + 1] = 0;
          if (!weights[o * 4]) joints[o * 4] = 0;
        }
      }
    }
    patch.eachTriangle((a, b, c) => {
      if (flat(p, a, b, c)) return;
      // a triangle belongs to the zone of its later row; every zone moves the ones after it by a row
      const last = Math.floor(Math.max(a, b, c) / columns);
      const zone = Math.max(
        0,
        zones.findLastIndex(({ from = 0 }) => last >= from),
      );
      for (const k of [a, b, c]) triangles.push(first + k + zone * columns);
    });
    first += lines.length * columns;
  }
  return {
    positions,
    normals,
    uvs,
    ...(colors ? { colors } : {}),
    ...(joints && weights ? { joints, weights } : {}),
    indices: count > 65535 ? Uint32Array.from(triangles) : Uint16Array.from(triangles),
    material,
  };
}

function unit(x: number, y: number, z: number): [number, number, number] {
  const l = Math.hypot(x, y, z);
  return l > 1e-6 ? [x / l, y / l, z / l] : [0, 1, 0];
}

/** Rows that were doubled for a crisp ring make triangles without an area. */
function flat(p: Float32Array, a: number, b: number, c: number): boolean {
  const [ax, ay, az] = [p[a * 3], p[a * 3 + 1], p[a * 3 + 2]];
  const [ux, uy, uz] = [p[b * 3] - ax, p[b * 3 + 1] - ay, p[b * 3 + 2] - az];
  const [vx, vy, vz] = [p[c * 3] - ax, p[c * 3 + 1] - ay, p[c * 3 + 2] - az];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-9;
}

/** Light that bounces between near walls keeps the shade of bright colours bright and saturated. */
function bounce(visibility: number, albedo: number): number {
  const a = 2.0404 * albedo - 0.3324;
  const b = -4.7951 * albedo + 0.6417;
  const c = 2.7552 * albedo + 0.6903;
  return Math.max(visibility, ((visibility * a + b) * visibility + c) * visibility);
}

export function solidPart(
  pieces: readonly Piece[],
  skin: Skin,
  skeleton: Skeleton,
  spine: readonly [number, number],
  color: ColorLookup,
  field: DensityField,
  space: FileSpace,
  material: number,
): MeshPart {
  const sources = pieces.map((piece): Source => {
    const { patch, spec, finish } = piece;
    const tone = colourAlong(piece, color);
    const contact = spec.ao ?? 1;
    const groove = patch.valley ? (spec.valley ?? 0.5) : 0;
    const { positions: p, normals: n, valley } = patch;
    const [, low, , , high] = patch.bounds();
    const inner = (finish.inner ?? 0) / (high - low || 1);
    return {
      patch,
      uv: (column, row, area) => skin.uv(piece, column, row, area),
      zones: skin.zones(piece),
      weights: weightsOf(piece, skeleton, spine),
      color(k, row) {
        const own: Rgb = tone(patch.vs[row]);
        const albedo = toLinear(own);
        const seen = field.visibility(p[k * 3], p[k * 3 + 1], p[k * 3 + 2], n[k * 3], n[k * 3 + 1], n[k * 3 + 2]);
        const open = 1 - (1 - seen) * contact;
        const depth =
          (groove && valley ? valley[k] * groove : 0) + (inner * (p[k * 3 + 1] - low) ** 2) / (high - low || 1);
        const dark = depth ? toLinear(shade(own, -0.36 * depth)) : albedo;
        return [0, 1, 2]
          .map((i) => {
            const lit = finish.metal ? open : bounce(open, albedo[i]);
            return lit * (albedo[i] > 0.002 ? Math.min(1, dark[i] / albedo[i]) : 1);
          })
          .concat(1) as unknown as [number, number, number, number];
      },
    };
  });
  return mergeParts(sources, space, material);
}

export function clearPart(
  pieces: readonly Piece[],
  skin: Skin,
  skeleton: Skeleton,
  spine: readonly [number, number],
  space: FileSpace,
  material: number,
): MeshPart {
  const sources = pieces.map((piece): Source => {
    const middle = piece.spec.alpha ?? piece.finish.alpha ?? 1;
    const rim = piece.finish.rim ?? middle;
    const n = piece.patch.normals;
    return {
      patch: piece.patch,
      uv: (column, row, area) => skin.uv(piece, column, row, area),
      zones: skin.zones(piece),
      weights: weightsOf(piece, skeleton, spine),
      // thicker towards the outline, as seen from the front: without it nobody would notice clear glass
      color: (k) => [1, 1, 1, middle + (rim - middle) * (1 - Math.min(1, Math.abs(n[k * 3 + 2]) * 1.04)) ** 2],
    };
  });
  return mergeParts(sources, space, material);
}

const decalUv =
  ({ patch, window: [u0, v0, u1, v1] }: Decal) =>
  (column: number, row: number): [number, number] => {
    const k = (row * patch.columns + column) * 2;
    return [u0 + (u1 - u0) * patch.uvs[k], v1 + (v0 - v1) * patch.uvs[k + 1]];
  };

/** Stickers that bend with the skin below them. */
export function decalPart(
  decals: readonly Decal[],
  skeleton: Skeleton,
  spine: readonly [number, number],
  space: FileSpace,
  material: number,
): MeshPart {
  const sources = decals.map((decal): Source => {
    const { alpha } = decal.patch;
    return {
      patch: decal.patch,
      uv: decalUv(decal),
      weights: weightsOf(decal.host, skeleton, spine),
      ...(alpha?.some((a) => a < 1) ? { color: (k: number) => [1, 1, 1, alpha[k]] as const } : {}),
    };
  });
  return mergeParts(sources, space, material);
}

/** One expression as a stiff mask around its joint. */
export function facePart(
  decals: readonly Decal[],
  space: FileSpace,
  material: number,
  origin: readonly number[],
): MeshPart {
  return mergeParts(
    decals.map((decal) => ({ patch: decal.patch, uv: decalUv(decal) })),
    space,
    material,
    [...origin],
  );
}
