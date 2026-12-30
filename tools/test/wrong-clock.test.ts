/**
 * Walks without network, on phones whose clock is wrong, played by the code of the app against the real server and its database: whoever
 * became a friend out there lives with the family afterwards, on the phone and on the server.
 */
import { randomBytes } from 'node:crypto';
import type { QueuedCommand } from '@game/core';
import { DAY, dayKey, HOUR, MINUTE } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createNet } from '../../apps/mobile/src/services/net/client.ts';
import { isOurWord } from '../../apps/mobile/src/services/net/our-words.ts';
import { devProof } from '../../apps/mobile/src/services/net/signing.ts';
import type { GameClock } from '../../apps/mobile/src/services/shared/clock.ts';
import { createClock } from '../../apps/mobile/src/services/shared/clock.ts';
import { samePlayer } from '../../apps/mobile/src/state/game/same.ts';
import type { SavedGame } from '../../apps/mobile/src/state/game/saved.ts';
import { GAME_KEY } from '../../apps/mobile/src/state/game/saved.ts';
import { createGame } from '../../apps/mobile/src/state/game/store.ts';
import type { Game } from '../../apps/mobile/src/state/game/types.ts';
import { MemoryLocal } from '../../apps/mobile/test/support/memory.ts';
import { ManualTime, settled } from '../../apps/mobile/test/support/time.ts';
import { friendsOf, meetUntil, play } from '../../apps/mobile/test/support/walk.ts';
import type { Phone } from '../../apps/server/test/support/phone.ts';
import type { World } from '../../apps/server/test/support/world.ts';
import { startWorld } from '../../apps/server/test/support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
}, 60_000);
afterAll(() => world?.close());

/** Afternoon of a Saturday in autumn. In Europe summer time ends in the night after the next Saturday. */
const SATURDAY = Date.parse('2027-10-23T13:00:00Z');

class Tablet {
  readonly time = new ManualTime();
  readonly account: Phone;
  /** Its own clock is wrong by so much. */
  ahead = 0;
  tz = 120;
  online = true;
  /** Sleeps so long before the next answer is read. */
  sleeps = 0;
  clock!: GameClock;
  private local = new MemoryLocal();
  private game!: Game;
  private ids = 0;
  private readonly name = randomBytes(6).toString('hex');

  constructor(account: Phone) {
    this.account = account;
    this.time.now = SATURDAY;
  }

  /** The app is closed, however suddenly, and opened again. Only what was saved is still there. */
  async open(): Promise<void> {
    const { clock, notBefore, correctClock } = createClock(
      { now: () => this.time.now + this.ahead, tz: () => this.tz },
      this.local,
      { get: async () => 'a session' },
    );
    this.clock = { clock, notBefore, correctClock };
    const net = createNet({
      baseUrl: '',
      client: 'android/1.0.0',
      fetch: (path, init) => this.fetch(path, init),
      now: clock.now,
      correctClock,
      random: (bytes) => new Uint8Array(randomBytes(bytes)),
      session: () => this.account.session,
      prove: async (hash) => devProof(hash),
      isOurWord,
      timers: this.time,
    });
    this.net = net;
    this.game = createGame({
      local: () => this.local,
      net: () => net,
      now: clock.now,
      tz: clock.tz,
      notBefore,
      id: () => `${this.name}-${++this.ids}`,
      session: () => ({ playerId: this.account.id, role: 'adult' }),
      confirmed: () => false,
      timers: this.time,
    });
    await this.game.open('en');
    if (this.online) await this.talk();
    else await settled();
  }
  net!: ReturnType<typeof createNet>;

  private async fetch(path: string, init: RequestInit): Promise<Response> {
    if (!this.online) throw new TypeError('Network request failed');
    world.clock.set(this.time.now);
    const reply = await this.account.app.inject({
      method: init.method as 'GET',
      url: path,
      remoteAddress: this.account.address,
      headers: init.headers as Record<string, string>,
      ...(init.body ? { payload: init.body as string } : {}),
    });
    const date = new Date(this.time.now).toUTCString();
    this.time.now += this.sleeps;
    this.sleeps = 0;
    return new Response(reply.body, {
      status: reply.statusCode,
      headers: { date, 'content-type': String(reply.headers['content-type']) },
    });
  }

