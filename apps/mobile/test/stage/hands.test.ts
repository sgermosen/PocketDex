import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { rig } from '../../src/stage/camera/rig.ts';
import * as hands from '../../src/stage/hands.ts';

const MIDDLE = 200;
interface About {
  /** Fingers on the glass at every point. */
  pointers?: number[];
  /** Milliseconds without a move before it leaves the glass. */
  rest?: number;
  canceled?: boolean;
}
/** A finger that goes sideways: the points where it was, counted from the touch, and the speed that the phone makes of them. */
function finger(path: number[], velocityX: number, { pointers = [], rest = 0, canceled = false }: About = {}): void {
  const [first = 0, ...others] = path;
  hands.begin({ absoluteX: MIDDLE });
  // the gesture begins with the second point, and counts from there
  hands.down({ absoluteX: MIDDLE + first });
  let last = first;
  for (const [i, away] of others.entries()) {
    hands.drag({ changeX: away - last, changeY: 0, translationX: away - first, numberOfPointers: pointers[i] ?? 1 });
    last = away;
  }
  vi.advanceTimersByTime(rest);
  hands.letGo({ velocityX, canceled });
  hands.up();
}
/** Degrees that the globe turns in the second after the finger has gone. */
function after(path: number[], velocityX: number, about?: About): number {
  finger(path, velocityX, about);
  const gone = rig.yaw;
  for (let i = 0; i < 60; i++) rig.step(1 / 60);
  return rig.yaw - gone;
}

beforeEach(() => {
  vi.useFakeTimers();
  rig.allow({ yaw: null, pitch: [0, 60], zoom: [1, 1] });
});
afterEach(() => vi.useRealTimers());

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

it('stays where a finger has left it that rested, was taken away, or was not alone', () => {
  const quick = [-30, -60, -90, -120];
  expect(after(quick, -3_750, { rest: 200 }), 'a slow phone tells the end a little late').toBeGreaterThan(50);
  expect(after(quick, -3_750, { rest: 700 })).toBeCloseTo(0);
  expect(after(quick, -3_750, { canceled: true })).toBeCloseTo(0);
  // one of the two leaves a moment before the other
  expect(after(quick, -3_750, { pointers: [2, 2, 1] })).toBeCloseTo(0);
  expect(after(quick, -3_750), 'the next finger is alone again').toBeGreaterThan(50);
});

it('gets no swing from the finger that stays a moment longer than the other one', () => {
  for (const both of [() => hands.pinch({ scaleChange: 1.2 }), () => hands.twist({ rotationChange: 0.1 })]) {
    hands.begin({ absoluteX: MIDDLE });
    both();
    // the drag begins only now
    hands.down({ absoluteX: MIDDLE - 10 });
    hands.drag({ changeX: -12, changeY: 0, translationX: -12, numberOfPointers: 1 });
    hands.letGo({ velocityX: -3_750, canceled: false });
    hands.up();
    const gone = rig.yaw;
    for (let i = 0; i < 60; i++) rig.step(1 / 60);
    expect(rig.yaw).toBeCloseTo(gone);
  }
});

it('stops as soon as a finger touches it, before that finger has moved', () => {
  finger([-30, -60, -90, -120], -3_750);
  rig.step(1 / 60);
  hands.begin({ absoluteX: MIDDLE });
  const held = rig.yaw;
  for (let i = 0; i < 60; i++) rig.step(1 / 60);
  expect(rig.yaw).toBeCloseTo(held);
  hands.up();
});
