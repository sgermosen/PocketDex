/** When Wick may say that a newer app is in the store, and which one it is. How the server and the game get there: test/game-sync-too-old.test.ts. */
import type { LiveConfig } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import brand from '../../../../brand.json';
import type { ScreenDef, ScreenTable } from '../../src/contracts/nav.ts';
import { createNav } from '../../src/nav/create.ts';
import type { Moment } from '../../src/nav/newer.ts';
import { createNotice, isQuiet, QUIET_MS } from '../../src/nav/newer.ts';
import { mayOpen } from '../../src/nav/outside.ts';
import { front } from '../../src/nav/stack.ts';
import { isTooOld, newerThan } from '../../src/state/game/age.ts';
import { ManualTime } from '../support/time.ts';

const page = (rest: Partial<ScreenDef> = {}): ScreenDef => ({ component: () => null, presentation: 'full', ...rest });
const TABLE = {
  globe: page({ tab: 'globe' }),
  garden: page({ tab: 'garden' }),
  ways: page({ presentation: 'sheet' }),
  handshake: page(),
  welcome: page(),
} as ScreenTable;

describe('a quiet moment', () => {
  let nav: ReturnType<typeof createNav>;
  const NOTHING: Omit<Moment, 'nav'> = {
    player: { outing: null, encounter: null },
    asking: false,
    onTable: false,
    inPocket: false,
  };
  const now = (rest: Partial<Moment> = {}): boolean => isQuiet({ ...NOTHING, nav: nav.store.getState(), ...rest });
  /** The animation of the screen in front is over. */
  const arrive = (): void => nav.moves.settle(front(nav.store.getState().stack)!.key);

  beforeEach(() => {
    nav = createNav({ table: () => TABLE, allow: async () => true });
    nav.nav.reset('globe');
    arrive();
  });

  it('is at home, when nothing else goes on', () => {
    expect(now()).toBe(true);
  });

  it('is not on another page, not during the welcome, and not on the way back', () => {
    nav.nav.push('handshake');
    expect(now()).toBe(false);
    arrive();
    expect(now()).toBe(false);
    nav.nav.reset('garden');
    arrive();
    expect(now()).toBe(false);
    nav.nav.reset('welcome');
    arrive();
    expect(now()).toBe(false);
    nav.nav.reset('globe');
    expect(now()).toBe(false);
    arrive();
    expect(now()).toBe(true);
  });

  it('is not while a sheet or a tray lies on the globe', () => {
    nav.nav.push('ways');
    expect(now()).toBe(false);
    nav.nav.back();
    expect(now()).toBe(true);
    nav.nav.tray(() => null);
    expect(now()).toBe(false);
  });

  it('is never during a walk or a meeting: nobody in the park can install anything', () => {
    const player = { outing: null, encounter: null } as Moment['player'];
    expect(now({ player: { ...player, outing: {} as Moment['player']['outing'] } })).toBe(false);
    expect(now({ player: { ...player, encounter: {} as Moment['player']['encounter'] } })).toBe(false);
  });

  it.each(['asking', 'onTable', 'inPocket'] as const)('is not when: %s', (what) => {
    expect(now({ [what]: true })).toBe(false);
  });
});

