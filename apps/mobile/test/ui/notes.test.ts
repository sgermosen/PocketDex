import { expect, it } from 'vitest';
import { noteLine, noteShape, roomAbove } from '../../src/ui/shell/toasts.ts';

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

const SMALL = { sheet: true, typing: false, width: 320 };

it('keeps a note over a sheet above the way back: first smaller letters, then beside it', () => {
  const room = roomAbove(SMALL);
  expect(noteShape(room, {}), 'nobody has measured it yet').toBe('free');
  expect(noteShape(room, { free: 65 }), 'one line').toBe('free');
  expect(noteShape(room, { free: 69 }), 'two lines').toBe('small');
  expect(noteShape(room, { free: 69, small: 65 })).toBe('small');
  expect(noteShape(room, { free: 93, small: 81 }), 'three lines, also of small letters').toBe('beside');
  // what is measured there does not bring it back: it would jump for ever
  expect(noteShape(room, { free: 93, small: 81, beside: 65 })).toBe('beside');
});

it('has less room over a sheet that a keyboard has pushed up', () => {
  expect(noteShape(roomAbove({ ...SMALL, typing: true }), { free: 65, small: 65 })).toBe('beside');
});

it('leaves a note as it is where nothing is in its way', () => {
  for (const place of [
    { ...SMALL, sheet: false },
    { ...SMALL, width: 820 },
  ])
    expect(noteShape(roomAbove(place), { free: 117 })).toBe('free');
});
