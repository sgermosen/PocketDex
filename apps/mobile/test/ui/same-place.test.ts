import { expect, it } from 'vitest';
import { createSamePlace } from '../../src/ui/surfaces/same-place.ts';

const CLOSED = { wide: 400, room: 500, length: 1_500 };
const BOOK = { wide: 840, room: 900, length: 800 };
const SQUARE = { wide: 840, room: 600, length: 800 };

it('finds its place again after the phone was open, although everything fitted on it for a while', () => {
  const place = createSamePlace();
  expect(place.look(0, CLOSED)).toBeNull();
  expect(place.look(500, CLOSED)).toBeNull();
  // unfolded: the browser and the phone push the list to its beginning
  expect(place.look(500, BOOK)).toBe(0);
  expect(place.look(0, BOOK)).toBeNull();
  expect(place.look(0, SQUARE)).toBe(100);
  expect(place.look(100, SQUARE)).toBeNull();
  expect(place.look(100, CLOSED)).toBe(500);
});

it('follows the finger, also on the open phone', () => {
  const place = createSamePlace();
  place.look(500, CLOSED);
  expect(place.look(0, SQUARE)).toBe(100);
  place.look(100, SQUARE);
  expect(place.look(200, SQUARE)).toBeNull();
  expect(place.look(200, CLOSED)).toBe(1_000);
});

it('does not pull anybody away when the list becomes longer or the keyboard comes', () => {
  const place = createSamePlace();
  place.look(400, CLOSED);
  expect(place.look(400, { ...CLOSED, length: 2_000 })).toBeNull();
  expect(place.look(400, { ...CLOSED, room: 260 })).toBeNull();
  // half a point more or less is nothing
  expect(place.look(400, { ...CLOSED, room: 260.6 })).toBeNull();
});
