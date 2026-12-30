import { describe, expect, it } from 'vitest';
import { GAP, rowIn, WIDEST } from '../../src/ui/game/people-row.ts';

const NORMAL = 1;
const BIG = 1.5;

describe('the faces in a row', () => {
  it.each([
    ['a phone', 358],
    ['a small phone', 328],
    ['a tablet', WIDEST],
  ])('are three of 96 on %s', (_, width) => {
    expect(rowIn(width, NORMAL)).toEqual({ across: 3, size: 96 });
  });

  it('become a little smaller on the narrowest phone before they become fewer', () => {
    expect(rowIn(288, NORMAL)).toEqual({ across: 3, size: 90 });
  });

  it.each([358, 328, 288])('are two and bigger for big letters in %s points', (width) => {
    expect(rowIn(width, BIG)).toEqual({ across: 2, size: 116 });
  });

  it('always find a place', () => {
    for (let width = 200; width <= WIDEST; width += 7)
      for (const letters of [1, 1.15, 1.3, 1.5]) {
        const { across, size } = rowIn(width, letters);
        expect(across * size + (across - 1) * GAP).toBeLessThanOrEqual(width);
      }
  });
});
