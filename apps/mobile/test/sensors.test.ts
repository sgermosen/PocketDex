import { describe, expect, it } from 'vitest';
import type { Frame, Rotation } from '../src/services/shared/heading.ts';
import {
  HeadingFilter,
  headingFromField,
  headingOf,
  meanHeading,
  turnBetween,
} from '../src/services/shared/heading.ts';
import { AccelerationSteps, StepMeter } from '../src/services/shared/step-meter.ts';

const RAD = Math.PI / 180;
type V = [number, number, number];
const cross = ([a, b, c]: V, [d, e, f]: V): V => [b * f - c * e, c * d - a * f, a * e - b * d];

/**
 * A phone in the hand of somebody who looks towards `heading`: `lift` 0 = flat on the palm, 90 = upright.
 * Returns the axes of the phone (right, top, screen) in the world: east, north, up.
 */
function held(heading: number, lift: number): { right: V; top: V; screen: V } {
  const forward: V = [Math.sin(heading * RAD), Math.cos(heading * RAD), 0];
  const up: V = [0, 0, 1];
  const mixed = (a: V, s: number, b: V, t: number): V => [
    a[0] * s + b[0] * t,
    a[1] * s + b[1] * t,
    a[2] * s + b[2] * t,
  ];
  const top = mixed(forward, Math.cos(lift * RAD), up, Math.sin(lift * RAD));
  const right = cross(forward, up);
  return { right, top, screen: cross(right, top) };
}
/** Angles as the systems report them, from the axes: R = Rz(alpha) * Rx(beta) * Ry(gamma), columns = axes of the phone. */
function anglesOf({ right, top, screen }: ReturnType<typeof held>, frame: Frame): Rotation {
  // iOS measures in a world whose x axis looks north and whose y axis looks west
  const world = ([e, n, u]: V): V => (frame === 'top-north' ? [e, n, u] : [n, -e, u]);
  const [r, t, s] = [world(right), world(top), world(screen)];
  return {
    beta: Math.asin(Math.min(1, Math.max(-1, t[2]))),
    alpha: Math.atan2(-t[0], t[1]),
    gamma: Math.atan2(-r[2], s[2]),
  };
}

describe('the compass', () => {
  const headings = [0, 37, 90, 135, 180, 222, 270, 359];
  const lifts = [0, 20, 45, 70, 85];

  it.each(['top-north', 'right-north'] as const)(
    'knows where somebody looks, however the phone is held (%s)',
    (frame) => {
      for (const heading of headings) {
        for (const lift of lifts) {
          const found = headingOf(anglesOf(held(heading, lift), frame), frame);
          expect(found, `${heading} at ${lift}`).not.toBeNull();
          expect(Math.abs(turnBetween(found!, heading)), `${heading} at ${lift}`).toBeLessThan(1);
        }
      }
    },
  );

  it('finds the same from gravity and the magnetic field', () => {
    // in Central Europe the field dips 65 degrees into the ground
    const field: V = [0, 48 * Math.cos(65 * RAD), -48 * Math.sin(65 * RAD)];
    const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (const heading of headings) {
      for (const lift of lifts) {
        const { right, top, screen } = held(heading, lift);
        const inPhone = (v: V) => ({ x: dot(v, right), y: dot(v, top), z: dot(v, screen) });
        const found = headingFromField(inPhone([0, 0, 1]), inPhone(field));
        expect(Math.abs(turnBetween(found!, heading)), `${heading} at ${lift}`).toBeLessThan(1);
      }
    }
  });

  it('says nothing when there is no direction', () => {
    expect(headingFromField({ x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 3 })).toBeNull();
    expect(headingFromField({ x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -48 })).toBeNull();
  });

  it('is calm in a trembling hand and quick in a turn', () => {
    const calm = new HeadingFilter();
    calm.push(100, 0);
    let news = 0;
    for (let i = 1; i <= 100; i++) if (calm.push(100 + (i % 2 ? 1.5 : -1.5), i * 50) !== null) news++;
    expect(news).toBeLessThan(5);
    const quick = new HeadingFilter();
    quick.push(350, 0);
    let value = 350;
    for (let i = 1; i <= 10; i++) value = quick.push(80, i * 50) ?? value;
    // a quarter turn in half a second, the short way round, across north
    expect(Math.abs(turnBetween(value, 80))).toBeLessThan(8);
  });

  it('finds the middle on both sides of north', () => {
    expect(meanHeading([350, 10])).toBeCloseTo(0, 6);
    expect(meanHeading([80, 100])).toBeCloseTo(90, 6);
    expect(meanHeading([])).toBeNull();
    expect(meanHeading([0, 180])).toBe(180);
  });
});

