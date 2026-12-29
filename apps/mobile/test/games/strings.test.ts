import { describe, expect, it } from 'vitest';
import { roomOf } from '../../src/games/room.ts';
import { hang } from '../../src/games/strings.ts';

const PHONES = {
  'the smallest phone': { width: 320, height: 568, above: 20, below: 0 },
  'a small phone with a bar below': { width: 360, height: 640, above: 24, below: 48 },
  'a usual phone': { width: 390, height: 844, above: 47, below: 34 },
  'a large phone': { width: 430, height: 932, above: 59, below: 34 },
  'a tablet': { width: 820, height: 1180, above: 24, below: 20 },
};
interface Area {
  left: number;
  top: number;
  size: number;
}
const apart = (a: Area, b: Area): boolean =>
  a.left + a.size <= b.left + 0.5 ||
  b.left + b.size <= a.left + 0.5 ||
  a.top + a.size <= b.top + 0.5 ||
  b.top + b.size <= a.top + 0.5;

describe.each(Object.entries(PHONES))('strings of lanterns on %s', (_, phone) => {
  const room = roomOf({ origin: { x: 0, y: 0 }, ...phone });
  describe.each([3, 4, 5, 6, 7])('%i lanterns', (count) => {
    it.each([false, true])('have room for a thumb, left-handed: %s', (leftHanded) => {
      const { size, hooks, again } = hang(count, room, leftHanded);
      expect(hooks).toHaveLength(count);
      expect(size).toBeGreaterThanOrEqual(64);
      const areas = [
        ...hooks.map(({ x, y }) => ({ left: x - size / 2, top: y, size })),
        { left: again.x - 28, top: again.y - 28, size: 56 },
      ];
      for (const [i, area] of areas.entries()) {
        expect(area.left).toBeGreaterThanOrEqual(0);
        expect(area.left + area.size).toBeLessThanOrEqual(room.width);
        // the creature stands above them, and the edge of the phone is below
        expect(area.top).toBeGreaterThanOrEqual(room.hands.top);
        expect(area.top + area.size).toBeLessThanOrEqual(room.hands.bottom + 1);
        for (const other of areas.slice(i + 1)) expect(apart(area, other)).toBe(true);
      }
    });
  });

  it('puts the button of two rows under the thumb', () => {
    const right = hang(7, room, false);
    const left = hang(7, room, true);
    if (right.lines.length === 1) return;
    expect(right.again.x).toBeGreaterThan(room.width / 2);
    expect(left.again.x).toBeLessThan(room.width / 2);
  });
});
