import { beforeEach, expect, it } from 'vitest';
import { rig } from '../../src/stage/camera/rig.ts';
import * as hands from '../../src/stage/hands.ts';

const MIDDLE = 200;
/** A finger that goes sideways: the points where it was, counted from the touch, and the speed that the phone makes of them. */
function finger(path: number[], velocityX: number): void {
  const [first = 0, ...rest] = path;
  hands.begin({ absoluteX: MIDDLE });
  // the gesture begins with the second point, and counts from there
  hands.down({ absoluteX: MIDDLE + first });
  let last = first;
  for (const away of rest) {
    hands.drag({ changeX: away - last, changeY: 0, translationX: away - first });
    last = away;
  }
  hands.letGo({ velocityX });
  hands.up();
}
/** Degrees that the globe turns in the second after the finger has gone. */
function after(path: number[], velocityX: number): number {
  finger(path, velocityX);
  const gone = rig.yaw;
  for (let i = 0; i < 60; i++) rig.step(1 / 60);
  return rig.yaw - gone;
}

beforeEach(() => rig.allow({ yaw: null, pitch: [0, 60], zoom: [1, 1] }));

it('gives the globe a swing on the way of a quick finger', () => {
  expect(after([-30, -60, -90, -120], -3_750)).toBeGreaterThan(50);
  expect(after([30, 60, 90, 120], 3_750)).toBeLessThan(-50);
  // a short one, that has hardly begun when it is over
  expect(after([-20], -1_200)).toBeGreaterThan(50);
});

it('never spins the globe back against a finger that slows down before it lets go', () => {
  // the speeds are those of the gesture library for exactly these points, one every 8 ms
  expect(after([-70, -126, -168, -196, -210, -210.4, -210.7, -211], 2_512)).toBeCloseTo(0);
  expect(after([70, 126, 168, 196, 210, 210.4, 210.7, 211], -2_512)).toBeCloseTo(0);
  // a twitch to the left that rolls back a little
  expect(after([-20, -18], 1_625)).toBeCloseTo(0);
});

it('goes with a finger that has turned round', () => {
  expect(after([-60, -120, -90, -50], 3_000)).toBeLessThan(-50);
});
