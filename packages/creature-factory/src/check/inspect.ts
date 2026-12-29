import type { Assembly, Piece } from '../assemble.ts';

import { boundsOf, type Patch } from '../geometry/patch.ts';
import { type Problem, warning } from './problem.ts';
import { DepthView } from './raster.ts';

/**
 * Finds the mistakes people make when they place parts by numbers: parts nobody can see, parts that float,
 * eyes behind a beard, limbs that turn around the wrong point.
 */
export function inspect(assembly: Assembly, face: readonly { role: string; patch: Patch }[]): Problem[] {
  const solid = assembly.pieces.filter((p) => p.finish.alpha === undefined);
  return [
    ...hidden(solid),
    ...covered(solid, face, assembly.look.yaw ?? -18),
    ...overTheEdge(face),
    ...floating(solid),
    ...pivots(assembly),
    ...ground(assembly),
  ];
}

const percent = (share: number): string => `${Math.round(share * 100)} %`;
const nameOf = (p: Piece): string =>
  p.name && p.group && p.group !== p.name ? `${p.group}/${p.name}` : p.name || p.group || p.spec.shape || 'a part';

function camera(patches: readonly Patch[], size: number, yaw: number, pitch = 0): DepthView {
  const { centre, low, high } = boundsOf(patches);
  const extent = Math.max(high[1] - low[1], Math.hypot(high[0] - low[0], high[2] - low[2])) * 1.04;
  return new DepthView(size, centre, extent, yaw, pitch);
}

/** Parts that are swallowed by others from every side. */
function hidden(solid: readonly Piece[]): Problem[] {
  const seen = new Map(solid.map((p) => [nameOf(p), 0]));
  const patches = solid.map((p) => p.patch);
  const around = Array.from({ length: 6 }, (_, i): [number, number] => [i * 60, 0]);
  // from above one can look into cups and wells
  for (const [yaw, pitch] of [...around, [0, 50], [180, 50]]) {
    const view = camera(patches, 180, yaw, pitch);
    patches.forEach((patch, i) => view.add(patch, i));
    for (const i of view.nearest) if (i >= 0) seen.set(nameOf(solid[i]), (seen.get(nameOf(solid[i])) ?? 0) + 1);
  }
  return [...seen]
    .filter(([, pixels]) => pixels < 3)
    .map(([name]) => warning(`"${name}" is swallowed by other parts: nobody can see it`));
}

/** How much of the eyes and the mouth is behind something, from the angle of the portrait. */
function covered(solid: readonly Piece[], face: readonly { role: string; patch: Patch }[], yaw: number): Problem[] {
  if (!face.length || !solid.length) return [];
  const view = camera(
    solid.map((p) => p.patch),
    260,
    yaw,
  );
  solid.forEach((p, i) => view.add(p.patch, i));
  const problems: Problem[] = [];
  for (const { role, patch } of face) {
    const { uvs } = patch;
    // the drawing fills the middle of its patch
    const inside = (i: number) => Math.abs(uvs[i * 2] - 0.5) < 0.34 && Math.abs(uvs[i * 2 + 1] - 0.5) < 0.34;
    let all = 0;
    const by = new Map<string, number>();
    view.scan(
      patch,
      (pixel, depth) => {
        all++;
        if (view.depth[pixel] < depth + 0.03) return;
        const name = nameOf(solid[view.nearest[pixel]]);
        by.set(name, (by.get(name) ?? 0) + 1);
      },
      inside,
    );
    const behind = [...by.values()].reduce((a, b) => a + b, 0);
    if (behind <= all * 0.14) continue;
    const [name] = [...by].sort((a, b) => b[1] - a[1])[0];
    problems.push(warning(`"${name}" covers ${percent(behind / all)} of the ${role}`));
  }
  return problems;
}

function overTheEdge(face: readonly { role: string; patch: Patch }[]): Problem[] {
  return face.flatMap(({ role, patch }) => {
    const { alpha, uvs } = patch;
    if (!alpha) return [];
    let [all, on] = [0, 0];
    alpha.forEach((a, i) => {
      if (Math.abs(uvs[i * 2] - 0.5) > 0.42 || Math.abs(uvs[i * 2 + 1] - 0.5) > 0.42) return;
      all++;
      on += a;
    });
    return on < all * 0.9
      ? [
          warning(
            `the ${role} hangs over the edge of its host (${percent(on / all)} on the skin): smaller "gap" or "size"`,
          ),
        ]
      : [];
  });
}

