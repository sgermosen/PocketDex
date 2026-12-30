import { describe, expect, it } from 'vitest';
import type { Hand } from '../../src/meet/hands.ts';
import { lineFor, NOBODY, wayOf } from '../../src/meet/hands.ts';

const MEASURES = { light: 60, begins: 10, piece: 30 };
const ABOVE = { x: 150, y: 20 };
const BELOW = { x: 150, y: 280 };
const EDGE = { x: 5, y: 290 };

const hand = (one: Partial<Hand> = {}): Hand => ({
  finger: NOBODY,
  open: true,
  waits: false,
  at: ABOVE,
  sure: false,
  kept: 0,
  way: 0,
  sinceTick: 0,
  ...one,
});
const from = ({ x, y }: { x: number; y: number }, further = 0) => [
  { x, y },
  { x, y: y - further },
];
const find = (hands: Hand[], path: { x: number; y: number }[]) => lineFor(hands, path, MEASURES);

it('measures what was drawn', () => {
  expect(wayOf([])).toBe(0);
  expect(wayOf([ABOVE])).toBe(0);
  expect(
    wayOf([
      { x: 0, y: 0 },
      { x: 30, y: 40 },
      { x: 30, y: 50 },
    ]),
  ).toBe(60);
});

describe('one line', () => {
  it('belongs at once to the finger that comes down on its light', () => {
    expect(find([hand()], [{ x: 180, y: 50 }])).toEqual({ line: 0, sure: true });
    expect(find([hand({ waits: true })], [ABOVE])).toEqual({ line: 0, sure: true });
  });

  it('is there for somebody who begins somewhere else, but not for a mere tap', () => {
    expect(find([hand()], [EDGE])).toBeNull();
    expect(find([hand()], from(EDGE, 6))).toBeNull();
    expect(find([hand()], from(EDGE, 12))).toEqual({ line: 0, sure: false });
  });

  it('lets half a ribbon go only when somebody really draws a new one', () => {
    expect(find([hand({ waits: true })], from(EDGE, 12))).toBeNull();
    expect(find([hand({ waits: true })], from(EDGE, 35))).toEqual({ line: 0, sure: false });
  });

  it('comes back from a thumb that only rests on the glass', () => {
    const thumb = hand({ finger: 1, way: 12 });
    expect(find([thumb], [ABOVE])).toEqual({ line: 0, sure: true });
    expect(find([thumb], from({ x: 250, y: 150 }, 12))).toEqual({ line: 0, sure: false });
  });

  it('stays with whoever began at the light, or has drawn a piece of it', () => {
    for (const drawing of [hand({ finger: 1, sure: true }), hand({ finger: 1, way: 40 })]) {
      expect(find([drawing], [ABOVE])).toBeNull();
      expect(find([drawing], from(EDGE, 200))).toBeNull();
    }
  });

  it('waits until it is clear what has become of the last ribbon', () => {
    expect(find([hand({ open: false })], [ABOVE])).toBeNull();
    expect(find([], [ABOVE])).toBeNull();
    expect(find([hand()], [])).toBeNull();
  });
});

describe('two lines', () => {
  const two = (first: Partial<Hand> = {}, second: Partial<Hand> = {}) => [hand(first), hand({ at: BELOW, ...second })];

  it('give each finger the light on which it lies', () => {
    expect(find(two(), [BELOW])).toEqual({ line: 1, sure: true });
    expect(find(two({ finger: 1, sure: true }), [BELOW])).toEqual({ line: 1, sure: true });
  });

  it('give somebody who begins elsewhere the one that is free, and not that of the other', () => {
    const beside = { x: 150, y: 120 };
    expect(find(two(), from(beside, 12))).toEqual({ line: 0, sure: false });
    expect(find(two({ finger: 1, way: 12 }), from(beside, 12))).toEqual({ line: 1, sure: false });
  });

  it('take a light back from a thumb, although the other one is free', () => {
    expect(find(two({}, { finger: 1, way: 12 }), [BELOW])).toEqual({ line: 1, sure: true });
  });
});
