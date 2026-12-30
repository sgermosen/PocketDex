import { describe, expect, it } from 'vitest';
import type { QualityLevel } from '../../src/stage/quality.ts';
import { createMeter } from '../../src/stage/quality.ts';

/** Seconds for one frame, again and again until the meter says something or gives up. */
function measure(level: QualityLevel, frames: (i: number) => number, count = 400) {
  const meter = createMeter(level);
  for (let i = 0; i < count; i++) {
    const answer = meter.push(frames(i));
    if (answer !== undefined) return answer;
  }
  return 'nothing';
}
const FAST = 1 / 60;

describe('the meter of the speed', () => {
  it('gives a slow phone less to do, and a very slow one much less', () => {
    expect(measure('normal', () => 0.03)).toBe('low');
    expect(measure('high', () => 0.03)).toBe('normal');
    expect(measure('high', () => 0.05)).toBe('low');
  });
  it('gives a fast phone more, also one with a faster screen', () => {
    expect(measure('normal', () => FAST)).toBe('high');
    expect(measure('low', () => 1 / 120)).toBe('normal');
  });
  it('says that the level fits', () => {
    expect(measure('normal', () => 0.02)).toBeNull();
    expect(measure('high', () => FAST)).toBeNull();
    expect(measure('low', () => 0.08)).toBeNull();
  });
  it('goes by the slowest tenth, because a child sees the stutter and not the average', () => {
    expect(measure('normal', (i) => (i % 8 === 0 ? 0.04 : FAST))).toBe('low');
    expect(measure('normal', (i) => (i % 30 === 0 ? 0.04 : FAST))).toBe('high');
  });
  it('does not count the first moments and no pause of the whole app', () => {
    expect(measure('normal', (i) => (i < 40 ? 0.1 : FAST))).toBe('high');
    expect(measure('normal', (i) => (i % 5 === 0 ? 0.8 : FAST))).toBe('high');
  });
  it('waits while something is being loaded, and a moment longer', () => {
    const meter = createMeter('normal');
    const push = (dt: number, times: number, undisturbed = true) =>
      Array.from({ length: times }, () => meter.push(dt, undisturbed)).find((answer) => answer !== undefined);
    expect(push(FAST, 100)).toBeUndefined();
    // a tree arrives in the middle of it: slow while it comes, and for the first frames with it
    expect(push(0.09, 60, false)).toBeUndefined();
    expect(push(0.09, 40)).toBeUndefined();
    expect(push(FAST, 100)).toBe('high');
  });
});
