/** Footprints and what else somebody leaves behind while walking. A small ring of marks: the oldest one is used again. Pure. */
import { clamp, smooth } from '../math.ts';

export interface Mark {
  x: number;
  z: number;
  yaw: number;
  /** Time of the stage when it was made. */
  born: number;
  /** Counts all steps: left and right, and which colour. */
  n: number;
}
export interface TrailRules {
  /** Metres between two marks. */
  stride: number;
  /** Metres to the side of the way. */
  aside: number;
  seconds: number;
}

export function createTrail(size: number, { stride, aside, seconds }: TrailRules) {
  const marks: Array<Mark | null> = Array.from({ length: size }, () => null);
  let last: { x: number; z: number } | null = null;
  let n = 0;
  return {
    marks: marks as ReadonlyArray<Readonly<Mark> | null>,
    step(x: number, z: number, time: number): void {
      if (!last) {
        last = { x, z };
        return;
      }
      const [dx, dz] = [x - last.x, z - last.z];
      const way = Math.hypot(dx, dz);
      if (way < stride) return;
      last = { x, z };
      // somebody who was carried by the map leaves no marks
      if (way > stride * 6) return;
      const side = n % 2 ? 1 : -1;
      marks[n % size] = {
        x: x + (dz / way) * aside * side,
        z: z - (dx / way) * aside * side,
        yaw: (Math.atan2(dx, dz) * 180) / Math.PI,
        born: time,
        n,
      };
      n++;
    },
    /** How big number i is right now, 0 to 1. */
    size(i: number, time: number): number {
      const mark = marks[i];
      if (!mark) return 0;
      const age = (time - mark.born) / seconds;
      return smooth(0, 0.04, age) * (1 - smooth(0.6, 1, clamp(age, 0, 1)));
    },
  };
}
export type Trail = ReturnType<typeof createTrail>;

/** Points at even distances along a way that is written as x, y, x, y..., the first one a little ahead of its start. */
export function dotsAlong(way: readonly number[], every: number, most: number): Array<{ x: number; y: number }> {
  const dots: Array<{ x: number; y: number }> = [];
  let next = every;
  let gone = 0;
  for (let i = 2; i + 1 < way.length && dots.length < most; i += 2) {
    const [ax, ay, bx, by] = [way[i - 2]!, way[i - 1]!, way[i]!, way[i + 1]!];
    const long = Math.hypot(bx - ax, by - ay);
    while (long > 0 && next <= gone + long && dots.length < most) {
      const t = (next - gone) / long;
      dots.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
      next += every;
    }
    gone += long;
  }
  return dots;
}
