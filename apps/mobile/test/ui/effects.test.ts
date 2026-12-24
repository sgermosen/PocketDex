import { describe, expect, it } from 'vitest';
import type { Dust } from '../../src/fx/dust.ts';
import { DUST_LIFE, grainSize, MOST_DUST, NO_DUST, nextDust } from '../../src/fx/dust.ts';
import type { Particle, Stage } from '../../src/fx/recipes.ts';
import { chance, RECIPES } from '../../src/fx/recipes.ts';
import type { RibbonPoint } from '../../src/fx/ribbon.ts';
import { addPoint, band, bandWidth, evenly, partOf, smooth } from '../../src/fx/ribbon.ts';
import { SPRITES } from '../../src/fx/sprite-names.ts';

const STAGE: Stage = { width: 390, height: 844, x: 195, y: 400 };
const blank = (): Particle => ({ x: 0, y: 0, size: 0, turn: 0, alpha: 1, sprite: 0 });

describe('particles', () => {
  it('chance is the same on every phone and stays between 0 and 1', () => {
    const all = Array.from({ length: 2000 }, (_, i) => chance(i, 3));
    expect(all).toEqual(Array.from({ length: 2000 }, (_, i) => chance(i, 3)));
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...all)).toBeLessThan(1);
    expect(all.reduce((a, b) => a + b, 0) / all.length).toBeCloseTo(0.5, 1);
  });

  for (const [name, { count, seconds, move }] of Object.entries(RECIPES)) {
    it(`${name}: numbers that can be drawn, at every moment`, () => {
      let seen = 0;
      for (let t = 0; t <= (seconds || 8); t += 0.05)
        for (let i = 0; i < count; i++) {
          const p = blank();
          move(i, t, STAGE, p);
          expect(Object.values(p).every(Number.isFinite), `${i} at ${t}`).toBe(true);
          expect(p.size).toBeGreaterThanOrEqual(0);
          expect(p.alpha).toBeGreaterThanOrEqual(0);
          expect(p.alpha).toBeLessThanOrEqual(1);
          expect(SPRITES[p.sprite], `picture ${p.sprite}`).toBeDefined();
          if (p.size > 1 && p.alpha > 0.05) seen++;
        }
      expect(seen).toBeGreaterThan(count);
    });
    if (seconds)
      it(`${name}: is over when it says so, without a last blink`, () => {
        for (let i = 0; i < count; i++) {
          const p = blank();
          move(i, seconds, STAGE, p);
          expect(p.size * p.alpha, String(i)).toBeLessThan(0.5);
        }
      });
  }

  it('hearts stay hearts and confetti turns in the air', () => {
    const pictures = (name: 'hearts' | 'confetti'): Set<string> => {
      const found = new Set<string>();
      for (let t = 0.3; t < 2; t += 0.05)
        for (let i = 0; i < RECIPES[name].count; i++) {
          const p = blank();
          RECIPES[name].move(i, t, STAGE, p);
          if (p.size) found.add(SPRITES[p.sprite]!);
        }
      return found;
    };
    expect([...pictures('hearts')]).toEqual(['heart']);
    expect([...pictures('confetti')].sort()).toEqual([
      'button',
      'card-0',
      'card-1',
      'card-2',
      'card-3',
      'round-0',
      'round-1',
      'round-2',
      'round-3',
      'streamer',
    ]);
  });

  it('a burst of light opens and closes once: nothing flashes', () => {
    const { move, seconds } = RECIPES.lightBurst;
    const brightness = Array.from({ length: Math.ceil(seconds * 60) }, (_, frame) => {
      const p = blank();
      move(0, frame / 60, STAGE, p);
      return p.alpha * p.size;
    });
    const steps = brightness.slice(1).map((now, i) => Math.sign(Math.round(now - brightness[i]!)));
    const ways = steps.filter((step, i) => step !== 0 && step !== steps.slice(0, i).findLast((one) => one !== 0));
    expect(ways).toEqual([1, -1]);
  });
});

