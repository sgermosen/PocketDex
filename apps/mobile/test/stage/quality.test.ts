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
  it('sees at once that a phone crawls: such a phone would never get its sample together', () => {
    const meter = createMeter('normal');
    const answers = Array.from({ length: 12 }, () => meter.push(0.7));
    expect(answers.findIndex((answer) => answer !== undefined)).toBe(7);
    expect(answers[7]).toBe('low');
    expect(measure('high', () => 0.25)).toBe('low');
    // it has the least to do already
    expect(measure('low', () => 0.7)).toBeNull();
  });
  it('believes a small set only that it is too slow, never that it is fast enough', () => {
    const inTheAttic = (dt: number, undisturbed = true) => {
      const meter = createMeter('normal');
      for (let i = 0; i < 400; i++) {
        const answer = meter.push(dt, undisturbed, false);
        if (answer !== undefined) return answer;
      }
      return 'nothing';
    };
    expect(inTheAttic(0.4)).toBe('low');
    expect(inTheAttic(FAST)).toBe('nothing');
    expect(inTheAttic(0.05)).toBe('nothing');
    // while the models arrive, every phone is slow
    expect(inTheAttic(0.4, false)).toBe('nothing');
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