  get store() {
    return this.game.store.getState();
  }
  talk = (): Promise<void> => this.store.syncNow();
  /** The app goes into the background and keeps everything. */
  rest = (): Promise<void> => this.game.settle();
  beat = (): void => this.game.beat(true);
  waiting = async (): Promise<QueuedCommand[]> => (await this.local.get<SavedGame>(GAME_KEY))!.queue;
}

/** At home, with everything that the server knows, and enough Light for an afternoon. */
async function atHome(ahead = 0): Promise<Tablet> {
  world.clock.set(SATURDAY);
  const tablet = new Tablet(await world.parent());
  tablet.ahead = ahead;
  await tablet.account.ok('GET /v1/player');
  await world.db.query(`UPDATE players SET state = jsonb_set(state, '{light,current}', '1000') WHERE id = $1`, [
    tablet.account.id,
  ]);
  await tablet.open();
  play(tablet, { type: 'outing.start', together: true });
  await tablet.talk();
  await tablet.rest();
  expect(tablet.store.sync).toBe('synced');
  return tablet;
}
/** ... and out of reach. */
async function outside(ahead = 0): Promise<Tablet> {
  const tablet = await atHome(ahead);
  tablet.online = false;
  return tablet;
}
/** The tablet lies in a drawer until its battery is empty. When it wakes up, its clock has lost time. */
async function emptyBattery(tablet: Tablet, lost: number, away = DAY + 2 * HOUR): Promise<void> {
  await tablet.rest();
  tablet.time.now += away;
  tablet.ahead -= lost;
  await tablet.open();
}
async function meet(tablet: Tablet, count: number): Promise<void> {
  // the globe does not know how long a walk has lasted when the clock has jumped, so it may have ended it
  tablet.beat();
  if (!tablet.store.player.outing) play(tablet, { type: 'outing.start', together: true });
  meetUntil(tablet, count);
  await tablet.rest();
}

/** The network is back. Everybody and everything that this family saw out there is on the server too. */
async function comeHome(tablet: Tablet): Promise<void> {
  const { player } = tablet.store;
  const { wallet, stats } = player;
  const friends = friendsOf(player);
  tablet.online = true;
  await tablet.talk();
  expect(tablet.store.sync).toBe('synced');
  const { state } = await tablet.account.ok('GET /v1/player');
  expect({ friends: friendsOf(tablet.store.player), wallet: tablet.store.player.wallet }).toEqual({ friends, wallet });
  expect({ friends: friendsOf(state), wallet: state.wallet }).toEqual({ friends, wallet });
  expect(state.stats.purified).toBe(stats.purified);
  expect(state.stats.meters).toBeCloseTo(stats.meters, 1);
  expect(samePlayer(tablet.store.player, state)).toBe(true);
}
/** The next walk is one of today, and the phone knows what time it is. */
async function expectToday(tablet: Tablet): Promise<void> {
  expect(Math.abs(tablet.clock.clock.now() - tablet.time.now)).toBeLessThan(30_000);
  play(tablet, { type: 'flag', key: 'onboarded', value: 1 });
  await tablet.talk();
  expect(tablet.store.player.flags.onboarded).toBe(1);
  expect(tablet.store.player.day.dayKey).toBe(dayKey({ now: tablet.time.now, tz: tablet.tz }));
  expect(tablet.store.sync).toBe('synced');
}

