/** On a real phone there are often several fingers on the glass, and only one of them plays. */
import { describe, expect, it } from 'vitest';
import type { Finger } from '../../src/games/fingers.ts';
import { goesOn, takesOver, under } from '../../src/games/fingers.ts';

const pad = { at: { x: 195, y: 700 }, size: 120 };
/** Holds the phone at its left edge. */
const thumb: Finger = { id: 0, x: 12, y: 640 };
const pointing: Finger = { id: 1, x: 190, y: 705 };
const middle: Finger = { id: 2, x: 225, y: 690 };

describe('where things are touched', () => {
  it('every finger counts, also while another one still rests', () => {
    expect(takesOver(null, thumb, [thumb], null)).toBe(true);
    expect(takesOver(thumb, pointing, [thumb, pointing], null)).toBe(true);
    expect(takesOver(pointing, thumb, [thumb, pointing], null)).toBe(true);
  });
  it('no finger goes on by itself, so nothing is touched when one is lifted', () => {
    expect(goesOn([pointing, middle], null)).toBe(null);
  });
});

describe('several things side by side', () => {
  const things = [
    { x: 100, y: 100 },
    { x: 170, y: 100 },
  ];
  it('the nearest one is meant, and nothing when none is near', () => {
    expect(under({ x: 128, y: 110 }, things, 40)).toBe(0);
    expect(under({ x: 141, y: 110 }, things, 40)).toBe(1);
    expect(under({ x: 135, y: 160 }, things, 40)).toBe(-1);
  });
});

describe('where something is held or moved', () => {
  it('a finger that is alone plays, wherever it is: nobody has to aim', () => {
    expect(takesOver(null, thumb, [thumb], pad)).toBe(true);
  });
  it('a finger on the toy is stronger than a thumb that only holds the phone', () => {
    expect(takesOver(thumb, pointing, [thumb, pointing], pad)).toBe(true);
    // lifted it is lifted: the thumb at the edge does not go on holding
    expect(goesOn([thumb], pad)).toBe(null);
  });
  it('a thumb that brushes the edge takes nothing out of the hand', () => {
    expect(takesOver(pointing, thumb, [thumb, pointing], pad)).toBe(false);
  });
  it('a whole hand lifts one finger and still holds', () => {
    expect(takesOver(pointing, middle, [pointing, middle], pad)).toBe(false);
    expect(goesOn([thumb, middle], pad)).toBe(middle);
  });
  it('a finger that the phone has lost keeps nobody out', () => {
    expect(takesOver(pointing, thumb, [thumb], pad)).toBe(true);
    // the same number again is another finger
    expect(takesOver(pointing, { ...thumb, id: pointing.id }, [{ ...thumb, id: pointing.id }], pad)).toBe(true);
  });
});
