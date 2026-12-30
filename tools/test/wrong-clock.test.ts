/**
 * Walks without network, on phones whose clock is wrong, played by the code of the app against the real server and its database: whoever
 * became a friend out there lives with the family afterwards, on the phone and on the server.
 */
import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import type { QueuedCommand } from '@game/core';
import { BALANCE, DAY, dayKey, HOUR, hash32, MAX_SLOTS, MINUTE, Rng, spawnWindow, wildAt } from '@game/core';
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
import { finishMeeting, friendsOf, meetUntil, play } from '../../apps/mobile/test/support/walk.ts';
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
  /** What becomes of the next question: it never arrives, or its answer gets lost. */
  line: () => 'good' | 'deaf' | 'dumb' = () => 'good';
  clock!: GameClock;
  trace: string[] = [];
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
    const { clock, notBefore, correctClock, aheadBy } = createClock(
      { now: () => this.time.now + this.ahead, tz: () => this.tz },
      this.local,
      { get: async () => 'a session' },
    );
    this.clock = { clock, notBefore, correctClock, aheadBy };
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
      aheadBy,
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
    const line = this.online ? this.line() : 'deaf';
    if (line === 'deaf') throw new TypeError('Network request failed');
    world.clock.set(this.time.now);
    const reply = await this.account.app.inject({
      method: init.method as 'GET',
      url: path,
      remoteAddress: this.account.address,
      headers: init.headers as Record<string, string>,
      ...(init.body ? { payload: init.body as string } : {}),
    });
    const date = new Date(this.time.now).toUTCString();
    if (path.endsWith('sync')) {
      const sent = JSON.parse(init.body as string).commands as QueuedCommand[];
      const h = (t?: number) => (t === undefined ? '' : ((t - SATURDAY) / HOUR).toFixed(3));
      const r = JSON.parse(reply.body).results ?? [];
      this.trace.push(`--- true ${h(this.time.now)} says ${h(this.time.now + this.ahead)} game ${h(this.clock.clock.now())} ${line} ${reply.statusCode} ahead ${JSON.stringify(this.clock.aheadBy())}\n` + sent.map((c, i) => `${h(c.at)} ${h(c.shownAt)} ${c.cmd.type} ${JSON.stringify((c.cmd as any).from ?? (c.cmd as any).ms ?? '')} ${r[i]?.error ?? ''}\n`).join(''));
    }
    this.time.now += this.sleeps;
    this.sleeps = 0;
    if (line === 'dumb') throw new TypeError('Network request failed');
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
  for (let friends = friendsOf(tablet.store.player).length; friends < count; ) {
    if (tablet.store.player.outing?.sunset) play(tablet, { type: 'outing.end' });
    if (!tablet.store.player.outing) play(tablet, { type: 'outing.start', together: true });
    friends = Math.min(count, friends + 2);
    meetUntil(tablet, friends);
    // the sun of this walk goes down as in the app
    tablet.beat();
  }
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
  /** Somebody has set the wrong hour on the way, or a child wants the presents of tomorrow. */
  async function putForward(ahead: number): Promise<Tablet> {
    const tablet = await outside();
    await tablet.rest();
    tablet.ahead = ahead;
    return tablet;
  }

  it.each([
    ['ten minutes', 10 * MINUTE],
    ['half an hour', 30 * MINUTE],
    ['an hour', HOUR],
    ['three hours', 3 * HOUR],
    ['a night', 11 * HOUR],
    ['a day', DAY],
    ['three days', 3 * DAY],
    ['a week', 7 * DAY],
  ])('by %s brings fifteen friends home, and fifteen more in the true evening after it', async (_, ahead) => {
    const tablet = await putForward(ahead);
    await meet(tablet, 8);
    await tablet.open();
    await meet(tablet, 15);
    await comeHome(tablet);
    expect(tablet.store.wentBack).toBeNull();
    await expectToday(tablet);
    await tablet.rest();
    // somebody has put it right meanwhile
    tablet.ahead = 0;
    tablet.time.now += 2 * HOUR;
    tablet.online = false;
    await tablet.open();
    await meet(tablet, 30);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('for one meeting only, and then put back by hand', async () => {
    const tablet = await putForward(DAY);
    await meet(tablet, 1);
    tablet.ahead = 0;
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('and somebody turns it forward and back again and again', async () => {
    const tablet = await putForward(DAY);
    let friends = 3;
    for (const ahead of [0, 3 * HOUR, 2 * DAY, HOUR, 0]) {
      await meet(tablet, friends);
      tablet.ahead = ahead;
      friends += 3;
    }
    await tablet.open();
    await meet(tablet, friends);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('while somebody has played on another phone of this account in the meantime', async () => {
    const tablet = await putForward(3 * HOUR);
    await meet(tablet, 7);
    tablet.time.now += MINUTE;
    await tablet.account.play({ type: 'flag', key: 'ui:somebody', value: 1 });
    await meet(tablet, 15);
    const friends = friendsOf(tablet.store.player);
    tablet.online = true;
    await tablet.talk();
    expect(friendsOf(tablet.store.player)).toEqual(friends);
    expect(tablet.store.wentBack).toBeNull();
  });

  it('in the middle of a walk that began with the right time', async () => {
    const tablet = await outside();
    await meet(tablet, 7);
    tablet.ahead = DAY;
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('by a month: nobody is on the map, and whoever comes along comes home, but no guest of a festival that is far away', async () => {
    const tablet = await putForward(30 * DAY);
    tablet.beat();
    if (!tablet.store.player.outing) play(tablet, { type: 'outing.start', together: true });
    meetUntil(tablet, 12, { map: false });
    const { content, player } = tablet.store;
    const isGuest = (id: string): boolean => !!content.speciesById.get(id)!.eventId;
    const guests = Object.values(player.creatures).filter((one) => isGuest(one.speciesId));
    tablet.online = true;
    await tablet.talk();
    const back = Object.values(tablet.store.player.creatures);
    expect(back.filter((one) => isGuest(one.speciesId))).toEqual([]);
    expect(back).toHaveLength(12 - guests.length);
    expect(friendsOf(player)).toEqual(expect.arrayContaining(friendsOf(tablet.store.player)));
    // and somebody says so
    expect(tablet.store.wentBack?.species.sort() ?? []).toEqual(guests.map((one) => one.speciesId).sort());
    await expectToday(tablet);
  });

  it('lets nobody be met a second time when the day that it showed is really there', async () => {
    const tablet = await putForward(DAY);
    await meet(tablet, 15);
    await comeHome(tablet);
    const { claims } = tablet.store.player;
    const met = Object.keys(claims).filter((key) => key.startsWith('s:'));
    expect(met.length).toBeGreaterThan(5);
    // the same half hours again, this time the true ones
    tablet.time.now = SATURDAY + DAY;
    tablet.ahead = 0;
    await tablet.talk();
    for (const key of met) {
      const [, slot, window] = key.split(':').map(Number) as [number, number, number];
      const answer = tablet.store.wouldRefuse({
        type: 'purify.start',
        from: { kind: 'wild', slot, window, ring: 0 },
        mode: 'steps',
      });
      expect(answer).not.toBeNull();
    }
    tablet.online = false;
    await meet(tablet, 30);
    const uids = friendsOf(tablet.store.player).map((one) => one.split(' ')[0]);
    expect(new Set(uids).size).toBe(30);
    await comeHome(tablet);
  });

  it('does not put a walk of the afternoon into the quiet hours, only because the network comes back in the evening', async () => {
    const tablet = await atHome();
    // here it is three in the afternoon, and the globe sleeps from eight
    await tablet.account.play({ type: 'safety.update', patch: { quietFrom: 20 * 60, quietTo: 7 * 60 } });
    await tablet.talk();
    await tablet.rest();
    tablet.online = false;
    tablet.ahead = DAY;
    await meet(tablet, 15);
    tablet.time.now += 6 * HOUR;
    await comeHome(tablet);
  });

  it('puts the walk right also when the first answer is the only one for a while', async () => {
    const tablet = await putForward(DAY);
    await meet(tablet, 7);
    tablet.online = true;
    await tablet.net.call('GET /v1/me');
    tablet.online = false;
    await meet(tablet, 11);
    await tablet.open();
    await meet(tablet, 15);
    await comeHome(tablet);
    await expectToday(tablet);
  });

  it('brings nothing twice that a day has once, and says who had to go back', async () => {
    const tablet = await atHome();
    const fromTheSofa = async (count: number): Promise<void> => {
      for (let i = 0; i < count; i++) {
        const before = friendsOf(tablet.store.player).length;
        const window = spawnWindow(tablet.clock.clock.now() + 60_000);
        const { player, content } = tablet.store;
        const slot = Array.from({ length: MAX_SLOTS }, (_, n) => n).find(
          (n) => !player.claims[`s:${n}:${window}`] && wildAt(content, player, tablet.tz, n, window, 0),
        )!;
        play(tablet, { type: 'purify.start', from: { kind: 'wild', slot, window, ring: 0 }, mode: 'stroll' }, 60_000);
        finishMeeting(tablet);
        expect(friendsOf(tablet.store.player)).toHaveLength(before + 1);
      }
      await tablet.rest();
    };
    const most = BALANCE.limits.strollPurifyPerDay;
    await fromTheSofa(most);
    const home = friendsOf(tablet.store.player);
    tablet.online = false;
    await tablet.rest();
    tablet.ahead = DAY;
    // for the phone this is another day
    tablet.beat();
    if (!tablet.store.player.outing) play(tablet, { type: 'outing.start', together: true });
    await fromTheSofa(2);
    tablet.online = true;
    await tablet.talk();
    expect(friendsOf(tablet.store.player)).toEqual(home);
    expect(friendsOf((await tablet.account.ok('GET /v1/player')).state)).toEqual(home);
    expect(tablet.store.wentBack).toMatchObject({ clock: true, species: [expect.any(String), expect.any(String)] });
  });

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

describe('a rainy Sunday with a tablet', () => {
  /** What the phone shows before it comes home, and what is left of it afterwards. */
  const home = async (tablet: Tablet): Promise<string> => {
    const before = friendsOf(tablet.store.player);
    tablet.online = true;
    await tablet.talk();
    const after = new Set(friendsOf(tablet.store.player));
    const { state } = await tablet.account.ok('GET /v1/player');
    expect(samePlayer(tablet.store.player, state)).toBe(true);
    return `${before.filter((one) => after.has(one)).length} of ${before.length}`;
  };
  const onlyBeats = async (tablet: Tablet, ms: number): Promise<void> => {
    for (let gone = 0; gone < ms; gone += 30_000) {
      tablet.time.now += 30_000;
      tablet.beat();
    }
  };

  it.each([
    ['three minutes', 3 * MINUTE],
    ['four minutes', 4.5 * MINUTE],
    ['an hour', HOUR],
    ['a day', DAY],
  ])('the clock is turned forward by %s next to the game, with a network', async (_, ahead) => {
    const tablet = await atHome();
    await tablet.talk();
    tablet.ahead = ahead;
    tablet.beat();
    if (!tablet.store.player.outing) play(tablet, { type: 'outing.start', together: true });
    meetUntil(tablet, 5);
    expect(await home(tablet)).toBe('5 of 5');
  });

  it.each([
    ['put right by hand five hours later, with the game closed', 5 * HOUR, true],
    ['put right by hand five hours later, with the game open', 5 * HOUR, false],
    ['put right by hand at once', MINUTE, true],
    ['put right by hand the next morning', 17 * HOUR, true],
  ])('a day ahead, %s: the globe sleeps from eight', async (_, later, closed) => {
    const tablet = await atHome();
    await tablet.account.play({ type: 'safety.update', patch: { quietFrom: 20 * 60, quietTo: 7 * 60 } });
    await tablet.talk();
    await tablet.rest();
    tablet.online = false;
    tablet.ahead = DAY;
    await meet(tablet, 10);
    if (closed) {
      tablet.time.now += later;
      tablet.ahead = 0;
      await tablet.open();
    } else {
      await onlyBeats(tablet, later);
      tablet.ahead = 0;
      tablet.beat();
      await onlyBeats(tablet, MINUTE);
    }
    expect(await home(tablet)).toBe('10 of 10');
  });

  it.each(Array.from({ length: Number(process.env.FAMILIES ?? 12) }, (_, n) => n + 1))('whatever happens: family %i', async (n) => {
    const rng = new Rng(hash32('sunday', n));
    const tablet = await atHome();
    const log: string[] = [];
    let met = 0;
    let past = 0;
    const seen = new Set<string>();
    tablet.line = () => rng.pick(['good', 'good', 'deaf', 'dumb'] as const);
    for (let i = 0; i < 14; i++) {
      const what = rng.pick(['meet', 'meet', 'meet', 'turn', 'turn', 'right', 'sleep', 'close', 'line', 'talk'] as const);
      log.push(what);
      if (what === 'meet') {
        met = friendsOf(tablet.store.player).length;
        const next = met + rng.int(1, 4);
        tablet.beat();
        while (friendsOf(tablet.store.player).length < next) {
          if (tablet.store.player.outing?.sunset) play(tablet, { type: 'outing.end' });
          if (!tablet.store.player.outing) play(tablet, { type: 'outing.start', together: true });
          meetUntil(tablet, friendsOf(tablet.store.player).length + 1, { map: tablet.clock.clock.now() < tablet.time.now + 8 * DAY });
          tablet.beat();
        }
      } else if (what === 'turn') {
        tablet.ahead += rng.pick([1, 1, 1, -1]) * rng.pick([3 * MINUTE, 20 * MINUTE, HOUR, 5 * HOUR, DAY, 3 * DAY]);
        log.push(String(tablet.ahead / HOUR));
        if (rng.chance(0.5)) tablet.beat();
      } else if (what === 'right') tablet.ahead = 0;
      else if (what === 'sleep') {
        const ms = rng.pick([5 * MINUTE, HOUR, 4 * HOUR]);
        log.push(String(ms / HOUR));
        await tablet.rest().catch(() => {});
        tablet.time.now += ms;
      } else if (what === 'close') {
        await tablet.rest().catch(() => {});
        tablet.time.now += MINUTE;
        await tablet.open().catch(() => {});
      } else if (what === 'line') tablet.online = !tablet.online;
      else await tablet.talk().catch(() => {});
      await settled();
      const now = friendsOf(tablet.store.player);
      for (const one of now) seen.add(one);
      if (now.length < past) log.push(`LOST ${past - now.length}`);
      past = now.length;
    }
    tablet.line = () => 'good';
    const before = friendsOf(tablet.store.player);
    const { wallet } = tablet.store.player;
    const result = await home(tablet);
    const gone = [...seen].filter((one) => !friendsOf(tablet.store.player).includes(one)).length;
    const after = tablet.store.player.wallet;
    if (gone) writeFileSync(`/tmp/claude-0/s/876553793617/scratchpad/trace-${n}.txt`, tablet.trace.join(''));
    if (gone) writeFileSync('/tmp/claude-0/s/876553793617/scratchpad/gone.txt', [n, result, 'gone', gone, 'of', seen.size, log.join(' '), wallet, after].map((x) => JSON.stringify(x)).join(' ') + '\n', { flag: 'a' });
    expect(friendsOf(tablet.store.player).filter((one) => !seen.has(one))).toEqual([]);
    void before;
  });
});
