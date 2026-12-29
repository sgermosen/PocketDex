import { expect, it } from 'vitest';
import { longAs, MOST } from '../../src/features/outing/long-as.ts';

it('compares a walk with things that a child can count', () => {
  for (let metres = 15; metres <= 2_100; metres += 5)
    for (let turn = 0; turn < 6; turn++) {
      const like = longAs(metres, turn);
      expect(like?.count, `${metres} m`).toBeGreaterThanOrEqual(3);
      expect(like?.count, `${metres} m`).toBeLessThanOrEqual(MOST);
    }
});

it('takes different things for walks of the same length', () => {
  expect(new Set(Array.from({ length: 8 }, (_, turn) => longAs(72, turn)?.of)).size).toBeGreaterThan(1);
});

it('says the number for a very long walk, and nothing for three steps', () => {
  expect(longAs(6_300)).toEqual({ of: 'pitch', count: 60 });
  expect(longAs(9)).toBeNull();
  expect(longAs(0)).toBeNull();
});
