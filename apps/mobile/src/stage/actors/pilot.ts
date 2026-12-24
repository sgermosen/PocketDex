/** Walks a figure to where it is wanted: turns first, starts and stops softly, never slides sideways. Pure. */
import type { V3 } from '../math.ts';
import { clamp, ease, turnBetween } from '../math.ts';

export interface Pose2 {
  x: number;
  z: number;
  /** Degrees, 0 = looks to the viewer (+z), 90 = to the right (+x). */
  yaw: number;
}
const CLOSE = 0.03;

export function createPilot(start: Pose2, pace: { speed: number; turn: number }) {
  let now = { ...start };
  let goal = { ...start };
  let speed = 0;
  let walking = false;
  return {
    /** yaw = where it looks when it has arrived. */
    go(to: Pose2): void {
      goal = { ...to };
    },
    /** Looks at something without walking there. */
    face(at: V3): void {
      if (!walking) goal = { ...goal, yaw: (Math.atan2(at[0] - now.x, at[2] - now.z) * 180) / Math.PI };
    },
    jump({ x, z, yaw }: Pose2): void {
      now = { x, z, yaw };
      goal = { x, z, yaw };
      speed = 0;
      walking = false;
    },
    step(dt: number): boolean {
      const [dx, dz] = [goal.x - now.x, goal.z - now.z];
      const left = Math.hypot(dx, dz);
      // a small step is not worth getting up for, but who walks goes all the way
      walking = left > (walking ? CLOSE : CLOSE * 4);
      const wanted = walking ? (Math.atan2(dx, dz) * 180) / Math.PI : goal.yaw;
      const off = turnBetween(now.yaw, wanted);
      now.yaw += clamp(off * ease(0.09, dt), -pace.turn * dt, pace.turn * dt);
      if (!walking) {
        speed = 0;
        return false;
      }
      const straight = clamp(1 - Math.abs(off) / 75, 0, 1);
      const top = Math.min(pace.speed, left * 3 + 0.08) * straight;
      speed += (top - speed) * ease(0.1, dt);
      const step = Math.min(left, speed * dt);
      now.x += (dx / left) * step;
      now.z += (dz / left) * step;
      return true;
    },
    get at(): Readonly<Pose2> {
      return now;
    },
    get goal(): Readonly<Pose2> {
      return goal;
    },
    get walking(): boolean {
      return walking;
    },
    get speed(): number {
      return speed;
    },
  };
}
export type Pilot = ReturnType<typeof createPilot>;
