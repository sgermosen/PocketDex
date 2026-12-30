import { expect, it } from 'vitest';
import { createSamePlace } from '../../src/ui/surfaces/same-place.ts';

const CLOSED = { wide: 400, inner: 400, room: 500, length: 1_500 };
const BOOK = { wide: 840, inner: 840, room: 900, length: 800 };
const SQUARE = { wide: 840, inner: 840, room: 600, length: 800 };

/** The phone was unfolded long ago. */
const LATER = 1_000;

it('finds its place again after the phone was open, although everything fitted on it for a while', () => {
  const place = createSamePlace();
  expect(place.look(0, CLOSED, 0)).toBeNull();
  expect(place.look(500, CLOSED, 0)).toBeNull();
  // unfolded: the browser and the phone push the list to its beginning
  expect(place.look(500, BOOK, 0)).toBe(0);
  expect(place.look(0, BOOK, 0)).toBeNull();
  expect(place.look(0, SQUARE, 0)).toBe(100);
  expect(place.look(100, SQUARE, 0)).toBeNull();
  expect(place.look(100, CLOSED, 0)).toBe(500);
});

it('is not mistaken when the browser moves the list a moment after its size', () => {
  const place = createSamePlace();
  place.look(500, CLOSED, 0);
  expect(place.look(500, SQUARE, 100)).toBe(100);
  expect(place.look(200, SQUARE, 116)).toBe(100);
  expect(place.look(100, CLOSED, LATER)).toBe(500);
});

it('follows the finger, also on the open phone', () => {
  const place = createSamePlace();
  place.look(500, CLOSED, 0);
  expect(place.look(0, SQUARE, 0)).toBe(100);
  place.look(100, SQUARE, 0);
  expect(place.look(200, SQUARE, LATER)).toBeNull();
  expect(place.look(200, CLOSED, LATER)).toBe(1_000);
});

it('does not pull anybody away when the list becomes longer or the keyboard comes', () => {
  const place = createSamePlace();
  place.look(400, CLOSED, 0);
  expect(place.look(400, { ...CLOSED, length: 2_000 }, 0)).toBeNull();
  expect(place.look(400, { ...CLOSED, room: 260 }, 0)).toBeNull();
  // half a point more or less is nothing
  expect(place.look(400, { ...CLOSED, room: 260.6 }, 0)).toBeNull();
});

it('leaves the list alone when a card opens in it long after the fold, also when somebody shows the way there', () => {
  const place = createSamePlace();
  place.look(500, CLOSED, 0);
  expect(place.look(0, SQUARE, LATER)).toBe(100);
  place.look(100, SQUARE, LATER);
  const longer = { ...SQUARE, length: 1_000 };
  expect(place.look(100, longer, 11_000)).toBeNull();
  // step by step, as useGuide() goes
  for (const at of [120, 160, 220]) expect(place.look(at, longer, 11_050)).toBeNull();
  expect(place.look(220, CLOSED, 12_000)).toBe(550);
});

it('finds its place again however long the phone lay open, and bent, in between', () => {
  const place = createSamePlace();
  place.look(500, CLOSED, 0);
  expect(place.look(500, BOOK, LATER)).toBe(0);
  place.look(0, BOOK, 5_000);
  expect(place.look(0, SQUARE, 9_000)).toBe(100);
  place.look(100, SQUARE, 9_016);
  expect(place.look(100, CLOSED, 20_000)).toBe(500);
});

it('is over when somebody types after the fold: the keyboard makes the window lower, and the field decides', () => {
  const place = createSamePlace();
  place.look(500, CLOSED, 0);
  expect(place.look(500, SQUARE, 0)).toBe(100);
  place.look(100, SQUARE, 16);
  place.forget();
  const withKeyboard = { ...SQUARE, room: 300 };
  expect(place.look(100, withKeyboard, 400)).toBeNull();
  // the page goes to the field, soon after the fold
  expect(place.look(250, withKeyboard, 420)).toBeNull();
  // folded again: the same share of the way as where the field was
  expect(place.look(250, CLOSED, LATER)).toBe(500);
});
