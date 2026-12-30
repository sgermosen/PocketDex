import { describe, expect, it } from 'vitest';
import type { Stream } from '../../src/stage/effects/stream.ts';
import { streamOf } from '../../src/stage/effects/stream.ts';

/** What the engine does in every frame, as far as it decides how many particles come out. */
function engine({ duration, emissionBurst }: Stream, loop: boolean) {
  const load = () => emissionBurst.map((burst) => ({ ...burst, time: burst.time as number }));
  let bursts = load();
  let start = -1;
  return (now: number): number => {
    if (start === -1) start = now;
    let passed = now - start;
    if (passed > duration) {
      if (!loop) return 0;
      start = -1;
      passed = 0;
      bursts = load();
    }
    let out = 0;
    for (const burst of bursts) {
      if (burst.cycles === 0 || passed <= burst.time) continue;
      out += burst.min;
      burst.time += burst.cooldownPeriod;
      burst.cycles--;
    }
    return out;
  };
}
/** When each particle came out, in milliseconds. */
function play(stream: Stream, { loop, frame, seconds }: { loop: boolean; frame: number; seconds: number }): number[] {
  const next = engine(stream, loop);
  const born: number[] = [];
  for (let now = 1_000; now < 1_000 + seconds * 1_000; now += frame)
    for (let i = next(now); i > 0; i--) born.push(now - 1_000);
  return born;
}
const FAST = 1000 / 60;

describe('particles', () => {
  it('come all at once, also when the phone stumbles in the very first moment', () => {
    for (const count of [1, 14, 60])
      for (const frame of [FAST, 50, 400, 1_500]) {
        const born = play(streamOf(count, 0), { loop: false, frame, seconds: 6 });
        expect(born, `${count} at ${frame} ms`).toHaveLength(count);
        expect(new Set(born).size).toBe(1);
      }
  });

  it('come one after the other within their time, and never again', () => {
    for (const [count, seconds] of [
      [9, 0.9],
      [40, 0.5],
      [5, 0.3],
      [24, 1.8],
    ] as const) {
      const born = play(streamOf(count, seconds), { loop: false, frame: FAST, seconds: 6 });
      const portion = Math.ceil(count / Math.floor(seconds * 30));
      expect(born.length).toBeGreaterThanOrEqual(count);
      expect(born.length).toBeLessThan(count + Math.max(1, portion));
      expect(born.at(-1)).toBeLessThanOrEqual(seconds * 1000);
      expect(new Set(born).size).toBeGreaterThan(count / portion / 2);
    }
  });

  it('go on for ever at their own pace: three in 3.6 seconds are three in 3.6 seconds', () => {
    for (const [count, seconds] of [
      [1, 1.8],
      [3, 3.6],
      [2, 2],
      [12, 2],
      [90, 2],
    ] as const) {
      const born = play(streamOf(count, seconds, true), { loop: true, frame: FAST, seconds: 120 });
      expect(born.length / ((120 / seconds) * count), `${count} in ${seconds} s`).toBeGreaterThan(0.95);
      expect(born.length / ((120 / seconds) * count), `${count} in ${seconds} s`).toBeLessThan(1.05);
    }
  });

  it('come out of a slow stream, too, when every frame takes longer than a second', () => {
    for (const frame of [300, 900, 1_300, 2_000]) {
      const born = play(streamOf(3, 3.6, true), { loop: true, frame, seconds: 120 });
      const waits = born.map((now, i) => now - (born[i - 1] ?? 0));
      expect(born.length, `${frame} ms`).toBeGreaterThan(30);
      expect(Math.max(...waits), `${frame} ms`).toBeLessThanOrEqual(Math.max(1_200, frame) + 3 * frame);
    }
  });
});
