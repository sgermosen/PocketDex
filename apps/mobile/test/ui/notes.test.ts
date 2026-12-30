import { expect, it } from 'vitest';
import type { NotePlace } from '../../src/ui/shell/toasts.ts';
import { noteLine, noteShape } from '../../src/ui/shell/toasts.ts';

const HUD = 80;

it('lets notes in below the HUD on a screen that says nothing about its top', () => {
  expect(noteLine({}, HUD)).toBe(HUD);
});

it('uses a free top, so that a note does not lie on the only card of a small phone', () => {
  expect(noteLine({ campfire: 0 }, HUD)).toBe(0);
});

it('never covers whoever talks, whichever screen it is', () => {
  expect(noteLine({ globe: 80, encounter: 164 }, HUD)).toBe(164);
});

/** The bag is open on the smallest phone. */
const BAG: NotePlace = { sheet: true, stage: true, typing: false, leftHanded: false, width: 320, height: 568 };
const GLOBE: NotePlace = { ...BAG, sheet: false };

it('keeps a note over a sheet above the way back: first smaller letters, then beside it', () => {
  expect(noteShape(BAG, {}), 'nobody has measured it yet').toBe('free');
  expect(noteShape(BAG, { free: 65 }), 'one line').toBe('free');
  expect(noteShape(BAG, { free: 69 }), 'two lines').toBe('small');
  expect(noteShape(BAG, { free: 69, small: 65 })).toBe('small');
  expect(noteShape(BAG, { free: 93, small: 81 }), 'three lines, also of small letters').toBe('toRight');
  // what is measured there does not bring it back: it would jump for ever
  expect(noteShape(BAG, { free: 93, small: 81, toRight: 65 })).toBe('toRight');
  // the way back is at the left for everybody
  expect(noteShape({ ...BAG, leftHanded: true }, { free: 93, small: 81 })).toBe('toRight');
});

it('has less room over a sheet that a keyboard has pushed up', () => {
  expect(noteShape({ ...BAG, typing: true }, { free: 65, small: 65 })).toBe('toRight');
});

it('leaves the round buttons of a low globe alone, at the edge of either thumb', () => {
  expect(noteShape(GLOBE, { free: 65 })).toBe('toLeft');
  expect(noteShape({ ...GLOBE, leftHanded: true }, { free: 65 })).toBe('toRight');
});

it('leaves a note as it is where nothing is in its way', () => {
  for (const place of [
    { ...GLOBE, width: 390, height: 844 },
    { ...GLOBE, stage: false },
    { ...BAG, width: 820, height: 1180 },
    { ...GLOBE, width: 840, height: 640 },
  ])
    expect(noteShape(place, { free: 117 })).toBe('free');
});
