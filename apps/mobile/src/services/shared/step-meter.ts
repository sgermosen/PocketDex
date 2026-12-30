/** Pedometers count from the moment when listening began. The game wants the new steps only. */
export class StepMeter {
  private last = 0;

  /** `total` steps since listening began. Returns the steps since the previous call. */
  push(total: number): number {
    if (!Number.isFinite(total) || total < 0) return 0;
    // the count starts again after a restart of the phone or the sensor
    const fresh = total >= this.last ? total - this.last : total;
    this.last = total;
    return Math.round(fresh);
  }
}

/**
 * Whatever is shorter is shaking, or the road under a bus. Counted in time and not in events: phones feel a push every 40 to 60 ms, and only every
 * 200 ms where the library of Expo has to listen on Android (services/phone/motion.ts).
 */
const SMOOTH_MS = 80;
/** So long the meter remembers what the sensor feels when nobody moves. It should be 1, but cheap ones are off by some hundredths. */
const REST_MS = 2_000;

/**
 * Counts steps in the acceleration of phones that have no step counter (cheap Android phones and tablets).
 * A step is a clear swing around gravity that comes 0.28-2 s after the previous one. Counting starts after four regular
 * steps, so that shaking the phone or putting it on the table gives nothing.
 */
export class AccelerationSteps {
  private smooth = 1;
  private rest = 1;
  private lastEvent = Number.NEGATIVE_INFINITY;
  private above = false;
  private lastStep = 0;
  private pending = 0;
  private walking = false;

  /** Acceleration in units of gravity. Returns the steps that are now certain. */
  push(x: number, y: number, z: number, t: number): number {
    const size = Math.hypot(x, y, z);
    const gap = Math.max(0, t - this.lastEvent);
    this.lastEvent = t;
    this.smooth += (size - this.smooth) * (1 - Math.exp(-gap / SMOOTH_MS));
    this.rest += (size - this.rest) * (1 - Math.exp(-gap / REST_MS));
    const swing = this.smooth - this.rest;
    if (!this.above && swing > 0.09) {
      this.above = true;
      return this.step(t);
    }
    if (this.above && swing < 0.02) this.above = false;
    return 0;
  }

  private step(t: number): number {
    const gap = t - this.lastStep;
    if (gap >= 0 && gap < 280) return 0;
    this.lastStep = t;
    // a clock that has jumped back is a new beginning, too: waiting for the old time could take for ever
    if (gap < 0 || gap > 2_000) {
      this.walking = false;
      this.pending = 1;
      return 0;
    }
    if (this.walking) return 1;
    this.pending++;
    if (this.pending < 4) return 0;
    this.walking = true;
    return this.pending;
  }
}
