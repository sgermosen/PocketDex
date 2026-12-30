/** Links lead out of the app, and one yes of a grown-up counts for one thing. With the real door and the real pile of screens. */
import { dayKey } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ScreenTable } from '../../src/contracts/nav.ts';
import type { Services } from '../../src/contracts/services.ts';
import type { DeviceStore } from '../../src/contracts/state.ts';
import type { Navigator } from '../../src/nav/create.ts';
import { createNav } from '../../src/nav/create.ts';
import { createOnce } from '../../src/nav/once.ts';
import { addressOf, createOutside, mayOpen } from '../../src/nav/outside.ts';
import { alive } from '../../src/nav/stack.ts';
import { createDeviceStore } from '../../src/state/device.ts';
import { createRegions } from '../../src/state/regions.ts';
import { MemorySecure } from '../support/memory.ts';
import { Phone } from '../support/phone.ts';
import { settled } from '../support/time.ts';

const PAGE = 'https://www.openstreetmap.org/copyright';
const LETTER = 'mailto:help@family.test?subject=KFD7X';
const TABLE = {
  globe: { component: () => null, presentation: 'full' },
  credits: { component: () => null, presentation: 'full' },
  parents: { component: () => null, presentation: 'full', grownUp: true },
} as ScreenTable;

let answer: () => boolean | Promise<boolean>;
let questions: number;
let door: () => DeviceStore;
let nav: Navigator;
let askOnce: () => Promise<boolean>;
let openOutside: (url: string) => Promise<void>;
/** What nothing on this phone can open. */
let unknown: RegExp | null;
let opened: string[];
let shown: string[];
let refused: string[];

beforeEach(async () => {
  const phone = new Phone();
  await phone.game.open('en');
  answer = () => true;
  questions = 0;
  const device = createDeviceStore({
    services: {
      local: phone.local,
      secure: new MemorySecure(),
      clock: { now: () => phone.time.now, tz: () => 0 },
      audio: { setVolumes: () => undefined } as unknown as Services['audio'],
      haptics: { enable: () => undefined } as unknown as Services['haptics'],
      device: {
        locales: () => ['en'],
        async confirmGrownUp() {
          questions++;
          return answer();
        },
      } as unknown as Services['device'],
    },
    game: phone.game.store,
    regions: createRegions({
      local: () => phone.local,
      net: () => phone.server.net,
      secure: () => new MemorySecure(),
      today: () => dayKey({ now: phone.time.now, tz: 0 }),
    }),
    isKid: () => true,
    random: (n) => new Uint8Array(n),
    speak: () => undefined,
  });
  door = device.store.getState;
  const ask = (): Promise<boolean> => door().askGrownUp('Only for grown-ups');
  const made = createNav({ table: () => TABLE, allow: ask });
  nav = made.nav;
  nav.reset('globe');
  askOnce = createOnce({
    inside: () => alive(made.store.getState().stack).some((one) => one.grownUp),
    ask,
    close: () => door().closeParentArea(),
  });
  unknown = null;
  opened = [];
  shown = [];
  refused = [];
  openOutside = createOutside({
    ask: askOnce,
    async open(url) {
      if (unknown?.test(url)) return false;
      opened.push(url);
      return true;
    },
    show: async (address) => void shown.push(address),
    refuse: (url) => refused.push(url),
  });
});

describe('one yes for one thing', () => {
  it('asks every time on a page for everybody, and leaves no door open behind it', async () => {
    expect(await askOnce()).toBe(true);
    expect(door().parentUntil).toBe(0);
    expect(await askOnce()).toBe(true);
    expect({ questions, until: door().parentUntil }).toEqual({ questions: 2, until: 0 });
    // the rooms of the grown-ups ask again as well
    expect(await door().askGrownUp('Rules')).toBe(true);
    expect(questions).toBe(3);
  });

  it('asks although the rooms are still open from before', async () => {
    await door().askGrownUp('Rules');
    expect(door().parentUntil).toBeGreaterThan(0);
    answer = () => false;
    expect(await askOnce()).toBe(false);
    expect({ questions, until: door().parentUntil }).toEqual({ questions: 2, until: 0 });
  });

  it('closes the door after a no, and when the phone cannot ask', async () => {
    answer = () => false;
    expect(await askOnce()).toBe(false);
    expect(door().parentUntil).toBe(0);
    answer = () => Promise.reject(new Error('The sensor is broken'));
    await expect(askOnce()).rejects.toThrow(/sensor/);
    expect(door().parentUntil).toBe(0);
    // and the next one is asked again
    answer = () => true;
    expect(await askOnce()).toBe(true);
  });

  it('counts a double tap as one thing', async () => {
    let say: (yes: boolean) => void = () => undefined;
    answer = () => new Promise((done) => (say = done));
    const taps = [askOnce(), askOnce()];
    await settled();
    expect(questions).toBe(1);
    say(true);
    expect(await Promise.all(taps)).toEqual([true, false]);
  });

  it('does not ask whoever is inside, and does not throw them out', async () => {
    nav.push('parents');
    await settled();
    expect({ questions, screen: nav.current }).toEqual({ questions: 1, screen: 'parents' });
    expect(await askOnce()).toBe(true);
    // a page for everybody that was opened from there
    nav.push('credits');
    await settled();
    expect(await askOnce()).toBe(true);
    expect(questions).toBe(1);
    expect(door().parentUntil).toBeGreaterThan(0);
  });
});

describe('a link out of the app', () => {
  it.each([
    '',
    ' ',
    'javascript:alert(1)',
    'http://family.test',
    'file:///etc/hosts',
    'tel:112',
    'sms:112',
    'intent://x',
  ])('does nothing with "%s"', async (url) => {
    await openOutside(url);
    expect({ questions, opened, shown, refused }).toEqual({ questions: 0, opened: [], shown: [], refused: [url] });
  });

  it.each([
    'https:',
    'https://',
    'https:///copyright',
    'mailto:',
    'mailto:?subject=KFD7X',
    ` ${PAGE}`,
    `${PAGE} x`,
    `x${PAGE}`,
  ])('wants a whole address, not "%s"', (url) => expect(mayOpen(url)).toBe(false));

  it('asks for each page, also for the same one twice', async () => {
    await openOutside(PAGE);
    await openOutside(PAGE);
    expect({ questions, opened }).toEqual({ questions: 2, opened: [PAGE, PAGE] });
    answer = () => false;
    await openOutside(LETTER);
    expect({ questions, opened, until: door().parentUntil }).toEqual({ questions: 3, opened: [PAGE, PAGE], until: 0 });
  });

  it('opens at once from a page of the grown-ups', async () => {
    nav.push('parents');
    await settled();
    await openOutside(PAGE);
    await openOutside(LETTER);
    expect({ questions, opened }).toEqual({ questions: 1, opened: [PAGE, LETTER] });
  });

  it('shows the address when nothing on this phone can open it', async () => {
    unknown = /^mailto:/;
    await openOutside(LETTER);
    await openOutside(PAGE);
    expect({ opened, shown }).toEqual({ opened: [PAGE], shown: ['help@family.test'] });
    expect(addressOf(PAGE)).toBe(PAGE);
  });
});