const CELL = 0.035;

/** Points on the surface, no farther apart than a cell. */
function samplesOf(patch: Patch): Float32Array {
  const out: number[] = [];
  const p = patch.positions;
  patch.eachTriangle((a, b, c) => {
    const edge = (i: number, j: number) =>
      Math.hypot(p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]);
    const n = Math.max(1, Math.ceil(Math.max(edge(a, b), edge(b, c), edge(c, a)) / CELL));
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= n - i; j++) {
        for (let k = 0; k < 3; k++) out.push((p[a * 3 + k] * (n - i - j) + p[b * 3 + k] * i + p[c * 3 + k] * j) / n);
      }
    }
  });
  return Float32Array.from(out);
}

/** Parts that touch nothing. Surfaces are sampled into a grid of small cells; neighbours belong together. */
function floating(solid: readonly Piece[]): Problem[] {
  const cells = new Map<number, number>();
  const group = solid.map((_, i) => i);
  const root = (i: number): number => {
    let at = i;
    while (group[at] !== at) at = group[at];
    group[i] = at;
    return at;
  };
  const key = (x: number, y: number, z: number) => (x + 200) * 160000 + (y + 200) * 400 + z + 200;
  const samples = solid.map((p) => samplesOf(p.patch));
  samples.forEach((list, i) => {
    for (let s = 0; s < list.length; s += 3) {
      const [x, y, z] = [list[s], list[s + 1], list[s + 2]].map((v) => Math.floor(v / CELL));
      if (cells.get(key(x, y, z)) === i) continue;
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          for (let c = -1; c <= 1; c++) {
            const other = cells.get(key(x + a, y + b, z + c));
            if (other !== undefined && root(other) !== root(i)) group[root(i)] = root(other);
          }
        }
      }
      cells.set(key(x, y, z), i);
    }
  });
  // the largest connected group is the toy, everything else has come off
  const size = new Map<number, number>();
  solid.forEach((_, i) => size.set(root(i), (size.get(root(i)) ?? 0) + samples[i].length));
  const main = [...size].sort((a, b) => b[1] - a[1])[0]?.[0];
  const names = new Set<string>();
  return solid.flatMap((piece, i) => {
    const name = nameOf(piece);
    if (root(i) === main || piece.loose || names.has(name)) return [];
    names.add(name);
    let gap = 99;
    samples.forEach((list, j) => {
      if (root(j) !== main) return;
      for (let s = 0; s < samples[i].length; s += 15) {
        for (let t = 0; t < list.length; t += 24) {
          gap = Math.min(
            gap,
            Math.hypot(samples[i][s] - list[t], samples[i][s + 1] - list[t + 1], samples[i][s + 2] - list[t + 2]),
          );
        }
      }
    });
    return [warning(`"${name}" floats ${gap.toFixed(2)} away from the rest (write "loose": true if it should)`)];
  });
}

/** A part that moves has to turn around a point on itself, not around the floor. */
function pivots({ bones, pieces }: Assembly): Problem[] {
  return bones.flatMap((bone) => {
    if (bone.link !== undefined || ['root', 'body', 'head', 'ground'].includes(bone.name)) return [];
    const own = pieces.filter((p) => p.bone === bone.name);
    if (!own.length || bone.mirrored) return [];
    const far = Math.min(
      ...own.map(({ patch }) => {
        const box = patch.bounds();
        return Math.hypot(...[0, 1, 2].map((k) => Math.max(box[k] - bone.pivot[k], 0, bone.pivot[k] - box[k + 3])));
      }),
    );
    return far > 0.15
      ? [
          warning(
            `"${bone.name}" moves around a point ${far.toFixed(2)} away from it: place it with "at" or set "pivot"`,
          ),
        ]
      : [];
  });
}

function ground({ base, look, pieces }: Assembly): Problem[] {
  if (look.life?.float) return [];
  if (base > 0.05) {
    return [warning(`the model hovers ${base.toFixed(2)} above the ground: lower it, add feet or set life.float`)];
  }
  if (base > -0.04) return [];
  const lowest = pieces.reduce((a, b) => (b.patch.bounds()[1] < a.patch.bounds()[1] ? b : a));
  return [warning(`"${nameOf(lowest)}" reaches ${(-base).toFixed(2)} below the ground: everything else will hover`)];
}
