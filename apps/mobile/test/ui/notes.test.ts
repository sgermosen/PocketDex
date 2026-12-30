import type { GameEvent } from '@game/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { eveningIsOver, stillNews, waitsAfter } from '../../src/fx/still-news.ts';
import { readFor } from '../../src/ui/shell/reading.ts';
import type { NotePlace } from '../../src/ui/shell/toasts.ts';
import {
  clearToasts,
  noteLine,
  noteNow,
  noteShape,
  noteSpot,
  sendAway,
  takeBack,
  toast,
  useToasts,
} from '../../src/ui/shell/toasts.ts';

beforeEach(clearToasts);
afterEach(() => void vi.useRealTimers());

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
const BAG: NotePlace = {
  sheet: true,
  hud: true,
  stage: true,
  typing: false,
  leftHanded: false,
  width: 320,
  height: 568,
  letters: 1,
};
const GLOBE: NotePlace = { ...BAG, sheet: false };
const MEETING: NotePlace = { ...GLOBE, hud: false };
const PHONE = { width: 390, height: 844 };
const TABLET = { width: 820, height: 1180 };

it('keeps a note over a sheet above the way back: first smaller letters, then beside it', () => {
  expect(noteSpot(BAG)).toBe('sheet');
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

it('lies over the HUD where the buttons of the screen itself begin right below it', () => {
  expect(noteSpot(GLOBE), 'the toys of a low globe or garden').toBe('hud');
  expect(noteSpot({ ...GLOBE, ...PHONE }), 'a high phone has a free sky below the bar').toBe('below');
  expect(noteSpot({ ...GLOBE, width: 360, height: 720 }), 'the board hangs up there while somebody is near').toBe(
    'hud',
  );
  expect(noteSpot({ ...GLOBE, ...PHONE, letters: 2 }), 'large letters need that sky').toBe('hud');
  expect(noteSpot({ ...GLOBE, ...PHONE, stage: false }), 'the kitchen table, the album, the journey').toBe('hud');
  expect(noteSpot({ ...GLOBE, ...TABLET, stage: false }), 'there the middle of the HUD is empty').toBe('hud');
  expect(noteSpot({ ...GLOBE, ...TABLET })).toBe('below');
});

it('never reaches the button to the campfire below the HUD: the letters give way', () => {
  expect(noteShape(GLOBE, { free: 69 }), 'two lines').toBe('free');
  expect(noteShape(GLOBE, { free: 93 }), 'three lines').toBe('small');
  expect(noteShape(GLOBE, { free: 144, small: 111 }), 'three large lines').toBe('tight');
  expect(noteShape(GLOBE, { free: 192, small: 171, tight: 133 }), 'a long sentence').toBe('least');
});

it('leaves the round buttons of a low screen without a HUD alone, at the edge of either thumb', () => {
  expect(noteSpot(MEETING)).toBe('below');
  expect(noteShape(MEETING, { free: 65 })).toBe('toLeft');
  expect(noteShape({ ...MEETING, leftHanded: true }, { free: 65 })).toBe('toRight');
});

it('leaves the field alone in which somebody types: it covers the name of the page, and not the way back', () => {
  const form = { ...MEETING, stage: false };
  expect([noteSpot(form), noteShape(form, { free: 69 })]).toEqual(['below', 'free']);
  expect([noteSpot({ ...form, typing: true }), noteShape({ ...form, typing: true }, {})]).toEqual(['title', 'toRight']);
});

it('leaves a note as it is where nothing is in its way', () => {
  expect(noteShape({ ...GLOBE, ...PHONE }, { free: 69 })).toBe('free');
  expect(noteShape({ ...BAG, ...TABLET }, { free: 117 })).toBe('free');
  expect(noteShape({ ...GLOBE, ...TABLET }, { free: 117 })).toBe('free');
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

const joined = { type: 'creature.joined', reason: 'starter' } as GameEvent;
it('does not tell on the first walk that the first friend moves in: the welcome has shown its page', () => {
  expect(waitsAfter('welcome', [joined, level])).toEqual([level]);
  expect(waitsAfter('encounter', [joined, level]), 'anywhere else it is news').toEqual([joined, level]);
});

/** Time as a phone has it: usually a look every quarter of a second, and a long pause while it is busy. */
function phoneTime() {
  vi.useFakeTimers();
  let now = 0;
  const spy = vi.spyOn(performance, 'now').mockImplementation(() => now);
  const busy = (ms: number): void => {
    now += ms;
    vi.advanceTimersByTime(250);
  };
  return {
    busy,
    pass: (ms: number): void => {
      for (let i = 0; i < ms / 250; i++) busy(250);
    },
    end: () => spy.mockRestore(),
  };
}

it('lets a note go when there was time to read it, and not when the phone was busy for so long', () => {
  const { pass, busy, end } = phoneTime();
  let gone = 0;
  readFor(4_000, 0, () => gone++);
  pass(3_750);
  expect(gone).toBe(0);
  pass(250);
  expect(gone).toBe(1);
  pass(20_000);
  expect(gone, 'once').toBe(1);

  // the 3D picture of a slow phone is built: nothing moves for five seconds, twice
  let later = 0;
  readFor(4_000, 0, () => later++);
  busy(5_000);
  busy(5_000);
  pass(2_750);
  expect(later).toBe(0);
  pass(250);
  expect(later).toBe(1);
  end();
});

it('goes on reading where it stopped', () => {
  const { pass, end } = phoneTime();
  let gone = 0;
  const stop = readFor(4_000, 0, () => gone++);
  pass(3_000);
  const read = stop();
  expect(read).toBe(3_000);
  pass(60_000);
  expect(gone, 'nobody reads while a question lies over it').toBe(0);
  readFor(4_000, read, () => gone++);
  pass(1_000);
  expect(gone).toBe(1);
  end();
});
