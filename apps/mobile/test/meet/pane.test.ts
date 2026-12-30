import { SEAL_PATHS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { EDGE } from '../../src/meet/edge.ts';
import { offGlass, onGlass, placeOf } from '../../src/meet/pane.ts';

/** What is left between the way out at the top and the lower edge. */
const ROOMS = [
  { width: 320, height: 468 },
  { width: 375, height: 567 },
  { width: 390, height: 744 },
  { width: 820, height: 1080 },
];

describe('the pane', () => {
  it.each(ROOMS)('lies between the words and the buttons, $width x $height', (room) => {
    // a short sentence, a long one in large letters; one row of buttons, two high ones
    for (const words of [56, 132])
      for (const buttons of [60, 96]) {
        const { size, pane, left, top } = placeOf(room, words, buttons);
        expect(top).toBeGreaterThan(words);
        expect(top + pane).toBeLessThan(room.height - buttons);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left * 2 + pane).toBeCloseTo(room.width);
        // room enough for the finger of a child
        expect(size).toBeGreaterThan(150);
      }
  });

  it('lies around the friend in the middle, as soon as there is room', () => {
    const room = { width: 390, height: 744 };
    const { pane, top } = placeOf(room, 56, 60);
    expect(top + pane / 2).toBe(room.height / 2);
  });

  it('does not move when Wick says something else in two lines', () => {
    for (const room of ROOMS) expect(placeOf(room, 56, 60)).toEqual(placeOf(room, 84, 60));
  });

  it('leaves a ribbon on its line when somebody turns the tablet', () => {
    const line = SEAL_PATHS.star;
    const drawn = onGlass(line, 340);
    expect(Math.min(...drawn.map(({ x }) => x))).toBeGreaterThanOrEqual(EDGE);
    const turned = onGlass(offGlass(drawn, 340), 212);
    onGlass(line, 212).forEach((p, i) => {
      expect(turned[i]!.x).toBeCloseTo(p.x);
      expect(turned[i]!.y).toBeCloseTo(p.y);
    });
  });
});
