import type { Encounter, QueuedCommand, SyncRequest } from '@game/core';
import { DAY, DEFAULT_LIVE, HOUR, MINUTE } from '@game/core';
import { describe, expect, it, vi } from 'vitest';
import { NetError } from '../src/contracts/services.ts';
import type { SavedGame } from '../src/state/game/saved.ts';
import { GAME_KEY } from '../src/state/game/saved.ts';
import { Phone } from './support/phone.ts';
import { settled } from './support/time.ts';
import { friendsOf, meetUntil } from './support/walk.ts';

const sync = 'POST /v1/player/sync';
const family = async (): Promise<Phone> => {
  const phone = new Phone();
  await phone.signIn();
  phone.run({ type: 'outing.start', together: true });
  await phone.time.pass(5_000);
  return phone;
};
/** Ids of all commands, letter by letter. */
const ids = (phone: Phone): string[][] =>
  phone.server.requests.filter((r) => r.route === sync).map((r) => (r.body as SyncRequest).commands.map((c) => c.id));

describe('sending what was played', () => {
  it('plays at once and tells the server a moment later', async () => {
    const phone = await family();
    const before = phone.server.count(sync);
    expect(phone.run({ type: 'flag', key: 'onboarded', value: 1 }).ok).toBe(true);
    expect(phone.player.flags.onboarded).toBe(1);
    expect(phone.server.state.flags.onboarded).toBeUndefined();
    expect(phone.store.sync).toBe('waiting');
    await phone.time.pass(2_000);
    expect(phone.server.count(sync)).toBe(before + 1);
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(phone.store.sync).toBe('synced');
    expect(phone.agrees).toBe(true);
  });

  it('collects a walk and sends it in one letter', async () => {
    const phone = await family();
    const before = phone.server.count(sync);
    for (let i = 0; i < 11; i++) {
      phone.walk(6);
      await phone.time.pass(5_000);
    }
    expect(phone.server.count(sync)).toBe(before);
    await phone.time.pass(10_000);
    expect(phone.server.count(sync)).toBe(before + 1);
    expect(phone.server.state.stats.meters).toBeCloseTo(66, 5);
    expect(phone.agrees).toBe(true);
  });

  it('keeps the order, also when a letter is under way', async () => {
    const phone = await family();
    let answer = (): void => undefined;
    phone.server.before = () => new Promise<void>((go) => (answer = go));
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    phone.run({ type: 'outing.end' });
    phone.run({ type: 'outing.start', together: true });
    phone.server.before = () => undefined;
    answer();
    await phone.time.pass(5_000);
    expect(phone.server.letters.flat().filter((type) => type !== 'tick')).toEqual([
      'outing.start',
      'flag',
      'outing.end',
      'outing.start',
    ]);
    expect(phone.agrees).toBe(true);
  });

  it('puts at most 500 commands into a letter', async () => {
    const phone = await family();
    phone.server.online = false;
    for (let i = 0; i < 620; i++) phone.run({ type: 'flag', key: 'onboarded', value: i });
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(100);
    expect(phone.server.letters.slice(-2).map((l) => l.length)).toEqual([500, 120]);
    expect(phone.server.state.flags.onboarded).toBe(619);
    expect(phone.agrees).toBe(true);
  });
});

