/** Steps and compass: the figure walks through the home map while the family walks anywhere. No position needed. */

import type { AgeBand, Vec2 } from '@game/core';
import { BALANCE } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import { groundOf } from '../map/ground.ts';
import type { GlobeMap, WalkStep } from '../types.ts';
import { kmh, Order, StepMaker, turned, turnTo, vectorOf } from './common.ts';
import { Slider } from './slide.ts';

export interface StepSample {
  /** New steps since the last sample, or the running total with the option `total`. */
  steps: number;
  /** Compass: 0 = north, clockwise. */
  headingDeg: number;
  /** Milliseconds. */
  t: number;
}

export interface StepWalkerOptions {
  ageBand?: AgeBand;
  /** Measured step length in metres, if the family has set one. */
  strideM?: number;
  /** `steps` is a running total, as most pedometers report it. */
  total?: boolean;
}

const M = BALANCE.movement;
/** A phone in a swinging hand turns all the time. */
const COMPASS_S = 1.6;
/** From here the figure begins to turn round. */
const SHORE_M = 45;
/** Degrees per metre: a wide, friendly curve. */
const BEND = 7;
/** Turning ends when the figure looks across this share of the radius. */
const INWARD = 1.45;
/** With so much room ahead (share of the radius) in the real direction the figure slowly turns back to it. */
const SAFE = 1.2;
const RELAX = 0.8;

export class StepWalker {
  private readonly steps: StepMaker;
  private readonly slider: Slider;
  private readonly radiusM: number;
  private readonly strideM: number;
  private readonly total: boolean;
  private readonly order = new Order();
  private last: { t: number; steps: number } | null = null;
  private compass: Vec2 | null = null;
  /** Difference between compass and figure since the figure has turned round at the edge. */
  private bend = 0;
  /** -1 or 1 while it is turning round. */
  private bendSide = 0;
  private recent: Array<{ t: number; m: number }> = [];
  private tooFast = false;

  constructor(map: GlobeMap, start: Vec2, options: StepWalkerOptions = {}) {
    this.steps = new StepMaker(map);
    this.radiusM = map.radiusM;
    const far = hypot(start.x, start.y);
    const inside = far > map.radiusM - 1 ? (map.radiusM - 1) / far : 1;
    this.slider = new Slider(groundOf(map), { x: start.x * inside, y: start.y * inside });
    this.strideM = options.strideM ?? M.strideM[options.ageBand ?? 'kid'];
    this.total = options.total ?? false;
  }

  push(sample: StepSample): WalkStep | null {
    const { steps, headingDeg, t } = sample;
    if (![steps, headingDeg, t].every(Number.isFinite) || steps < 0) return null;
    const order = this.last ? this.order.check(t, this.last.t) : 'next';
    if (order === 'late') return null;
    if (order === 'clock changed') [this.last, this.recent] = [null, []];
    const before = this.last;
    this.last = { t, steps };
    const seconds = before ? (t - before.t) / 1000 : 0;
    this.turnCompass(headingDeg, seconds);
    if (!before) {
      this.slider.headingDeg = turned(headingDeg);
      return this.steps.make(this.slider.pos, headingDeg, 0, 0, this.tooFast);
    }
    // a pedometer that starts again from zero after a restart of the phone
    const fresh = this.total ? (steps >= before.steps ? steps - before.steps : steps) : steps;
    const meters = fresh * this.strideM;
    this.watchSpeed(t, meters);
    if (!fresh) return this.steps.make(this.slider.pos, this.slider.headingDeg, 0, 0, this.tooFast);

    // steps that arrive all at once after a pause of the app count, but the figure does not race across the map
    this.walk(Math.min(meters, M.maxGapS * M.strollSpeedMs));
    const counts = !this.tooFast && kmh(meters / seconds) <= M.hurryKmh;
    return this.steps.make(
      this.slider.pos,
      this.slider.headingDeg,
      counts ? meters : 0,
      counts ? seconds * 1000 : 0,
      this.tooFast,
    );
  }

  private turnCompass(headingDeg: number, seconds: number): void {
    const v = vectorOf(headingDeg);
    const share = this.compass ? 1 - Math.exp(-seconds / COMPASS_S) : 1;
    const c = this.compass ?? v;
    this.compass = { x: c.x + (v.x - c.x) * share, y: c.y + (v.y - c.y) * share };
  }

  private watchSpeed(t: number, meters: number): void {
    this.recent.push({ t, m: meters });
    while (this.recent.length > 1 && t - this.recent[0]!.t > M.hurryWindowS * 1000) this.recent.shift();
    const seconds = (t - this.recent[0]!.t) / 1000;
    if (seconds < M.hurryWindowS / 2) return;
    const speed = kmh(this.recent.slice(1).reduce((sum, r) => sum + r.m, 0) / seconds);
    this.tooFast = speed > (this.tooFast ? M.calmKmh : M.hurryKmh);
  }

  private walk(meters: number): void {
    const real = (Math.atan2(this.compass!.x, this.compass!.y) * 180) / Math.PI;
    for (let left = meters; left > 1e-6; left -= 1) {
      const step = Math.min(1, left);
      this.steer(real, step);
      this.slider.move(real + this.bend, step, true);
    }
  }

  /** Metres until the edge in a direction. */
  private room(headingDeg: number): number {
    const { x, y } = this.slider.pos;
    const v = vectorOf(headingDeg);
    const along = x * v.x + y * v.y;
    return -along + Math.sqrt(Math.max(0, along * along + this.radiusM ** 2 - x * x - y * y));
  }

  /** Turns the figure round in a curve before the edge, and slowly back when the way is free again. */
  private steer(real: number, step: number): void {
    const { x, y } = this.slider.pos;
    const ahead = this.room(real + this.bend);
    if (!this.bendSide && ahead < SHORE_M) {
      const home = (Math.atan2(-x, -y) * 180) / Math.PI;
      this.bendSide = turnTo(real + this.bend, home) < 0 ? -1 : 1;
    }
    if (this.bendSide) {
      if (ahead > this.radiusM * INWARD) this.bendSide = 0;
      else this.bend += this.bendSide * BEND * step * Math.min(2, Math.max(1, SHORE_M / 2 / Math.max(5, ahead)));
    } else if (this.bend && this.room(real) > this.radiusM * SAFE) {
      this.bend -= Math.sign(this.bend) * Math.min(Math.abs(this.bend), RELAX * step);
    }
    this.bend = turnTo(0, this.bend);
  }
}
