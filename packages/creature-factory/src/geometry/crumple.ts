import { randomFrom, range, type Vec3 } from './math.ts';

/** A flat piece of a crumpled ball: its plane, and the three planes through its edges and the middle. */
interface Facet {
  normal: Vec3;
  distance: number;
  edges: Vec3[];
}

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Corners all over a ball, every one pulled out or pushed in a little, with flat triangles between neighbours. */
function facetsOf(count: number, height: number, seed: number): Facet[] {
  const random = randomFrom(seed);
  const corners = range(count).map((i): Vec3 => {
    const up = 1 - (2 * (i + 0.5)) / count + (random() - 0.5) * (1.6 / count);
    const turn = i * 2.39996 + (random() - 0.5) * 1.3;
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    return [Math.cos(turn) * flat, up, Math.sin(turn) * flat];
  });
  const moved = corners.map((corner) => times(corner, 1 + (random() * 2 - 1) * height));
  const facets: Facet[] = [];
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      for (let k = j + 1; k < count; k++) {
        const [a, b, c] = [corners[i], corners[j], corners[k]];
        const across = cross(minus(b, a), minus(c, a));
        const outside = dot(across, a) < 0 ? times(across, -1) : across;
        const limit = dot(outside, a) + 1e-9;
        // three corners are neighbours when no other corner lies outside of their plane
        if (corners.some((other) => dot(outside, other) > limit)) continue;
        const normal = cross(minus(moved[j], moved[i]), minus(moved[k], moved[i]));
        const turn = dot(cross(a, b), c) > 0 ? 1 : -1;
        const edges = [cross(a, b), cross(b, c), cross(c, a)].map((edge) => times(edge, turn));
        facets.push({ normal, distance: dot(normal, moved[i]), edges });
      }
    }
  }
  return facets;
}

/** How far the skin of a crumpled ball with radius 1 lies from its middle, in any direction. */
export function crumpledBall(count: number, height: number, seed: number): (direction: Vec3) => number {
  const facets = facetsOf(count, height, seed);
  return (direction) => {
    let best = facets[0];
    let most = -Infinity;
    for (const facet of facets) {
      const inside = Math.min(...facet.edges.map((edge) => dot(edge, direction)));
      if (inside > most) [best, most] = [facet, inside];
    }
    return best.distance / (dot(best.normal, direction) || 1);
  };
}