describe('the step counter', () => {
  it('turns a running total into new steps', () => {
    const meter = new StepMeter();
    expect([3, 10, 10, 25].map((total) => meter.push(total))).toEqual([3, 7, 0, 15]);
    // the phone was restarted
    expect(meter.push(4)).toBe(4);
    expect(meter.push(Number.NaN)).toBe(0);
  });

  /** Walks for so many steps and returns what was counted. `at` is the time of day. */
  const walk = (counter: AccelerationSteps, steps: number, gapMs: number, at = 10_000): number => {
    let counted = 0;
    for (let t = 0; t < steps * gapMs; t += 20)
      counted += counter.push(0, 0, 1 + 0.35 * Math.sin((2 * Math.PI * t) / gapMs), at + t);
    return counted;
  };

  it('counts the steps of a phone without step sensor', () => {
    for (const gap of [400, 550, 700]) {
      const counted = walk(new AccelerationSteps(), 100, gap);
      expect(counted, `one step in ${gap} ms`).toBeGreaterThan(94);
      expect(counted, `one step in ${gap} ms`).toBeLessThan(104);
    }
  });

  /** A grown-up who strolls with a phone in the hand: 1.8 steps in a second, a fifth of gravity, a small second bump and a sensor that hisses a little. */
  const strolled = (everyMs: number, rest = 1): number => {
    const counter = new AccelerationSteps();
    let counted = 0;
    for (let t = 0; t < 100_000; t += everyMs) {
      const step = (2 * Math.PI * 1.8 * t) / 1000;
      const up = 0.2 * Math.sin(step) + 0.07 * Math.sin(2 * step + 0.6) + 0.02 * Math.sin(t * 7.3);
      counted += counter.push(0, 0, rest + up, 1_000_000 + t);
    }
    return counted / 180;
  };

  it('counts the same for every pace at which a phone hands over what it feels', () => {
    // expo-sensors waits for the first event after 40 ms: 45 for a sensor that measures 200 times in a second, 50 for 100 times, 60 for 50 times
    for (const every of [40, 45, 50, 60]) {
      expect(strolled(every), `an event every ${every} ms`).toBeGreaterThan(0.95);
      expect(strolled(every), `an event every ${every} ms`).toBeLessThan(1.02);
    }
    // Android 12 and newer, without the right to quick sensors. Not exact, but nobody walks for nothing
    expect(strolled(200)).toBeGreaterThan(0.6);
  });

  it('does not need a sensor that says exactly 1 when nobody moves', () => {
    for (const rest of [0.94, 1.06]) expect(strolled(50, rest), `at rest it says ${rest}`).toBeGreaterThan(0.95);
  });

  it('counts nothing on a bus that shakes the phone on a lap', () => {
    const bus = new AccelerationSteps();
    let counted = 0;
    for (let t = 0; t < 600_000; t += 50) {
      const road = [1.3, 2.9, 4.7, 7.1, 9.3, 12.7, 16.1].map(
        (hz, i) => 0.03 * Math.sin((2 * Math.PI * hz * t) / 1000 + i),
      );
      counted += bus.push(0, 0, 1 + road.reduce((sum, one) => sum + one, 0), t);
    }
    expect(counted).toBeLessThan(20);
  });

  it('goes on when the clock of the sensor jumps back', () => {
    const counter = new AccelerationSteps();
    walk(counter, 20, 500, 9_000_000);
    expect(walk(counter, 20, 500, 1_000)).toBeGreaterThan(17);
  });

  it('counts nothing for shaking, for a table and for three steps to the fridge', () => {
    expect(walk(new AccelerationSteps(), 100, 140)).toBeLessThan(60);
    expect(walk(new AccelerationSteps(), 3, 550)).toBe(0);
    const table = new AccelerationSteps();
    let counted = 0;
    for (let t = 0; t < 60_000; t += 20) counted += table.push(0.01, -0.01, 1 + 0.02 * Math.sin(t), t);
    expect(counted).toBe(0);
  });
});