describe('without network', () => {
  it('plays on, tries again more and more rarely and sends everything in the end', async () => {
    const phone = await family();
    phone.server.online = false;
    phone.game.showSync();
    expect(phone.store.sync).toBe('offline');
    let attempts = 0;
    phone.server.net.call = ((call) =>
      ((...args: Parameters<typeof call>) => {
        attempts++;
        return call(...args);
      }) as typeof call)(phone.server.net.call);

    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    phone.walk(50);
    await phone.time.pass(60_000);
    const inTheFirstMinute = attempts;
    expect(inTheFirstMinute).toBeGreaterThan(2);
    expect(inTheFirstMinute).toBeLessThan(6);
    await phone.time.pass(30 * 60_000);
    expect(attempts).toBeLessThan(20);
    expect(phone.player.stats.meters).toBeCloseTo(50, 5);

    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(10);
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(phone.store.sync).toBe('synced');
    expect(phone.agrees).toBe(true);
  });

  it('remembers what was not sent when the app is closed', async () => {
    const phone = await family();
    phone.server.online = false;
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    phone.walk(80);
    await phone.game.settle();
    await phone.restart();
    expect(phone.store.phase).toBe('playing');
    expect(phone.player.stats.meters).toBeCloseTo(80, 5);
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(10);
    expect(phone.server.state.stats.meters).toBeCloseTo(80, 5);
    expect(phone.agrees).toBe(true);
  });

  it.each([3, 45])('loses nothing when the clock of the phone is %s minutes ahead', async (minutes) => {
    const phone = await family();
    phone.server.online = false;
    phone.ahead = minutes * 60_000;
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    phone.walk(80);
    await phone.game.settle();
    await phone.restart();
    phone.walk(20);
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(10);
    // the first letter only asks for the time
    expect(phone.server.letters.slice(-2)).toEqual([[], expect.arrayContaining(['flag', 'walk'])]);
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(phone.server.state.stats.meters).toBeCloseTo(100, 5);
    expect(phone.agrees).toBe(true);
  });

  it('asks for the time again when the app was in the background', async () => {
    const phone = await family();
    await phone.game.settle();
    // somebody wants the presents of tomorrow
    phone.ahead = 24 * 3_600_000;
    phone.game.beat(false);
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(phone.player.day.dayKey).toBe('2026-10-14');
    expect(phone.agrees).toBe(true);
  });

  it('waits as long as the server asks for', async () => {
    const phone = await family();
    phone.server.before = () => {
      throw new NetError('busy', 'Later please', 429, 90);
    };
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    const before = phone.server.count(sync);
    await phone.time.pass(89_000);
    expect(phone.server.count(sync)).toBe(before);
    phone.server.before = () => undefined;
    await phone.time.pass(2_000);
    expect(phone.server.state.flags.onboarded).toBe(1);
  });
});

