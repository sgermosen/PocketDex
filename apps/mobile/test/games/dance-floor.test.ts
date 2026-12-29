import { describe, expect, it } from 'vitest';
import { danceFloor, MAT } from '../../src/games/dance-floor.ts';
import { MOVES, swiped } from '../../src/games/models/row.ts';
import { roomOf } from '../../src/games/room.ts';

const PHONES = {
  'the smallest phone': { width: 320, height: 568, above: 20, below: 0 },
  'a small phone with a bar below': { width: 360, height: 640, above: 24, below: 48 },
  'a usual phone': { width: 390, height: 844, above: 47, below: 34 },
  'a tablet': { width: 820, height: 1180, above: 24, below: 20 },
};
interface Area {
  left: number;
  top: number;
  wide: number;
  high: number;
}
const apart = (a: Area, b: Area): boolean =>
  a.left + a.wide <= b.left || b.left + b.wide <= a.left || a.top + a.high <= b.top || b.top + b.high <= a.top;

describe.each(Object.entries(PHONES))('the dance floor on %s', (_, phone) => {
  const room = roomOf({ origin: { x: 0, y: 0 }, ...phone });
  it.each([
    [3, false],
    [7, false],
    [7, true],
  ])('has room for %i steps, four arrows and the button (left-handed: %s)', (steps, leftHanded) => {
    const { button, thick, buttons, slot, slots, again } = danceFloor(steps, room, leftHanded);
    expect(button).toBeGreaterThanOrEqual(56);
    expect(slot).toBeGreaterThanOrEqual(30);
    expect(slots).toHaveLength(steps);
    const [up] = buttons;
    const mat = up!.y - button / 2 - MAT;
    for (const { y } of slots) expect(y + slot / 2).toBeLessThan(mat);
    const areas: Area[] = [
      ...buttons.map(({ x, y }) => ({
        left: x - button / 2,
        top: y - button / 2,
        wide: button,
        high: button + thick,
      })),
      { left: again.x - 28, top: again.y - 28, wide: 56, high: 61 },
      ...slots.map(({ x, y }) => ({ left: x - slot / 2, top: y - slot / 2, wide: slot, high: slot })),
    ];
    for (const [i, area] of areas.entries()) {
      expect(area.left).toBeGreaterThanOrEqual(0);
      expect(area.left + area.wide).toBeLessThanOrEqual(room.width);
      // only a finger's breadth into the place of the creature
      expect(area.top).toBeGreaterThanOrEqual(room.hands.top - 24);
      expect(area.top + area.high).toBeLessThanOrEqual(room.hands.bottom + 1);
      for (const other of areas.slice(i + 1)) expect(apart(area, other)).toBe(true);
    }
  });
});

describe('a swipe', () => {
  it.each([
    [0, -50, 'up'],
    [50, 10, 'right'],
    [-12, 44, 'down'],
    [-41, 0, 'left'],
  ])('of %i, %i points goes %s', (dx, dy, name) => {
    expect(MOVES[swiped(dx, dy)!]).toBe(name);
  });
  it('has to be long enough', () => {
    expect(swiped(30, 30)).toBeNull();
  });
});
