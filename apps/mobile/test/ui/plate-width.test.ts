import { describe, expect, it } from 'vitest';
import { EDGE, plateWidth } from '../../src/ui/surfaces/plate-width.ts';

const GAP = 8;
const RANGE = { least: 98, most: 120 };
/** Every width of a card between the smallest phone and a tablet. */
const ROOMS = Array.from({ length: 300 }, (_, i) => 266 + i);

describe('the plates of a shelf', () => {
  it('lie side by side when there is room for all of them', () => {
    for (const room of ROOMS)
      for (const count of [1, 2, 3]) {
        const plate = plateWidth(room, count, GAP, RANGE);
        const whole = 2 * EDGE + count * plate + (count - 1) * GAP;
        if (2 * EDGE + count * RANGE.least + (count - 1) * GAP <= room) expect(whole).toBeLessThanOrEqual(room);
        expect(plate).toBeGreaterThanOrEqual(RANGE.least);
        expect(plate).toBeLessThanOrEqual(RANGE.most);
      }
    // the three baskets on the most common phone, and without names on the smallest one
    expect(plateWidth(336, 3, GAP, RANGE)).toBe(102);
    expect(plateWidth(266, 3, GAP, { least: 76, most: 96 })).toBe(78);
  });

  it('always show a good part of the next one when there are more', () => {
    for (const room of ROOMS) {
      const plate = plateWidth(room, 24, GAP, RANGE);
      const seen = ((room - EDGE) % (plate + GAP)) / plate;
      expect(seen, `${room} points`).toBeGreaterThan(0.35);
      expect(seen, `${room} points`).toBeLessThan(0.93);
    }
  });
});
