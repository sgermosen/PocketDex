/** Golden dust behind a finger or a walking thing. Plain sums without React, so that a test can check them. */
import { chance } from './recipes.ts';

export interface Grain {
  x: number;
  y: number;
  /** Seconds since it left the finger. */
  age: number;
  drift: number;
  size: number;
}
export interface Dust {
  grains: Grain[];
  /** The finger one frame earlier. null = it was not on the glass. */
  last: { x: number; y: number } | null;
  /** Way of the finger since the newest grain. */
  way: number;
  /** Seconds since the newest grain. */
  rest: number;
  /** All grains so far: each one falls a little differently. */
  count: number;
}
export const NO_DUST: Dust = { grains: [], last: null, way: 0, rest: 0, count: 0 };

export const DUST_LIFE = 0.95;
/** More would only be seen behind a very quick finger. */
export const MOST_DUST = 60;
/** A finger that rests still glitters a little. */
const REST = 0.16;

/** One frame later. every = pixels of way per grain, so the trail is as dense behind a quick finger as behind a slow one. */
export function nextDust(dust: Dust, finger: { x: number; y: number } | null, dt: number, every: number): Dust {
  'worklet';
  const grains: Grain[] = [];
  for (const one of dust.grains) {
    const age = one.age + dt;
    if (age < DUST_LIFE) grains.push({ ...one, age, x: one.x + one.drift * dt, y: one.y + (16 + one.age * 60) * dt });
  }
  if (!finger) return { grains, last: null, way: 0, rest: 0, count: dust.count };

  const from = dust.last ?? finger;
  const way = dust.way + Math.hypot(finger.x - from.x, finger.y - from.y);
  const rest = dust.rest + dt;
  const passed = Math.floor(way / every);
  const fresh = Math.min(MOST_DUST, passed || (!dust.last || rest > REST ? 1 : 0));
  for (let k = 1; k <= fresh; k++) {
    const n = dust.count + k;
    const share = k / fresh;
    grains.push({
      x: from.x + (finger.x - from.x) * share + (chance(n, 1) - 0.5) * 24,
      y: from.y + (finger.y - from.y) * share + (chance(n, 2) - 0.5) * 24,
      age: 0,
      drift: (chance(n, 3) - 0.5) * 40,
      size: 5 + chance(n, 4) * 7,
    });
  }
  return {
    grains: grains.slice(-MOST_DUST),
    last: { x: finger.x, y: finger.y },
    way: way - passed * every,
    rest: fresh ? 0 : rest,
    count: dust.count + fresh,
  };
}

/** Grows quickly, then shrinks away. */
export function grainSize({ age, size }: Grain): number {
  'worklet';
  return size * Math.sin(Math.min(1, age / DUST_LIFE + 0.14) * Math.PI);
}
