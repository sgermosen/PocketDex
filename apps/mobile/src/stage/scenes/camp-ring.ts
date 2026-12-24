/** Places around the fire. Pure. */
import type { Pose2 } from '../actors/pilot.ts';

/** Nobody sits with the back to us: friends fill the far side first, then the left. The keeper has the log on the right. */
const FIRST = 10;

export function ring(count: number): Pose2[] {
  const front = Math.min(count, 5);
  const places: Pose2[] = [];
  const row = (many: number, radius: number, from: number, to: number): void => {
    for (let i = 0; i < many; i++) {
      const angle = many === 1 ? (from + to) / 2 : from + ((to - from) * i) / (many - 1);
      const a = (angle * Math.PI) / 180;
      const [x, z] = [Math.sin(a) * radius, Math.cos(a) * radius];
      places.push({ x, z, yaw: (Math.atan2(-x, -z) * 180) / Math.PI });
    }
  };
  // angles: 180 = behind the fire, 270 = left of it, 90 = right
  row(front, 1.12, front > 3 ? 278 : 250, front > 3 ? 138 : 160);
  if (count > front) row(Math.min(count, FIRST) - front, 1.72, 262, 146);
  return places;
}
