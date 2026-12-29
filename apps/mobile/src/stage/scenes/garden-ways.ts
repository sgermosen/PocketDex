/** How somebody gets from one place in the garden to another without walking through anybody. Pure. */
import type { Garden, Point, Thing } from './garden-places.ts';
import { away } from './garden-places.ts';

/** From the middle of a friend to its elbow. */
const ELBOW = 0.24;

/** How close the straight way from a to b comes to a point. */
export function gapOf(a: Point, b: Point, other: Point): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(1, Math.max(0, ((other.x - a.x) * dx + (other.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - other.x, a.z + dz * t - other.z);
}
export const asThing = ({ x, z }: Point): Thing => ({ x, z, wide: ELBOW });

/** Whoever stands close to something already may of course walk away from it. */
const fits = (a: Point, b: Point, thing: Thing): boolean =>
  gapOf(a, b, thing) >= Math.min(ELBOW + thing.wide, away(a, thing) - 0.02);
export const isFree = (a: Point, b: Point, things: readonly Thing[]): boolean =>
  things.every((thing) => fits(a, b, thing));

const cross = (a: Point, b: Point, c: Point, d: Point): boolean => {
  const side = (p: Point, q: Point, r: Point): number => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};
/** How close two straight ways come to each other. */
const between = (a: Point, b: Point, [c, d]: Leg): number =>
  cross(a, b, c, d) ? 0 : Math.min(gapOf(a, b, c), gapOf(a, b, d), gapOf(c, d, a), gapOf(c, d, b));
/** One straight piece of the way of somebody who is walking at this moment. */
export type Leg = readonly [from: Point, to: Point];

/** Straight ahead, or around the others with one bend. null = there is no way without pushing somebody aside. */
export function wayTo(
  from: Point,
  to: Point,
  garden: Garden,
  others: readonly Point[],
  legs: readonly Leg[] = [],
): Point[] | null {
  const things = [...garden.things, ...others.map(asThing)];
  const free = (a: Point, b: Point): boolean =>
    isFree(a, b, things) && legs.every((leg) => between(a, b, leg) >= Math.min(ELBOW * 2, gapOf(...leg, a) - 0.02));
  if (free(from, to)) return [to];
  const long = (bend: Point): number => away(from, bend) + away(bend, to);
  const [bend] = garden.spots.filter((spot) => free(from, spot) && free(spot, to)).sort((a, b) => long(a) - long(b));
  return bend ? [{ x: bend.x, z: bend.z }, to] : null;
}

/** Just outside of the lawn on both sides: whoever comes to visit appears here, and whoever moves away goes there. */
const GATES: readonly Point[] = [-1, 1].flatMap((side) => [0.75, -0.05, -0.5, -1.7].map((z) => ({ x: side * 3.7, z })));

/** The gate with the freest way to this place. */
export function gateFor(place: Point, garden: Garden, others: readonly Point[]): Point {
  const things = [...garden.things, ...others.map(asThing)];
  const cost = (gate: Point): number =>
    things.reduce((sum, thing) => sum + (fits(gate, place, thing) ? 0 : 1), 0) + away(gate, place) * 0.1;
  return [...GATES].sort((a, b) => cost(a) - cost(b))[0]!;
}
