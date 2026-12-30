import { describe, expect, it } from 'vitest';
import { lineOfScene, lineOfTown, linesOfPhone, summary } from '../../src/stage/speed.ts';

describe('how fast a phone is', () => {
  it('goes by the slowest tenth, in whatever order the frames came', () => {
    const frames = Array.from({ length: 100 }, (_, i) => ((i * 37) % 100) + 1);
    expect(summary(frames)).toEqual({ slowTenth: 91, middle: 51, long: 0, frames: 100 });
  });
  it('counts every moment that a child sees as a jump', () => {
    expect(summary([16, 16, 100, 101, 2_000])?.long).toBe(2);
  });
  it('says nothing about a phone that has drawn nothing', () => {
    expect(summary([])).toBeNull();
    const line = lineOfScene({ name: 'Garden', opens: 3_540, whole: null, stuck: 81.4, speed: null });
    expect(line).toBe('Garden: slowest tenth –, middle – | – of 0 above 100 ms | opens 3.5 s, whole –, stuck 81 ms');
  });
  it('writes lines that fit into the sheet', () => {
    const speed = summary([16, 17, 18, 160])!;
    expect(lineOfScene({ name: 'Globe', opens: 1_000, whole: 4_260, stuck: 12, speed })).toBe(
      'Globe: slowest tenth 160 ms, middle 18 ms | 1 of 4 above 100 ms | opens 1.0 s, whole 4.3 s, stuck 12 ms',
    );
    expect(lineOfTown({ radiusM: 2000, work: 2_345, longest: 9.7 })).toBe(
      'Map of 2000 m: 2.3 s of work, longest piece 10 ms',
    );
  });
  it('leaves out what this engine does not know', () => {
    expect(linesOfPhone({})).toEqual(['JavaScript starts in –', 'Memory of JavaScript: –']);
    expect(
      linesOfPhone({ rnStartupTiming: { startTime: 100, endTime: 1_900 }, memory: { usedJSHeapSize: 52_428_800 } }),
    ).toEqual(['JavaScript starts in 1.8 s', 'Memory of JavaScript: 50 MB']);
  });
});