describe('ribbons', () => {
  const line = (n: number): RibbonPoint[] =>
    Array.from({ length: n }, (_, i) => ({ x: i * 10, y: Math.sin(i / 3) * 40 }));
  const far = (a: RibbonPoint, b: RibbonPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

  it('a finger that rests adds nothing, and a long line forgets its beginning', () => {
    let points = addPoint([], { x: 0, y: 0 });
    expect(addPoint(points, { x: 2, y: 1 })).toBe(points);
    for (let i = 1; i < 500; i++) points = addPoint(points, { x: i * 10, y: 0 });
    expect(points).toHaveLength(160);
    expect(points[0]!.x).toBeGreaterThan(3000);
  });

  it('evenly spaces the points without leaving the line', () => {
    const even = evenly(line(30), 7);
    for (let i = 1; i < even.length; i++) {
      expect(far(even[i - 1]!, even[i]!)).toBeLessThanOrEqual(7.001);
      expect(far(even[i - 1]!, even[i]!)).toBeGreaterThan(5);
    }
    expect(even[0]).toEqual(line(30)[0]);
    expect(evenly([], 7)).toEqual([]);
    expect(evenly([{ x: 1, y: 1 }], 7)).toEqual([{ x: 1, y: 1 }]);
  });

  it('smooth keeps both ends', () => {
    const points = line(12);
    const round = smooth(points);
    expect(round[0]).toEqual(points[0]);
    expect(round.at(-1)).toEqual(points.at(-1));
    expect(round.length).toBeGreaterThan(points.length);
  });

  it('the band is thin at its ends, turns around, and has no gaps', () => {
    const options = { width: 20, turnEvery: 60, phase: 0 };
    const even = evenly(smooth(line(40)), 5);
    const total = (even.length - 1) * 5;
    expect(Math.abs(bandWidth(0, total, options))).toBeLessThan(5);
    for (let at = 0; at <= total; at += 3) expect(Math.abs(bandWidth(at, total, options))).toBeLessThanOrEqual(20);
    const runs = band(even, 5, options);
    expect(new Set(runs.map(({ front }) => front))).toEqual(new Set([true, false]));
    for (let i = 1; i < runs.length; i++) {
      expect(runs[i]!.front).not.toBe(runs[i - 1]!.front);
      expect(runs[i - 1]!.left.at(-1)).toEqual(runs[i]!.left[0]);
      expect(runs[i - 1]!.right.at(-1)).toEqual(runs[i]!.right[0]);
    }
    expect(runs.reduce((n, { left }) => n + left.length, 0)).toBe(even.length + runs.length - 1);
    expect(band([{ x: 0, y: 0 }], 5, options)).toEqual([]);
  });

  it('a ribbon that draws itself grows from nothing to the whole line', () => {
    const points = line(11);
    expect(partOf(points, 0)).toEqual([]);
    expect(partOf(points, 1)).toBe(points);
    expect(partOf(points, 0.25)).toHaveLength(4);
    expect(partOf(points, 0.25).at(-1)!.x).toBeCloseTo(25);
  });
});

describe('dust behind the finger', () => {
  const FRAME = 1 / 60;
  /** Moves the finger along x with this speed (pixels per second). */
  const wipe = (speed: number, seconds: number): Dust => {
    let dust = NO_DUST;
    for (let frame = 0; frame <= seconds * 60; frame++)
      dust = nextDust(dust, { x: frame * speed * FRAME, y: 100 }, FRAME, 15);
    return dust;
  };

  it('is as dense behind a quick finger as behind a slow one', () => {
    for (const speed of [300, 800, 3000]) {
      const { grains, last } = wipe(speed, 0.8);
      const near = grains.filter(({ x }) => x > last!.x - 200);
      expect(near.length, `${speed} pixels per second`).toBeGreaterThan(9);
      expect(near.length, `${speed} pixels per second`).toBeLessThan(18);
    }
  });

  it('a slow finger does not pile it up, a resting one glitters a little', () => {
    expect(wipe(60, 3).grains.length).toBeLessThan(12);
    const resting = wipe(0, 3).grains.length;
    expect(resting).toBeGreaterThan(2);
    expect(resting).toBeLessThan(8);
  });

  it('settles when the finger is lifted, and never grows without end', () => {
    let dust = wipe(5000, 2);
    expect(dust.grains.length).toBeLessThanOrEqual(MOST_DUST);
    for (let t = 0; t < DUST_LIFE; t += FRAME) dust = nextDust(dust, null, FRAME, 15);
    expect(dust.grains).toEqual([]);
    expect(dust.last).toBeNull();
  });

  it('a second touch does not draw a line from the first one', () => {
    const dust = nextDust(nextDust(wipe(400, 0.3), null, FRAME, 15), { x: 300, y: 600 }, FRAME, 15);
    expect(dust.grains.filter(({ y }) => y > 200)).toHaveLength(1);
  });

  it('every grain fades to nothing', () => {
    const one = { x: 0, y: 0, drift: 0, size: 10 };
    expect(grainSize({ ...one, age: DUST_LIFE })).toBeCloseTo(0);
    expect(grainSize({ ...one, age: DUST_LIFE * 0.36 })).toBeCloseTo(10, 1);
  });
});
