import { afterEach, describe, expect, it, vi } from 'vitest';
import { follow, quickWay, setOut, speedNow, swing } from '../../src/ui/course.ts';

describe('where a finger is going', () => {
  const course = (...path: number[]) => path.reduce(follow, { way: 1, edge: 0 }).way;

  it('is told by its way over the glass', () => {
    expect(course(20, 90, 200)).toBe(1);
    // it rolls a little when it lets go
    expect(course(20, 90, 200, 196, 190)).toBe(1);
    expect(course(20, 90, 200, 180)).toBe(-1);
    // back in many small steps
    expect(course(100, 95, 90, 85)).toBe(-1);
    // and on again, although it does not come as far as before
    expect(course(20, 100, 60, 80)).toBe(1);
    // to the other side of where it began
    expect(course(10, -10)).toBe(-1);
  });

  it('is known before the gesture has begun, so that a short push has a direction as well', () => {
    expect([-2, 2].reduce(follow, setOut(-20)).way).toBe(-1);
    expect([2, -2].reduce(follow, setOut(9)).way).toBe(1);
    // a finger that goes straight up says nothing about left and right, until it does
    expect([1, -3, -5].reduce(follow, setOut(1)).way).toBe(0);
    expect([1, -3, -7].reduce(follow, setOut(1)).way).toBe(-1);
  });
});

describe('a finger that lets go', () => {
  const [up, down, nowhere] = [setOut(-20), setOut(20), setOut(0)];

  it('that was quick goes its own way, whatever its speed says', () => {
    for (const speed of [2_512, -2_512]) {
      expect(quickWay(up, speed, 900)).toBe(-1);
      expect(quickWay(down, speed, 900)).toBe(1);
      expect(quickWay(nowhere, speed, 900)).toBe(Math.sign(speed));
    }
    for (const speed of [900, -900, 0]) expect(quickWay(down, speed, 900)).toBe(0);
  });

  it('leaves a swing behind on its own way, and none when it was standing still', () => {
    expect(swing(down, 700)).toBe(700);
    expect(swing(up, -700)).toBe(-700);
    expect(Math.abs(swing(down, -2_512))).toBe(0);
    expect(Math.abs(swing(up, 2_512))).toBe(0);
    expect(swing(nowhere, -700)).toBe(-700);
  });

  afterEach(() => vi.useRealTimers());
  it('is not quick any more when it has rested, whatever the browser remembers', () => {
    vi.useFakeTimers();
    const moved = performance.now();
    vi.advanceTimersByTime(200);
    expect(speedNow(-1_800, moved)).toBe(-1_800);
    vi.advanceTimersByTime(100);
    expect(speedNow(-1_800, moved)).toBe(0);
  });
});
