import { expect, it } from 'vitest';
import { noteLine } from '../../src/ui/shell/toasts.ts';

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
