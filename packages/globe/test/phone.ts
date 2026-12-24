import { Rng, unproject } from '@game/core';
import type { WalkStep } from '../src/index.ts';
import { GpsWalker } from '../src/index.ts';
import { center, map } from './home.ts';

export interface Track {
  /** Metres per second at a second. */
  speed: (second: number) => number;
  seconds: number;
  /** Standard deviation of the position error on each axis. */
  sigma: number;
  /** Seconds after which the error has forgotten itself. */
  tau: number;
  /** Does the phone measure its speed? */
  doppler?: boolean;
  every?: number;
  /** The system keeps quiet until the position has changed by so many metres, as the app asks it to. */
  filterM?: number;
  /** Turns of 90 degrees every minute instead of gentle bends. */
  corners?: boolean;
}

/** A synthetic phone with the slowly changing error of real satellites and some wild mistakes. */
export function walkWithPhone(
  seed: number,
  o: Track,
): { truth: number; meters: number; ms: number; fast: number; steps: WalkStep[] } {
  const rng = new Rng(seed);
  const gauss = (): number => Math.sqrt(-2 * Math.log(rng.next() + 1e-12)) * Math.cos(2 * Math.PI * rng.next());
  const walker = new GpsWalker(map);
  const keep = Math.exp(-1 / o.tau);
  let [ex, ey, x, y, truth] = [o.sigma * gauss(), o.sigma * gauss(), 0, 0, 0];
  let direction = rng.range(0, 6.28);
  const steps: WalkStep[] = [];
  let told = { x: Number.POSITIVE_INFINITY, y: 0 };
  for (let t = 0; t < o.seconds; t++) {
    const v = o.speed(t);
    if (t % 60 === 0) direction += o.corners ? (rng.chance(0.5) ? 1 : -1) * (Math.PI / 2) : rng.range(-1, 1);
    x += v * Math.cos(direction);
    y += v * Math.sin(direction);
    truth += v;
    ex = keep * ex + Math.sqrt(1 - keep * keep) * o.sigma * gauss();
    ey = keep * ey + Math.sqrt(1 - keep * keep) * o.sigma * gauss();
    let accuracyM = o.sigma * 1.5 * rng.range(0.8, 1.25);
    let [wx, wy] = [0, 0];
    if (rng.chance(0.004)) {
      [wx, wy] = [120 * gauss(), 120 * gauss()];
      if (rng.chance(0.7)) accuracyM = 90;
    }
    if (t % (o.every ?? 1)) continue;
    const seen = { x: x + ex + wx, y: y + ey + wy };
    if (o.filterM && Math.hypot(seen.x - told.x, seen.y - told.y) < o.filterM) continue;
    told = seen;
    const speed = o.doppler ? Math.max(0, v + 0.25 * gauss()) * (v ? 1 : 0.3) : undefined;
    const step = walker.push({
      ...unproject(center, seen),
      accuracyM,
      speed,
      t: t * 1000,
    });
    if (step) steps.push(step);
  }
  const sum = (of: (s: WalkStep) => number): number => steps.reduce((n, s) => n + of(s), 0);
  return {
    truth,
    meters: sum((s) => s.meters),
    ms: sum((s) => s.ms),
    fast: sum((s) => Number(s.tooFast)) / steps.length,
    steps,
  };
}
