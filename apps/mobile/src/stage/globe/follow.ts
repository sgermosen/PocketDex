/**
 * Somebody who hears of a new place every now and then - satellites speak once a second - and walks there evenly instead of
 * hurrying and waiting. Pure.
 */
import { clamp, ease, turnBetween } from '../math.ts';

export interface Walk {
  x: number;
  z: number;
  /** Degrees, 0 = looks to the south (+z). */
  yaw: number;
  walking: boolean;
  /** Metres per second. */
  speed: number;
}
/** Farther away than this nobody walks: a new map, or a long tunnel. */
export const TOO_FAR_M = 60;
const STARTS = 0.42;
const STOPS = 0.2;
const RESTS_S = 0.35;

/** lazy = seconds behind the wish. */
export function createFollower(start: { x: number; z: number; yaw: number }, lazy = 0.8) {
  const now: Walk = { ...start, walking: false, speed: 0 };
  let [vx, vz, slow] = [0, 0, 0];
  const omega = 2 / lazy;
  const glide = (value: number, goal: number, speed: number, dt: number): [value: number, speed: number] => {
    // a spring that never swings over
    const x = omega * dt;
    const fade = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const off = value - goal;
    const pull = (speed + omega * off) * dt;
    return [goal + (off + pull) * fade, (speed - omega * pull) * fade];
  };
  return {
    now: now as Readonly<Walk>,
    jump(to: { x: number; z: number; yaw?: number }): void {
      [now.x, now.z, vx, vz, now.speed, now.walking] = [to.x, to.z, 0, 0, 0, false];
      if (to.yaw !== undefined) now.yaw = to.yaw;
    },
    /** `looks` = where it looks while it stands. */
    step(goal: { x: number; z: number }, looks: number, dt: number): Readonly<Walk> {
      if (Math.hypot(goal.x - now.x, goal.z - now.z) > TOO_FAR_M) {
        this.jump({ x: goal.x, z: goal.z, yaw: looks });
        return now;
      }
      [now.x, vx] = glide(now.x, goal.x, vx, dt);
      [now.z, vz] = glide(now.z, goal.z, vz, dt);
      now.speed = Math.hypot(vx, vz);
      slow = now.speed < STOPS ? slow + dt : 0;
      now.walking = now.walking ? slow < RESTS_S : now.speed > STARTS;
      const wanted =
        now.walking && now.speed > STOPS ? (Math.atan2(vx, vz) * 180) / Math.PI : now.walking ? now.yaw : looks;
      now.yaw += clamp(turnBetween(now.yaw, wanted) * ease(0.13, dt), -420 * dt, 420 * dt);
      return now;
    },
  };
}
export type Follower = ReturnType<typeof createFollower>;

/** Compass direction (0 = north, clockwise) as the turn of a model that looks to the south. */
export const yawOfHeading = (heading: number): number => 180 - heading;
/** The same direction for the camera, which looks to the north. */
export const cameraOfHeading = (heading: number): number => -heading;
export const headingOfYaw = (yaw: number): number => 180 - yaw;
/** Turn of the camera that brings something into the middle that is this far east and south of the keeper. */
export const cameraTowards = (east: number, south: number): number => (Math.atan2(-east, -south) * 180) / Math.PI;

/**
 * Turns the camera behind the walker, but only when it is worth it: small wobbles of the compass are ignored, and once the
 * camera has begun it finishes the turn. Returns the wished turn of the camera.
 */
export function createLazyTurn(first: number, { slack = 48, patience = 1.3, halfLife = 0.7 } = {}) {
  let yaw = first;
  let off = 0;
  let turning = false;
  return {
    get yaw(): number {
      return yaw;
    },
    set(value: number): void {
      [yaw, off, turning] = [value, 0, false];
    },
    /** `within` = degrees that it lets pass. */
    step(behind: number, dt: number, within = slack): number {
      const gap = turnBetween(yaw, behind);
      off = Math.abs(gap) > within ? off + dt : 0;
      if (off > patience) turning = true;
      if (turning) {
        yaw += gap * ease(halfLife, dt);
        if (Math.abs(gap) < 4) turning = false;
      }
      return yaw;
    },
  };
}
