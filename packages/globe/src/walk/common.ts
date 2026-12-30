/** What all three walkers share: speed watch, ring, edge of the globe. */

import type { Vec2 } from '@game/core';
import { BALANCE, ringOf } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { GlobeMap, WalkStep } from '../types.ts';

const M = BALANCE.movement;
export const kmh = (metersPerSecond: number): number => metersPerSecond * 3.6;
/** Nobody walks or runs like this: car, bus or train. */
const VEHICLE_KMH = 25;
/** A bus that waits at a traffic light is still a bus. */
const VEHICLE_REST_MS = 45_000;
const MIN_WINDOW_S = 6;
/** The edge has a little width, or the message would flicker on it. */
const EDGE_M = 6;

/** So many samples in a row that are older than the last good one: somebody has set the clock of the phone back. */
const LATE_SAMPLES = 3;

/** Samples have to come in order. A late one is worthless, but the walk must go on when the clock has been changed. */
export class Order {
  private late = 0;

  check(t: number, last: number): 'next' | 'late' | 'clock changed' {
    this.late = t > last ? 0 : this.late + 1;
    if (!this.late) return 'next';
    if (this.late < LATE_SAMPLES) return 'late';
    this.late = 0;
    return 'clock changed';
  }
}

/** "You are hurrying!" Looks at the speed of the last 20 seconds. */
export class HurryWatch {
  private past: Array<{ t: number; x: number; y: number }> = [];
  private fast = false;
  private vehicleUntil = 0;

  push(t: number, x: number, y: number): boolean {
    const { past } = this;
    past.push({ t, x, y });
    while (past.length > 2 && t - past[1]!.t >= M.hurryWindowS * 1000) past.shift();
    const first = past[0]!;
    const seconds = (t - first.t) / 1000;
    if (seconds < MIN_WINDOW_S) return this.fast;
    const speed = kmh(hypot(x - first.x, y - first.y) / seconds);
    if (speed > VEHICLE_KMH) this.vehicleUntil = t + VEHICLE_REST_MS;
    this.vehicleUntil = Math.min(this.vehicleUntil, t + VEHICLE_REST_MS);
    if (speed > M.hurryKmh) this.fast = true;
    else if (speed < M.calmKmh && t >= this.vehicleUntil) this.fast = false;
    return this.fast;
  }

  /** After a gap nothing is known about the speed. */
  forget(): void {
    this.past = [];
  }
}

/** Turns a position into the answer for the app. */
export class StepMaker {
  private outside = false;
  private readonly radiusM: number;

  constructor(map: GlobeMap) {
    this.radiusM = map.radiusM;
  }

  make(pos: Vec2, headingDeg: number, meters: number, ms: number, tooFast: boolean): WalkStep {
    const far = hypot(pos.x, pos.y);
    this.outside = far > this.radiusM + (this.outside ? -EDGE_M : EDGE_M);
    return {
      pos: { x: pos.x, y: pos.y },
      headingDeg: turned(headingDeg),
      meters,
      ms: meters > 0 ? Math.max(1, Math.round(ms)) : 0,
      ring: ringOf(far, this.radiusM),
      outside: this.outside,
      tooFast,
    };
  }
}

/** 0-360 */
export const turned = (deg: number): number => ((deg % 360) + 360) % 360;
/** The short way from one direction to another, -180 to 180. */
export const turnTo = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;
export const headingOf = (dx: number, dy: number): number => turned((Math.atan2(dx, dy) * 180) / Math.PI);
export const vectorOf = (headingDeg: number): Vec2 => ({
  x: Math.sin((headingDeg * Math.PI) / 180),
  y: Math.cos((headingDeg * Math.PI) / 180),
});
