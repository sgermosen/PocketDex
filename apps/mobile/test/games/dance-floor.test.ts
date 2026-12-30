import { describe, expect, it } from 'vitest';
import { danceFloor, MAT } from '../../src/games/dance-floor.ts';
import { MOVES, swiped } from '../../src/games/models/row.ts';
import { LARGE_LETTERS, ROOMS } from './rooms.ts';

interface Area {
  left: number;
  top: number;
  wide: number;
  high: number;
}
const apart = (a: Area, b: Area): boolean =>
  a.left + a.wide <= b.left || b.left + b.wide <= a.left || a.top + a.high <= b.top || b.top + b.high <= a.top;

describe.each(ROOMS)('the dance floor on %s', (_, room) => {
  it.each([
    [3, false],
    [7, false],
    [7, true],
  ])('has room for %i steps, four arrows and the button (left-handed: %s)', (steps, leftHanded) => {
    const { button, thick, buttons, slot, slots, again, other } = danceFloor(steps, room, leftHanded);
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
      { left: again.x - other / 2, top: again.y - other / 2, wide: other, high: other + thick },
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

describe.each(ROOMS)('the felt below the arrows on %s', (_, room) => {
  it.each([false, true])('lies under the thumb and touches nothing (left-handed: %s)', (leftHanded) => {
    const { button, buttons, again, other } = danceFloor(5, room, leftHanded);
    const [up, right, down, left] = buttons;
    expect(right!.x).toBeGreaterThan(up!.x);
    expect(left!.x).toBeLessThan(up!.x);
    expect(down!.y).toBeGreaterThan(up!.y);
    const felt = button / 2 + MAT;
    const air = leftHanded ? again.x - other / 2 - (right!.x + felt) : left!.x - felt - (again.x + other / 2);
    expect(air).toBeGreaterThanOrEqual(8);
    expect(right!.x + felt).toBeLessThanOrEqual(room.width);
    expect(left!.x - felt).toBeGreaterThanOrEqual(0);
  });
});

/** Two lines of Wick, and the same in large letters below his face. Copycat never needs three. */
const WORDS = 88;
const LARGE_WORDS = 196;

describe.each([...ROOMS, ...LARGE_LETTERS])('the arrows that dance on %s', (name, room) => {
  it('go in their own direction, stay on the screen and hide neither what Wick says nor behind the button below it', () => {
    const { stages, dancer } = danceFloor(5, room, false);
    const [up, right, down, left] = stages;
    const { x, y } = room.middle;
    // on the smallest phones it goes as far as the words above it let it go
    const free = Math.floor(y - dancer / 2 - room.head.bottom);
    expect(y - up!.y).toBeGreaterThanOrEqual(Math.max(dancer / 3, Math.min(60, free)));
    expect(down!.y - y).toBeGreaterThan(60);
    expect(right!.x - x).toBeGreaterThan(60);
    expect(x - left!.x).toBeGreaterThan(60);
    // a whole screen without a meeting around it is only in the gallery
    if (name.endsWith('in a meeting')) expect(up!.y - dancer / 2).toBeGreaterThanOrEqual(room.head.bottom);
    // the smallest phones have no room for large words and a whole arrow: more than half of it can be seen
    else if (name.includes('in letters of')) expect(up!.y).toBeGreaterThan(room.top + LARGE_WORDS);
    else expect(up!.y - dancer / 2).toBeGreaterThanOrEqual(room.top + WORDS);
    expect(left!.x - dancer / 2).toBeGreaterThanOrEqual(0);
    expect(right!.x + dancer / 2).toBeLessThanOrEqual(room.width);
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
