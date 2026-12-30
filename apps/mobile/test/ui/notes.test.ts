import type { GameEvent } from '@game/core';
import { beforeEach, expect, it } from 'vitest';
import { eveningIsOver, stillNews } from '../../src/fx/still-news.ts';
import type { NotePlace } from '../../src/ui/shell/toasts.ts';
import {
  clearToasts,
  noteLine,
  noteNow,
  noteShape,
  sendAway,
  takeBack,
  toast,
  useToasts,
} from '../../src/ui/shell/toasts.ts';

beforeEach(clearToasts);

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

const FREE = { asking: false, quiet: false };
/** What lies on the screen now. */
const shown = (now = FREE): string | undefined => {
  const { waiting, seen } = useToasts.getState();
  return noteNow(waiting, seen, now)?.text;
};
const see = (): void => {
  const { waiting, seen } = useToasts.getState();
  useToasts.setState({ seen: noteNow(waiting, seen, FREE)?.id ?? null });
};

it('waits until a question is answered: nobody can read what lies below it', () => {
  toast({ text: 'Drippopotamus moves into your garden' });
  expect(shown({ asking: true, quiet: false })).toBeUndefined();
  expect(shown()).toMatch(/Drippopotamus/);
  see();
  expect(shown({ asking: true, quiet: false }), 'what was there already does not jump away').toMatch(/Drippopotamus/);
});

it('keeps news for later in a meeting and at the campfire, but answers a touch at once', () => {
  toast({ text: 'Keeper level 6!', news: true });
  see();
  toast({ text: 'That was blurry. Once more?' });
  expect(shown({ asking: false, quiet: true })).toMatch(/blurry/);
  expect(shown()).toMatch(/level 6/);
});

it('takes back what is not true any more', () => {
  toast({ text: 'The sun is getting low', key: 'sun' });
  takeBack('sun');
  expect(useToasts.getState().waiting, 'nobody has seen it').toEqual([]);

  toast({ text: 'The sun is getting low', key: 'sun' });
  see();
  takeBack('sun');
  expect(useToasts.getState().waiting, 'who sees it sees it go').toMatchObject([{ over: true }]);
});

it('loses no words that come while the note of the same key is on its way out', () => {
  toast({ text: 'Pieceful is your buddy now', key: 'creature' });
  const { id } = useToasts.getState().waiting[0]!;
  expect(sendAway(id)).toBe(true);
  expect(sendAway(id), 'two touches in one moment are one').toBe(false);
  toast({ text: 'Pieceful is in your team', key: 'creature' });
  expect(useToasts.getState().waiting.map(({ text }) => text)).toEqual([
    'Pieceful is your buddy now',
    'Pieceful is in your team',
  ]);
});

const dusk = { type: 'outing.dusk', msLeft: 600_000 } as GameEvent;
const sunset = { type: 'outing.sunset' } as GameEvent;
const home = { type: 'outing.ended' } as GameEvent;
const level = { type: 'level.up', level: 6 } as GameEvent;
it('sends nobody home who is there already, and says nothing twice when the phone was away', () => {
  expect(stillNews([dusk, level])).toEqual([dusk, level]);
  expect(stillNews([dusk, level, sunset])).toEqual([level, sunset]);
  expect(stillNews([level, dusk, home])).toEqual([level, home]);
  expect(stillNews([home, dusk]), 'the next walk has its own evening').toEqual([home, dusk]);
  expect([[dusk], [sunset], [home]].map(eveningIsOver)).toEqual([false, true, true]);
});
