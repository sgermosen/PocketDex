/** Turns a distance field into a soft relief: a flat top and sloping bands around it. */
import { hypot } from '../geometry/lines.ts';
import type { Colour } from './colour.ts';
import { mix } from './colour.ts';
import type { Contour } from './contour.ts';
import { between, contour, refined } from './contour.ts';
import type { Field, Grid } from './grid.ts';
import type { Mesh } from './mesh.ts';
import { crossOver, triangulate } from './triangulate.ts';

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

export interface Cloth {
  plain: Colour;
  /** Only for a cushion: its border and its middle, where all of its triangles meet like folds. */
  rim?: Colour;
  heart?: Colour;
}

export interface ReliefOptions {
  tolerance: number;
  /** Changes the height of a point, for example where a street crosses water. */
  height?: (x: number, y: number, z: number, edge: number) => number;
  /** Colours that change slowly over the area. */
  tint?: (x: number, y: number, c: Colour) => Colour;
  /** What an inner area is made of. Asked once for each of them, with a point inside. */
  cloth?: (x: number, y: number) => Cloth;
  /** The height of the field at any point, if it is known better than its grid: curves become as round as they are. */
  exact?: (x: number, y: number) => number;
  /** Leaves out the inner area. */
  hollow?: boolean;
}

export function relief(mesh: Mesh, grid: Grid, field: Field, edges: readonly Edge[], o: ReliefOptions): void {
  let lower: Contour | null = null;
  edges.forEach((edge, i) => {
    const rough = contour(grid, field, edge.at, o.tolerance);
    const here = o.exact ? refined(rough, o.exact, o.tolerance * 1.8) : rough;
    if (lower) band(mesh, grid, field, edges, i, lower, here, o);
    lower = here;
  });
  if (lower && !o.hollow) flat(mesh, grid, field, edges[edges.length - 1]!, lower, edges.length - 1, o);
}

const slopeOf = (edges: readonly Edge[], i: number): number =>
  i < 1 || i >= edges.length ? 0 : (edges[i]!.z - edges[i - 1]!.z) / (edges[i]!.at - edges[i - 1]!.at);
/** Slope at a line: between the two bands, and level at the inner one so that the flat top begins without a crease. */
const lean = (edges: readonly Edge[], i: number): number =>
  i === 0
    ? slopeOf(edges, 1)
    : i === edges.length - 1
      ? slopeOf(edges, i) * 0.25
      : (slopeOf(edges, i) + slopeOf(edges, i + 1)) / 2;

function band(
  mesh: Mesh,
  grid: Grid,
  field: Field,
  edges: readonly Edge[],
  i: number,
  lower: Contour,
  upper: Contour,
  o: ReliefOptions,
): void {
  const [a, b] = [edges[i - 1]!, edges[i]!];
  const [leanA, leanB] = [lean(edges, i - 1), lean(edges, i)];
  const colours = [a.in ?? a.out, b.out] as const;
  const h = grid.step * 0.7;
  for (const { points, side, holes } of between(grid, field, lower, upper)) {
    const first = mesh.vertices;
    for (let k = 0; k < side.length; k++) {
      const [x, y] = [points[k * 2]!, points[k * 2 + 1]!];
      const share =
        side[k]! >= 0 ? side[k]! : Math.min(1, Math.max(0, (grid.sample(field, x, y) - a.at) / (b.at - a.at)));
      const gx = grid.sample(field, x + h, y) - grid.sample(field, x - h, y);
      const gy = grid.sample(field, x, y + h) - grid.sample(field, x, y - h);
      const l = hypot(gx, gy) || 1;
      const slope = leanA + (leanB - leanA) * share;
      let z = a.z + (b.z - a.z) * share;
      if (o.height) z = o.height(x, y, z, share < 0.5 ? i - 1 : i);
      let c = share === 0 ? colours[0] : share === 1 ? colours[1] : mix(colours[0], colours[1], share);
      if (o.tint) c = o.tint(x, y, c);
      mesh.vertex(x, y, z, (-gx / l) * slope, (-gy / l) * slope, 1, c);
    }
    const t = triangulate(points, holes);
    crossOver(t, points, side);
    for (let k = 0; k < t.length; k += 3) mesh.triangle(first + t[k]!, first + t[k + 1]!, first + t[k + 2]!);
  }
}

function flat(mesh: Mesh, grid: Grid, field: Field, edge: Edge, line: Contour, i: number, o: ReliefOptions): void {
  for (const { points, side, holes } of between(grid, field, line, null)) {
    const t = triangulate(points, holes);
    if (!t.length) continue;
    const cloth = o.cloth?.(...insideOf(points, t));
    const heart = cloth?.heart && !holes.length ? heartOf(points) : null;
    const c = (heart ? cloth?.rim : cloth?.plain) ?? edge.in ?? edge.out;
    const first = mesh.vertices;
    const put = (x: number, y: number, own: Colour): number =>
      mesh.vertex(x, y, o.height ? o.height(x, y, edge.z, i) : edge.z, 0, 0, 1, o.tint ? o.tint(x, y, own) : own);
    for (let k = 0; k < side.length; k++) put(points[k * 2]!, points[k * 2 + 1]!, c);
    if (cloth?.heart && heart) {
      const middle = put(...heart, cloth.heart);
      for (let k = 0; k < side.length; k++) mesh.triangle(first + k, first + ((k + 1) % side.length), middle);
    } else for (let k = 0; k < t.length; k += 3) mesh.triangle(first + t[k]!, first + t[k + 1]!, first + t[k + 2]!);
  }
}

/** A point well inside of an area: the middle of its largest triangle. */
function insideOf(p: readonly number[], t: readonly number[]): [x: number, y: number] {
  let [most, x, y] = [-1, 0, 0];
  for (let k = 0; k < t.length; k += 3) {
    const [a, b, c] = [t[k]! * 2, t[k + 1]! * 2, t[k + 2]! * 2];
    const area = (p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[b + 1]! - p[a + 1]!) * (p[c]! - p[a]!);
    if (area <= most) continue;
    most = area;
    [x, y] = [(p[a]! + p[b]! + p[c]!) / 3, (p[a + 1]! + p[b + 1]! + p[c + 1]!) / 3];
  }
  return [x, y];
}

/** A point from which the whole outline can be seen: the middle of its box, or null if that does not see everything. */
function heartOf(p: readonly number[]): [x: number, y: number] | null {
  let [x0, y0, x1, y1] = [p[0]!, p[1]!, p[0]!, p[1]!];
  for (let k = 2; k < p.length; k += 2) {
    [x0, x1] = [Math.min(x0, p[k]!), Math.max(x1, p[k]!)];
    [y0, y1] = [Math.min(y0, p[k + 1]!), Math.max(y1, p[k + 1]!)];
  }
  const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
  for (let k = 0; k < p.length; k += 2) {
    const n = (k + 2) % p.length;
    if ((p[k]! - x) * (p[n + 1]! - y) - (p[k + 1]! - y) * (p[n]! - x) < 0.05) return null;
  }
  return [x, y];
}