describe('a walk without network', () => {
  /** A family on a sunny day, with Light for everybody. */
  const outside = async (): Promise<Phone> => {
    const phone = new Phone();
    phone.server.change((state) => ({ ...state, light: { ...state.light, current: 1_000 } }));
    await phone.signIn();
    phone.run({ type: 'outing.start', together: true });
    await phone.time.pass(5_000);
    await phone.game.settle();
    phone.server.online = false;
    return phone;
  };
  const meet = (phone: Phone, count: number): Promise<void> => {
    meetUntil(phone, count);
    return phone.game.settle();
  };
  const waiting = async (phone: Phone): Promise<QueuedCommand[]> => (await phone.local.get<SavedGame>(GAME_KEY))!.queue;
  const comeHome = async (phone: Phone): Promise<void> => {
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(100);
    expect(phone.store.sync).toBe('synced');
    expect(phone.agrees).toBe(true);
  };
  /** Time of every command that has arrived. */
  const arrived = (phone: Phone): Map<string, number> =>
    new Map(phone.server.requests.flatMap((r) => ((r.body as SyncRequest)?.commands ?? []).map((c) => [c.id, c.at])));
  /** Everybody is with the server, and every command has the time at which it was made. */
  const expectAll = (phone: Phone, made: QueuedCommand[], count: number): void => {
    expect(friendsOf(phone.server.state)).toHaveLength(count);
    expect(friendsOf(phone.server.state)).toEqual(friendsOf(phone.player));
    const times = arrived(phone);
    expect(made.map((c) => times.get(c.id))).toEqual(made.map((c) => c.at));
  };

  /** The tablet lies in a drawer until its battery is empty. When it wakes up, its clock has lost three days. */
  const emptyBattery = async (phone: Phone): Promise<void> => {
    await phone.game.settle();
    phone.time.now += DAY + 2 * HOUR;
    phone.ahead = -3 * DAY;
    await phone.restart();
    if (!phone.player.outing) phone.run({ type: 'outing.start', together: true });
  };

  it('brings all friends home when the clock was right', async () => {
    const phone = await outside();
    await meet(phone, 15);
    const made = await waiting(phone);
    await comeHome(phone);
    expectAll(phone, made, 15);
  });

  it.each(['the server', 'the phone itself', 'nobody'])(
    'brings fifteen friends home after an empty battery, when %s puts the clock right',
    async (who) => {
      const phone = await outside();
      await emptyBattery(phone);
      await meet(phone, 8);
      // closed on the way home and opened again
      await phone.restart();
      await meet(phone, 15);
      const made = await waiting(phone);
      if (who === 'the phone itself') phone.ahead = 0;
      if (who === 'nobody') phone.server.tellTime = () => undefined;
      await comeHome(phone);
      expectAll(phone, made, 15);
      if (who !== 'nobody') expect(phone.clock.clock.now()).toBe(phone.time.now);
      // and the next walk is one of today
      phone.run({ type: 'flag', key: 'onboarded', value: 1 });
      await phone.time.pass(5_000);
      expect(phone.agrees).toBe(true);
      if (who !== 'nobody') expect(phone.server.state.day.dayKey).toBe('2026-10-15');
    },
  );

  it('leaves alone what was played before the battery was empty', async () => {
    const phone = await outside();
    await meet(phone, 7);
    const before = await waiting(phone);
    await emptyBattery(phone);
    await meet(phone, 15);
    const made = await waiting(phone);
    expect(made.slice(0, before.length)).toEqual(before);
    await comeHome(phone);
    expectAll(phone, made, 15);
  });

  it('moves nothing when the phone has slept for half an hour between question and answer', async () => {
    const phone = await outside();
    await emptyBattery(phone);
    await meet(phone, 15);
    const made = await waiting(phone);
    // the answer was written before the phone fell asleep, so it seems to say that the clock is half an hour ahead
    phone.server.onTheWay = () => {
      phone.time.now += 30 * MINUTE;
      phone.server.onTheWay = () => undefined;
    };
    await comeHome(phone);
    expectAll(phone, made, 15);
    // the next answer takes that back
    expect(phone.clock.clock.now()).toBe(phone.time.now);
  });

  it.each([3 * HOUR, DAY])('brings fifteen friends home when the clock was ahead (%i ms)', async (ahead) => {
    const phone = await outside();
    phone.ahead = ahead;
    phone.run({ type: 'tick', activeMs: 0 });
    if (!phone.player.outing) phone.run({ type: 'outing.start', together: true });
    await meet(phone, 15);
    const friends = friendsOf(phone.player);
    const made = await waiting(phone);
    await comeHome(phone);
    expect(friendsOf(phone.server.state)).toEqual(friends);
    expect(phone.store.wentBack).toBeNull();
    // exactly as much as the server has put the clock back, and the phone says what it had shown
    const sent = phone.server.requests.flatMap((r) => (r.body as SyncRequest)?.commands ?? []).slice(-made.length);
    expect(sent.map((c) => [c.at, c.shownAt])).toEqual(made.map((c) => [c.at - ahead, c.at]));
  });

  it('says it when somebody cannot come home', async () => {
    const phone = await outside();
    phone.ahead = DAY;
    phone.run({ type: 'tick', activeMs: 0 });
    if (!phone.player.outing) phone.run({ type: 'outing.start', together: true });
    await meet(phone, 3);
    const met = Object.values(phone.player.creatures).map((one) => one.speciesId);
    // on another phone they have played already as long as a day has
    phone.server.change((state) => ({
      ...state,
      safety: { ...state.safety, dailyMinutes: 15 },
      day: { ...state.day, activeMs: 15 * MINUTE },
    }));
    await comeHome(phone);
    expect(friendsOf(phone.player)).toEqual([]);
    expect(phone.store.wentBack).toEqual({ species: expect.arrayContaining(met), clock: true });
    expect(phone.store.wentBack!.species).toHaveLength(3);
    // said once: the next letter is about something else
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(5_000);
    expect(phone.store.wentBack).toBeNull();
  });

  it.each([3 * MINUTE, HOUR, DAY])(
    'asks for the time once more when the clock jumps beside the game (%i ms)',
    async (ahead) => {
      const phone = await outside();
      phone.server.online = true;
      phone.game.sendSoon(0);
      await phone.time.pass(10);
      const before = phone.server.requests.length;
      phone.ahead = ahead;
      phone.game.beat(true);
      if (!phone.player.outing) phone.run({ type: 'outing.start', together: true });
      phone.run({ type: 'flag', key: 'onboarded', value: 1 });
      await phone.time.pass(5_000);
      const letters = phone.server.requests.slice(before).map((r) => (r.body as SyncRequest)?.commands ?? []);
      expect(letters[0]).toEqual([]);
      for (const { at } of letters.flat()) expect(at).toBeLessThanOrEqual(phone.time.now);
      expect(phone.server.state.flags.onboarded).toBe(1);
      expect(phone.store.wentBack).toBeNull();
    },
  );

  it('does not send the same thing with another time when the answer was lost and the app was closed', async () => {
    const phone = await outside();
    phone.ahead = DAY;
    phone.game.beat(true);
    if (!phone.player.outing) phone.run({ type: 'outing.start', together: true });
    await meet(phone, 4);
    const friends = friendsOf(phone.player);
    phone.server.online = true;
    // the greeting is answered, and the answer to the walk is lost. Even if the app ended right then, it would know what it has sent
    let known = false;
    phone.server.onTheWay = () => {
      const { commands = [] } = (phone.server.requests.at(-1)?.body as SyncRequest | undefined) ?? {};
      if (!commands.length) return;
      const { queue } = JSON.parse(phone.local.items.get(GAME_KEY)!) as SavedGame;
      known = JSON.stringify(queue.slice(0, commands.length)) === JSON.stringify(commands);
      phone.server.loseReplies = 1;
      phone.server.onTheWay = () => undefined;
    };
    await phone.game.settle();
    expect(known).toBe(true);
    phone.time.now += 4 * HOUR;
    await phone.restart();
    await comeHome(phone);
    const times = new Map<string, Set<number>>();
    for (const { id, at } of phone.server.requests.flatMap((r) => (r.body as SyncRequest)?.commands ?? []))
      times.set(id, (times.get(id) ?? new Set()).add(at));
    expect([...times.values()].filter((all) => all.size > 1)).toEqual([]);
    expect(friendsOf(phone.server.state)).toEqual(friends);
  });

  it('moves nothing when somebody has put a clock right that the phone knew to be wrong', async () => {
    const phone = await outside();
    phone.server.online = true;
    phone.ahead = 3 * HOUR;
    phone.game.sendSoon(0);
    await phone.time.pass(10);
    phone.server.online = false;
    await meet(phone, 7);
    phone.ahead = 0;
    await phone.restart();
    await meet(phone, 15);
    const made = await waiting(phone);
    await comeHome(phone);
    expectAll(phone, made, 15);
  });
});