describe('fifteen meetings without a network, against the real server', () => {
  it('with a clock that is right', async () => {
    const tablet = await outside();
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it.each([
    ['ten minutes', 10 * MINUTE, 2 * MINUTE],
    ['five hours', 5 * HOUR, 2 * HOUR],
    ['three days', 3 * DAY, DAY + 2 * HOUR],
    ['all years since 1970', SATURDAY, DAY + 2 * HOUR],
  ])('with a clock that has lost %s, closed in between', async (_, lost, away) => {
    const tablet = await outside();
    await emptyBattery(tablet, lost, away);
    await meet(tablet, 8);
    await tablet.open();
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('with a clock that somebody puts right by hand in the middle', async () => {
    const tablet = await outside();
    await emptyBattery(tablet, 3 * DAY);
    await meet(tablet, 8);
    tablet.ahead = 0;
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('with a clock that has lost ten minutes, and that somebody puts right by hand, but not to the second', async () => {
    const tablet = await outside();
    await emptyBattery(tablet, 10 * MINUTE, 5 * MINUTE);
    await meet(tablet, 8);
    tablet.ahead = -50_000;
    expect(tablet.clock.clock.now()).toBeLessThanOrEqual(tablet.time.now);
    await meet(tablet, 15);
    await comeHome(tablet);
  });

  it('with a clock three days behind that somebody puts right while the game is closed', async () => {
    const tablet = await outside(-3 * DAY);
    await meet(tablet, 8);
    tablet.time.now += 20 * MINUTE;
    tablet.ahead = 0;
    await tablet.open();
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it.each([
    ['three days', 3 * DAY],
    ['three hours', 3 * HOUR],
  ])(
    'with a clock %s behind that the phone knew, and that somebody puts right by hand in the middle',
    async (_, lost) => {
      const tablet = await outside(-lost);
      await meet(tablet, 8);
      // in the settings of the tablet, with the game in the background
      tablet.time.now += 3 * MINUTE;
      tablet.ahead = 0;
      await meet(tablet, 15);
      await comeHome(tablet);
      await expectToday(tablet);
    },
  );

  it('with a clock that was ahead, as the phone knew, and that somebody puts right by hand in the middle', async () => {
    const tablet = await outside(3 * HOUR);
    await meet(tablet, 8);
    tablet.time.now += 3 * MINUTE;
    tablet.ahead = 0;
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('on a journey into another time zone, and back', async () => {
    const tablet = await outside();
    await meet(tablet, 6);
    tablet.tz = 540;
    await meet(tablet, 10);
    tablet.tz = -300;
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('on the afternoon before summer time ends, and on the next one', async () => {
    const tablet = await outside();
    await emptyBattery(tablet, 3 * DAY, 7 * DAY);
    await meet(tablet, 8);
    tablet.time.now += DAY;
    tablet.tz = 60;
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('when three answers put the clock right at nearly the same moment', async () => {
    const tablet = await outside();
    await emptyBattery(tablet, 3 * DAY);
    await meet(tablet, 15);
    tablet.online = true;
    const answers = await Promise.all([tablet.net.call('GET /v1/me'), tablet.talk(), tablet.net.call('GET /v1/me')]);
    expect(answers[0]).toHaveProperty('family');
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it.each([
    ['is right', 0],
    ['has lost three days', 3 * DAY],
  ])('when the phone sleeps for an hour between question and answer, and its clock %s', async (_, lost) => {
    const tablet = await outside();
    if (lost) await emptyBattery(tablet, lost);
    await meet(tablet, 15);
    tablet.sleeps = HOUR;
    tablet.online = true;
    // the second question may be signed with a time that is an hour old. The third one is not
    await tablet.talk();
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('when the app is closed in the middle of the repair and opened again without a network', async () => {
    const tablet = await outside();
    await emptyBattery(tablet, 3 * DAY);
    await meet(tablet, 8);
    // the first answer has put the clock right, and then the network is gone again
    tablet.online = true;
    await tablet.net.call('GET /v1/me');
    tablet.online = false;
    await tablet.open();
    if (!tablet.store.player.outing) play(tablet, { type: 'outing.start', together: true });
    expect(Math.abs(tablet.clock.clock.now() - tablet.time.now)).toBeLessThan(30_000);
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });
});

describe('a clock that is ahead', () => {
  it('costs nobody after the server has put it right, even if the app is closed in that moment', async () => {
    const tablet = await outside();
    tablet.ahead = 3 * HOUR;
    await tablet.open();
    const early = friendsOf(tablet.store.player).length;
    tablet.online = true;
    await tablet.net.call('GET /v1/me');
    tablet.online = false;
    await tablet.open();
    expect(Math.abs(tablet.clock.clock.now() - tablet.time.now)).toBeLessThan(30_000);
    await meet(tablet, early + 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });
});
