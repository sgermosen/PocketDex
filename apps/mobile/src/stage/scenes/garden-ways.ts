/** How somebody gets from one place in the garden to another without walking through anybody. Pure. */
import { clamp } from '../math.ts';
import type { Garden, Point, Thing } from './garden-places.ts';
import { away } from './garden-places.ts';

/** From the middle of a friend to its elbow, in metres. Whoever is wide pulls them in a little, otherwise nobody would get past. */
export const elbowOf = (width: number): number => clamp(width * 0.33, 0.22, 0.42);

/** How close the straight way from a to b comes to a point. */
function gapOf(a: Point, b: Point, other: Point): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.min(1, Math.max(0, ((other.x - a.x) * dx + (other.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(a.x + dx * t - other.x, a.z + dz * t - other.z);
}

/** Whoever stands close to something already may of course walk away from it. */
const fits = (a: Point, b: Point, wide: number, thing: Thing): boolean =>
  gapOf(a, b, thing) >= Math.min(wide + thing.wide, away(a, thing) - 0.02);

const cross = (a: Point, b: Point, c: Point, d: Point): boolean => {
  const side = (p: Point, q: Point, r: Point): number => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};
/** One straight piece of the way of somebody who is walking at this moment. `wide` = to its elbow. */
export interface Leg {
  from: Point;
  to: Point;
  wide: number;
}
/** How close two straight ways come to each other. */
const between = (a: Point, b: Point, { from, to }: Leg): number =>
  cross(a, b, from, to) ? 0 : Math.min(gapOf(a, b, from), gapOf(a, b, to), gapOf(from, to, a), gapOf(from, to, b));

/** Straight ahead, or around the others with one bend. null = there is no way without pushing somebody aside. */
export function wayTo(
  who: Thing,
  to: Point,
  garden: Garden,
  others: readonly Thing[],
  legs: readonly Leg[] = [],
): Point[] | null {
  const things = [...garden.things, ...others];
  const free = (a: Point, b: Point): boolean =>
    things.every((thing) => fits(a, b, who.wide, thing)) &&
    legs.every((leg) => between(a, b, leg) >= Math.min(who.wide + leg.wide, gapOf(leg.from, leg.to, a) - 0.02));
  if (free(who, to)) return [to];
  const long = (bend: Point): number => away(who, bend) + away(bend, to);
  const [bend] = garden.spots.filter((spot) => free(who, spot) && free(spot, to)).sort((a, b) => long(a) - long(b));
  return bend ? [{ x: bend.x, z: bend.z }, to] : null;
}

/** Just outside of the lawn on both sides: whoever comes to visit appears here, and whoever moves away goes there. */
const GATES: readonly Point[] = [-1, 1].flatMap((side) => [0.75, -0.05, -0.5, -1.7].map((z) => ({ x: side * 3.7, z })));

/** The gate with the freest way to the place of this friend. */
export function gateFor(who: Thing, garden: Garden, others: readonly Thing[]): Point {
  const things = [...garden.things, ...others];
  const cost = (gate: Point): number =>
    things.reduce((sum, thing) => sum + (fits(gate, who, who.wide, thing) ? 0 : 1), 0) + away(gate, who) * 0.1;
  return [...GATES].sort((a, b) => cost(a) - cost(b))[0]!;
}
