import { describe, expect, it } from 'vitest';
import { createRig } from '../../src/stage/camera/rig.ts';
import type { Shot } from '../../src/stage/camera/shots.ts';
import { movesOf } from '../../src/stage/moves.ts';
import { createSpring } from '../../src/stage/spring.ts';

const MEADOW: Shot = { target: [0, 0.5, 0], yaw: 0, pitch: 30, distance: 10, fov: 42 };
const FRIEND: Shot = { target: [1, 0.5, 0.4], yaw: 24, pitch: 15, distance: 3, fov: 42 };
const FRAME = 1 / 60;
const PUSHES = ['hop', 'wind', 'bounce'] as const;

/** A flight from the whole meadow to one friend. */
function fly(halfLife: number): { fastest: number; seconds: number } {
  const rig = createRig();
  rig.jump(MEADOW);
  rig.aim(FRIEND, halfLife);
  let [fastest, seconds] = [0, 0];
  while (!rig.arrived() && seconds < 10) {
    const before = rig.shot;
    const now = rig.step(FRAME);
    fastest = Math.max(fastest, Math.abs(now.yaw - before.yaw) / FRAME);
    seconds += FRAME;
  }
  return { fastest, seconds };
}
/** How far something swings after a push. */
function swing(push: number): number {
  const spring = createSpring(190, 13);
  spring.push(push);
  return Math.max(...Array.from({ length: 60 }, () => Math.abs(spring.step(FRAME))));
}

describe('calm mode', () => {
  it('lets the camera glide, half as fast at most, and it arrives all the same', () => {
    for (const way of ['comeIn', 'follow'] as const) {
      const [lively, calm] = [fly(movesOf(false)[way]), fly(movesOf(true)[way])];
      expect(calm.fastest, way).toBeLessThan(lively.fastest / 2);
      expect(calm.seconds, way).toBeLessThan(5);
    }
  });

  it('answers every touch, but not half as wildly', () => {
    for (const push of PUSHES) {
      const [lively, calm] = [swing(movesOf(false)[push]), swing(movesOf(true)[push])];
      expect(calm, push).toBeLessThan(lively / 2);
      expect(calm, push).toBeGreaterThan(lively / 4);
    }
  });
});
