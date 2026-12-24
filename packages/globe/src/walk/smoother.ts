import { hypot } from '../geometry/lines.ts';

/** How freely a walker changes speed, m2/s3. */

const RESTLESS = 0.35;
/** A position this far from where it should be is a mistake. */
const SURPRISE_M = 25;

/** Position and speed of a walker with one shared uncertainty for both axes (Kalman filter). */
export class Smoother {
  x: number;
  y: number;
  private vx = 0;
  private vy = 0;
  private p00: number;
  private p01 = 0;
  private p11 = 1;

  constructor(x: number, y: number, variance: number) {
    this.x = x;
    this.y = y;
    this.p00 = variance;
  }

  /** Could the walker be there after `dt` seconds? Changes nothing. */
  believes(x: number, y: number, variance: number, dt: number): boolean {
    const spread = this.p00 + 2 * dt * this.p01 + dt * dt * this.p11 + (RESTLESS * dt ** 3) / 3;
    return (
      hypot(x - this.x - this.vx * dt, y - this.y - this.vy * dt) <=
      Math.max(SURPRISE_M, 3.5 * Math.sqrt(spread + variance))
    );
  }

  push(x: number, y: number, variance: number, dt: number): void {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.p00 += 2 * dt * this.p01 + dt * dt * this.p11 + (RESTLESS * dt ** 3) / 3;
    this.p01 += dt * this.p11 + (RESTLESS * dt * dt) / 2;
    this.p11 += RESTLESS * dt;

    const total = this.p00 + variance;
    const [k0, k1] = [this.p00 / total, this.p01 / total];
    const [ix, iy] = [x - this.x, y - this.y];
    this.x += k0 * ix;
    this.y += k0 * iy;
    this.vx += k1 * ix;
    this.vy += k1 * iy;
    this.p11 -= k1 * this.p01;
    this.p01 *= 1 - k0;
    this.p00 *= 1 - k0;
  }
}
