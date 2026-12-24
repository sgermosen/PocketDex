/** Turns a distance field into a soft relief: a flat top and sloping bands around it. */
import earcut from 'earcut';
import type { Colour } from './colour.ts';
import type { Contour } from './contour.ts';
import type { Field, Grid } from './grid.ts';
import type { Mesh } from './mesh.ts';
import { mix } from './colour.ts';
import { between, contour } from './contour.ts';

/** One line around the area. The first one is the outermost. */
export interface Edge {
  /** Distance to the border of the area, positive = inside. */
  at: number;
  /** Height in metres. */
  z: number;
  /** Colour of the band outside of this line, and of everything inside of it if different. */
  out: Colour;
  in?: Colour;
}

export interface ReliefOptions {
  tolerance: number;
  /** Changes the height of a point, for example where a street crosses water. */
  height?: (x: number, y: number, z: number, edge: number) => number;
  /** Colours that change slowly over the area. */
  tint?: (x: number, y: number, c: Colour) => Colour;
  /** Leaves out the inner area. */
  hollow?: boolean;
}

export function relief(mesh: Mesh, grid: Grid, field: Field, edges: readonly Edge[], o: ReliefOptions): void {
  let lower: Contour | null = null;
  edges.forEach((edge, i) => {
    const here = contour(grid, field, edge.at, o.tolerance);
    if (lower) band(mesh, grid, field, edges, i, lower, here, o);
    lower = here;
  });
  if (lower && !o.hollow) flat(mesh, grid, field, edges[edges.length - 1]!, lower, edges.length - 1, o);
}

const slopeOf = (edges: readonly Edge[], i: number): number => (i < 1 || i >= edges.length ? 0 : (edges[i]!.z - edges[i - 1]!.z) / (edges[i]!.at - edges[i - 1]!.at));
/** Slope at a line: between the two bands, and level at the inner one so that the flat top begins without a crease. */
const lean = (edges: readonly Edge[], i: number): number => (i === 0 ? slopeOf(edges, 1) : i === edges.length - 1 ? slopeOf(edges, i) * 0.25 : (slopeOf(edges, i) + slopeOf(edges, i + 1)) / 2);

function band(mesh: Mesh, grid: Grid, field: Field, edges: readonly Edge[], i: number, lower: Contour, upper: Contour, o: ReliefOptions): void {
  const [a, b] = [edges[i - 1]!, edges[i]!];
  const [leanA, leanB] = [lean(edges, i - 1), lean(edges, i)];
  const colours = [a.in ?? a.out, b.out] as const;
  const h = grid.step * 0.7;
  for (const { points, side, holes } of between(grid, field, lower, upper)) {
    const first = mesh.vertices;
    for (let k = 0; k < side.length; k++) {
      const [x, y] = [points[k * 2]!, points[k * 2 + 1]!];
      const share = side[k]! >= 0 ? side[k]! : Math.min(1, Math.max(0, (grid.sample(field, x, y) - a.at) / (b.at - a.at)));
      const gx = grid.sample(field, x + h, y) - grid.sample(field, x - h, y);
      const gy = grid.sample(field, x, y + h) - grid.sample(field, x, y - h);
      const l = Math.hypot(gx, gy) || 1;
      const slope = leanA + (leanB - leanA) * share;
      let z = a.z + (b.z - a.z) * share;
      if (o.height) z = o.height(x, y, z, share < 0.5 ? i - 1 : i);
      let c = share === 0 ? colours[0] : share === 1 ? colours[1] : mix(colours[0], colours[1], share);
      if (o.tint) c = o.tint(x, y, c);
      mesh.vertex(x, y, z, (-gx / l) * slope, (-gy / l) * slope, 1, c);
    }
    fill(mesh, points, holes, first);
  }
}

function flat(mesh: Mesh, grid: Grid, field: Field, edge: Edge, line: Contour, i: number, o: ReliefOptions): void {
  const c = edge.in ?? edge.out;
  for (const { points, side, holes } of between(grid, field, line, null)) {
    const first = mesh.vertices;
    for (let k = 0; k < side.length; k++) {
      const [x, y] = [points[k * 2]!, points[k * 2 + 1]!];
      mesh.vertex(x, y, o.height ? o.height(x, y, edge.z, i) : edge.z, 0, 0, 1, o.tint ? o.tint(x, y, c) : c);
    }
    fill(mesh, points, holes, first);
  }
}

function fill(mesh: Mesh, points: number[], holes: number[], first: number): void {
  const t = earcut(points, holes, 2);
  // earcut keeps no direction: every triangle is turned to the sky here
  for (let k = 0; k < t.length; k += 3) {
    const [a, b, c] = [t[k]!, t[k + 1]!, t[k + 2]!];
    const up = (points[b * 2]! - points[a * 2]!) * (points[c * 2 + 1]! - points[a * 2 + 1]!) - (points[b * 2 + 1]! - points[a * 2 + 1]!) * (points[c * 2]! - points[a * 2]!);
    if (up > 0) mesh.triangle(first + a, first + b, first + c);
    else if (up < 0) mesh.triangle(first + a, first + c, first + b);
  }
}
