/** Is a model of the clay kit really closed? For tests. */
import type { Modeller } from '../../src/stage/clay/kit.ts';

type Corner = readonly [number, number, number];
interface Triangle {
  corners: [Corner, Corner, Corner];
  normals: [Corner, Corner, Corner];
}
export function trianglesOf(kit: Modeller): Triangle[] {
  return kit.document('test').meshes[0]!.parts.flatMap(({ positions, normals, indices }) => {
    const at = (list: ArrayLike<number>, i: number): Corner => [list[i * 3]!, list[i * 3 + 1]!, list[i * 3 + 2]!];
    return Array.from({ length: indices.length / 3 }, (_, i): Triangle => {
      const ids = [indices[i * 3]!, indices[i * 3 + 1]!, indices[i * 3 + 2]!];
      return {
        corners: ids.map((id) => at(positions, id)) as Triangle['corners'],
        normals: ids.map((id) => at(normals!, id)) as Triangle['normals'],
      };
    });
  });
}

/** Volume enclosed by the triangles: positive only when they all look outwards. */
export function volume(kit: Modeller): number {
  return trianglesOf(kit).reduce(
    (sum, { corners: [a, b, c] }) =>
      sum +
      (a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])) /
        6,
    0,
  );
}

/** Share of the corners whose normal looks to the same side as their triangle. */
export function agreement(kit: Modeller): number {
  let good = 0;
  let all = 0;
  for (const {
    corners: [a, b, c],
    normals,
  } of trianglesOf(kit)) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const face = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    if (Math.hypot(...face) < 1e-9) continue;
    for (const n of normals) {
      all++;
      if (n[0] * face[0] + n[1] * face[1] + n[2] * face[2] > 0) good++;
    }
  }
  return good / all;
}
