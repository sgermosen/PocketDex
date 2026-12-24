/** Moves a figure over the map without walking through houses or water: it slides along them. */

import type { Vec2 } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { Ground } from '../map/ground.ts';
import { turned, turnTo, vectorOf } from './common.ts';

/** The figure moves in small steps and looks a little ahead. */
const STEP_M = 1.5;
const LOOK_M = 3.5;
const TURNS = [0, 12, 25, 40, 55, 70, 85, 100, 115, 130, 145, 160];
/** After this way without an obstacle the figure forgets on which side it went round. */
const FORGET_M = 8;
/** Too little progress on this way: it is caught in a courtyard and may slip through one house. */
const CHECK_M = 60;
const PROGRESS_M = 15;
const SLIP_M = 45;
/** A path in nearly the same direction draws the figure towards it. */
const PULL_REACH_M = 13;
const PULL_ANGLE = 38;
const PULL_DEG = 16;

export class Slider {
  readonly pos: Vec2;
  headingDeg = 0;
  private readonly ground: Ground;
  /** -1 or 1 while going round something. */
  private side = 0;
  private freeM = 0;
  private slipM = 0;
  private slipping = false;
  private checkM = 0;
  private progressM = 0;

  constructor(ground: Ground, start: Vec2) {
    this.ground = ground;
    this.pos = { x: start.x, y: start.y };
  }

  /** Walks `meters`, in the wished direction if possible. */
  move(wishDeg: number, meters: number, followPaths: boolean): void {
    for (let left = meters; left > 1e-6; left -= STEP_M) {
      const step = Math.min(left, STEP_M);
      const wish = followPaths ? wishDeg + this.pull(wishDeg) : wishDeg;
      const heading = this.freeDirection(wish, step);
      if (heading !== null) {
        const v = vectorOf(heading);
        this.pos.x += v.x * step;
        this.pos.y += v.y * step;
        this.headingDeg = turned(heading);
      }
      this.watch(step, heading === null ? 0 : step * Math.cos((turnTo(wishDeg, heading) * Math.PI) / 180));
    }
  }

  private open(heading: number, distance: number): boolean {
    const v = vectorOf(heading);
    const [x, y] = [this.pos.x + v.x * distance, this.pos.y + v.y * distance];
    if (hypot(x, y) > this.ground.radiusM) return false;
    if (this.ground.walkable(x, y)) return true;
    // the home in the middle of the globe is a house as well: walking out of it must be possible
    if (this.slipM > 0) return !this.ground.water.inside(x, y);
    return !this.ground.walkable(this.pos.x, this.pos.y);
  }

  /** The direction closest to the wish that is free; goes on round the same side of an obstacle. */
  private freeDirection(wish: number, step: number): number | null {
    // a short step may end in the corner of a house although everything ahead is free
    const next = (deg: number): boolean => this.open(deg, step) && this.open(deg, STEP_M);
    const free = (deg: number): boolean => next(deg) && this.open(deg, LOOK_M);
    if (free(wish)) {
      this.freeM += STEP_M;
      if (this.freeM > FORGET_M) this.side = 0;
      return wish;
    }
    this.freeM = 0;
    for (const turn of TURNS) {
      for (const side of this.side ? [this.side] : [1, -1]) {
        if (!free(wish + side * turn)) continue;
        this.side = side;
        return wish + side * turn;
      }
    }
    this.side = -this.side;
    // no room to look ahead: one careful step
    for (const turn of TURNS) for (const side of [1, -1]) if (next(wish + side * turn)) return wish + side * turn;
    return null;
  }

  private watch(step: number, progress: number): void {
    if (this.slipM > 0) {
      const inHouse = this.ground.inHouse(this.pos.x, this.pos.y, 0);
      this.slipM = this.slipping && !inHouse ? 0 : Math.max(0, this.slipM - step);
      this.slipping = inHouse;
    }
    this.checkM += step;
    this.progressM += progress;
    if (this.checkM < CHECK_M) return;
    if (this.progressM < PROGRESS_M) this.slipM = SLIP_M;
    this.checkM = 0;
    this.progressM = 0;
  }

  /** Degrees to turn towards a path or street that runs nearly the same way. */
  private pull(wish: number): number {
    const { x, y } = this.pos;
    const road = this.ground.nearestRoad(x, y, PULL_REACH_M, (c) => c !== 'major');
    if (!road) return 0;
    const along = (Math.atan2(road.ux, road.uy) * 180) / Math.PI;
    let turn = turnTo(wish, along);
    if (Math.abs(turn) > 90) turn = turnTo(wish, along + 180);
    if (Math.abs(turn) > PULL_ANGLE) return 0;
    const v = vectorOf(wish + turn);
    // left of the road: positive offset means that the road is to the right
    const offset = (road.x - x) * v.y - (road.y - y) * v.x;
    const back = Math.max(-PULL_DEG, Math.min(PULL_DEG, offset * 4));
    return turn * 0.8 + back;
  }
}