describe('when phone and server disagree', () => {
  it('never lets a command count twice when an answer gets lost', async () => {
    const phone = await family();
    phone.server.loseReplies = 1;
    phone.walk(100);
    phone.game.sendSoon(0);
    await phone.time.pass(20_000);
    // in between the phone asks for the time with an empty letter
    const letters = ids(phone);
    expect(letters.slice(-3)).toEqual([letters.at(-1), [], letters.at(-1)]);
    expect(letters.at(-1)).not.toEqual([]);
    expect(phone.server.state.stats.meters).toBeCloseTo(100, 5);
    expect(phone.agrees).toBe(true);
  });

  it('takes over the version of the server and runs what is still waiting on top', async () => {
    const phone = await family();
    // a grown-up has sent a present, seen by nobody here
    phone.server.change((state) => ({ ...state, wallet: { ...state.wallet, buttons: 900 } }));
    let answer = (): void => undefined;
    phone.server.before = () => new Promise<void>((go) => (answer = go));
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    // played while the letter was under way
    phone.walk(60);
    phone.server.before = () => undefined;
    answer();
    await settled();
    expect(phone.player.wallet.buttons).toBe(900);
    expect(phone.player.flags.onboarded).toBe(1);
    expect(phone.player.stats.meters).toBeCloseTo(60, 5);
    await phone.time.pass(60_000);
    expect(phone.server.state.stats.meters).toBeCloseTo(60, 5);
    expect(phone.agrees).toBe(true);
  });

  it('gives way when the server refuses a command', async () => {
    const phone = await family();
    // the outing was ended on another phone
    phone.server.change((state) => ({ ...state, outing: null }));
    phone.walk(500);
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(3_000);
    expect(phone.player.outing).toBeNull();
    expect(phone.player.stats.meters).toBe(0);
    expect(phone.player.flags.onboarded).toBe(1);
    expect(phone.agrees).toBe(true);
  });

  it('finds the one command that spoils a letter and saves all others', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const phone = await family();
    phone.server.before = (_, body) => {
      const commands = (body as SyncRequest | undefined)?.commands ?? [];
      if (commands.some((c) => c.cmd.type === 'flag' && c.cmd.value === 13))
        throw new NetError('invalid', 'cannot be read', 400);
    };
    phone.server.online = false;
    for (let i = 0; i < 40; i++) phone.run({ type: 'flag', key: i === 13 ? 'onboarded' : 'tip:map', value: i });
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(100);
    expect(phone.server.state.flags['tip:map']).toBe(39);
    expect(phone.server.state.flags.onboarded).toBeUndefined();
    expect(phone.store.sync).toBe('synced');
    expect(phone.agrees).toBe(true);
    expect(quiet).toHaveBeenCalledOnce();
    quiet.mockRestore();
  });

  it('stops asking when the session is not valid any more, and goes on after signing in again', async () => {
    const phone = await family();
    phone.server.before = () => {
      throw new NetError('session', 'unknown session', 401);
    };
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    const before = phone.server.count(sync);
    await phone.time.pass(60 * 60_000);
    expect(phone.server.count(sync)).toBe(before);
    phone.server.before = () => undefined;
    await phone.game.join(phone.server.state.id, 'load', async () => undefined);
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(phone.agrees).toBe(true);
  });

  it('stops asking while the account is paused, says so once, and goes on afterwards', async () => {
    const phone = await family();
    phone.server.before = () => {
      throw new NetError('suspended', 'paused', 403);
    };
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    const before = phone.server.count(sync);
    await phone.time.pass(60 * 60_000);
    expect(phone.server.count(sync)).toBe(before);
    expect(phone.pauses).toBe(1);
    phone.server.before = () => undefined;
    phone.game.sendSoon(0);
    await phone.time.pass(1);
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(phone.agrees).toBe(true);
  });

  describe('a tablet of the same child has travelled to another globe', () => {
    /** Somebody was just being greeted there when the tablet went to sleep. */
    const guest = (speciesId: string): Encounter => ({
      id: 'e1',
      speciesId,
      kind: 'called',
      ring: 0,
      prismatic: false,
      size: 'normal',
      mist: 10,
      mistMax: 40,
      round: 1,
      rounds: 2,
      phase: 'feel',
      feelings: ['gloomy', 'grumpy', 'scared'],
      feeling: null,
      charms: ['bloom', 'splash', 'zap'],
      softHits: 0,
      bestScore: 0,
      startedAt: 0,
      mode: 'steps',
    });
    const travel = (phone: Phone, encounter: Encounter | null = null): string => {
      const there = phone.store.content.realms[1]!.id;
      phone.server.change((state) => ({
        ...state,
        realm: there,
        realms: { ...state.realms, [there]: { ...state.realms[there]!, unlocked: true } },
        encounter,
      }));
      return there;
    };

    it.each([false, true])(
      'brings everybody home who was met here, and stays on this globe (meeting: %s)',
      async (met) => {
        const phone = await family();
        const { realm } = phone.player;
        phone.server.online = false;
        meetUntil(phone, 4);
        const friends = friendsOf(phone.player);
        travel(phone, met ? guest(phone.store.content.species[0]!.id) : null);
        phone.server.online = true;
        phone.game.sendSoon(0);
        await phone.time.pass(1);
        expect(phone.player.realm).toBe(realm);
        expect(friendsOf(phone.server.state)).toEqual(expect.arrayContaining(friends));
        expect(phone.store.wentBack).toBeNull();
        expect(phone.agrees).toBe(true);
      },
    );

    it('follows it there when nobody has walked on this phone meanwhile', async () => {
      const phone = await family();
      phone.server.online = false;
      phone.run({ type: 'flag', key: 'onboarded', value: 1 });
      const there = travel(phone);
      phone.server.online = true;
      phone.game.sendSoon(0);
      await phone.time.pass(1);
      expect(phone.player).toMatchObject({ realm: there, flags: { onboarded: 1 } });
      expect(phone.agrees).toBe(true);
    });
  });

  it('follows new settings of the game', async () => {
    const phone = await family();
    phone.server.live = { ...DEFAULT_LIVE, version: 4, multipliers: { ...DEFAULT_LIVE.multipliers, xp: 2 } };
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    expect(phone.store.content.live.version).toBe(4);
    // also after a restart without network
    await phone.game.settle();
    phone.server.online = false;
    await phone.restart();
    expect(phone.store.content.live.multipliers.xp).toBe(2);
  });
});