describe('the notice of Wick', () => {
  let time: ManualTime;
  let quiet: boolean;
  let read: () => Promise<unknown>;
  let said: number;
  let notice: ReturnType<typeof createNotice>;

  beforeEach(() => {
    time = new ManualTime();
    quiet = true;
    read = async () => null;
    said = 0;
    notice = createNotice({ timers: time, isQuiet: () => quiet, read: () => read(), say: () => said++ });
  });

  it('comes after five quiet seconds, and once in a start', async () => {
    notice.follow('1.3.0');
    await time.pass(QUIET_MS - 1);
    expect(said).toBe(0);
    await time.pass(1);
    expect(said).toBe(1);
    notice.follow(null);
    notice.follow('1.3.0');
    await time.pass(60 * QUIET_MS);
    notice.follow('1.4.0');
    await time.pass(60 * QUIET_MS);
    expect(said).toBe(1);
  });

  it('waits for the next quiet moment when somebody goes on', async () => {
    notice.follow('1.3.0');
    await time.pass(QUIET_MS - 1);
    notice.follow(null);
    await time.pass(60 * QUIET_MS);
    expect(said).toBe(0);
    notice.follow('1.3.0');
    await time.pass(QUIET_MS - 1);
    expect(said).toBe(0);
    await time.pass(1);
    expect(said).toBe(1);
  });

  it('does not come when the door was opened while the phone was looking something up', async () => {
    read = async () => {
      quiet = false;
      return null;
    };
    notice.follow('1.3.0');
    await time.pass(QUIET_MS);
    expect(said).toBe(0);
    // nothing was said, so it may still come in this start
    quiet = true;
    read = async () => null;
    notice.follow('1.3.0');
    await time.pass(QUIET_MS);
    expect(said).toBe(1);
  });

  it('does not come any more when a grown-up has read about this version: some phones never get a newer one', async () => {
    read = async () => '1.3.0';
    notice.follow('1.3.0');
    await time.pass(QUIET_MS);
    expect(said).toBe(0);
    notice.follow('1.4.0');
    await time.pass(QUIET_MS);
    expect(said).toBe(1);
  });

  it('comes although the phone does not know any more what was read', async () => {
    read = () => Promise.reject(new Error('The storage is broken'));
    notice.follow('1.3.0');
    await time.pass(QUIET_MS);
    expect(said).toBe(1);
  });
});

describe('which version', () => {
  const live = (apps: LiveConfig['apps']) => ({ apps });
  const ios = (version: string) => ({ platform: 'ios', version }) as const;

  it('is in the store, is newer than this one, and belongs to this kind of phone', () => {
    const apps = live({ ios: { newest: '1.10.0', oldest: '1.2.0' }, android: { newest: '1.9.0', oldest: '1.9.0' } });
    expect(newerThan(ios('1.9.0'), apps)).toBe('1.10.0');
    expect(newerThan(ios('1.10.0'), apps)).toBeNull();
    // the test version of the one that comes next
    expect(newerThan(ios('1.11.0'), apps)).toBeNull();
    expect(newerThan({ platform: 'android', version: '1.9.0' }, apps)).toBeNull();
    expect(newerThan({ platform: 'web', version: '1.0.0' }, apps)).toBeNull();
    expect(newerThan(ios('1.0.0'), live({}))).toBeNull();
  });

  it('is too old only below the oldest one, and never because of a word that nobody can read', () => {
    const apps = live({ ios: { newest: '1.10.0', oldest: '1.2.0' } });
    expect(['1.1.9', '1.2.0', '1.9.0'].map((version) => isTooOld(ios(version), apps))).toEqual([true, false, false]);
    expect(isTooOld(ios('1.0.0'), live({ ios: { newest: 'soon', oldest: 'all of them' } }))).toBe(false);
    expect(newerThan(ios('1.0.0'), live({ ios: { newest: 'soon', oldest: 'all of them' } }))).toBeNull();
  });

  it('a build for tests is never too old and never hears of a newer one', () => {
    const apps = live({ ios: { newest: '9.0.0', oldest: '9.0.0' } });
    expect([isTooOld(ios('0.0.0'), apps), newerThan(ios('0.0.0'), apps)]).toEqual([false, null]);
  });
});

it('the way to the store leads to our page in the right store, or there is none yet', () => {
  // an app that is out keeps this address for ever
  const { ios, android } = brand;
  expect(ios.storeUrl).toMatch(/^$|^https:\/\/apps\.apple\.com\/(?:[a-z]{2}\/)?app\/(?:[^\s/]+\/)?id\d{6,}$/);
  const google = `https://play.google.com/store/apps/details?id=${android.package}`;
  expect(['', google]).toContain(android.storeUrl);
  for (const url of [ios.storeUrl, android.storeUrl]) if (url) expect(mayOpen(url)).toBe(true);
});