describe('things that only the server can do', () => {
  it('sends what is waiting first and shows the result at once', async () => {
    const phone = await family();
    phone.server.routes['POST /v1/gifts'] = () => {
      phone.server.change((state) => ({ ...state, wallet: { ...state.wallet, buttons: state.wallet.buttons - 10 } }));
      return { ok: true };
    };
    const { buttons } = phone.player.wallet;
    phone.walk(30);
    await phone.store.onServer(() => phone.server.net.call('POST /v1/gifts', { body: {} } as never));
    expect(phone.server.state.stats.meters).toBeCloseTo(30, 5);
    expect(phone.player.wallet.buttons).toBe(buttons - 10);
    expect(phone.agrees).toBe(true);
  });

  it('takes over a player that comes with the answer', async () => {
    const phone = await family();
    phone.server.routes['POST /v1/shop/orders/:id/confirm'] = () => {
      phone.server.change((state) => ({ ...state, wallet: { ...state.wallet, thread: 555 } }));
      return { order: { status: 'granted' }, player: phone.server.view() };
    };
    const before = phone.server.requests.length;
    await phone.store.onServer(() =>
      phone.server.net.call('POST /v1/shop/orders/:id/confirm', { params: { id: 'x' }, body: {} } as never),
    );
    expect(phone.player.wallet.thread).toBe(555);
    expect(phone.server.requests.length).toBe(before + 1);
  });

  it('leaves this player alone when the answer is about somebody else', async () => {
    const phone = await family();
    const mine = phone.player.id;
    phone.server.routes['POST /v1/shop/orders/:id/confirm'] = () => ({
      player: {
        ...phone.server.view(),
        state: { ...phone.server.state, id: 'a-child', wallet: { buttons: 1, thread: 1 } },
      },
    });
    await phone.store.onServer(() =>
      phone.server.net.call('POST /v1/shop/orders/:id/confirm', { params: { id: 'x' }, body: {} } as never),
    );
    expect(phone.player.id).toBe(mine);
    expect(phone.player.wallet.buttons).not.toBe(1);
  });

  it('fails with the reason when there is no network, and nothing is lost', async () => {
    const phone = await family();
    phone.walk(30);
    phone.server.online = false;
    await expect(phone.store.onServer(async () => 'never')).rejects.toMatchObject({ code: 'offline' });
    expect(phone.player.stats.meters).toBeCloseTo(30, 5);
  });
});
