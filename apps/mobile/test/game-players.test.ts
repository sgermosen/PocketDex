import { DAY, HOUR } from '@game/core';
import { describe, expect, it } from 'vitest';
import { NetError } from '../src/contracts/services.ts';
import { GAME_KEY, LEFT_KEY } from '../src/state/game/saved.ts';
import { Phone } from './support/phone.ts';
import { PretendServer } from './support/server.ts';

const guest = async (): Promise<Phone> => {
  const phone = new Phone();
  await phone.game.open('en');
  phone.store.startGuest({ ageBand: 'adult' });
  phone.run({ type: 'outing.start', together: true });
  return phone;
};
const keep =
  (phone: Phone, role: 'adult' | 'kid' = 'adult') =>
  async () => {
    phone.session = { playerId: phone.server.state.id, role };
  };

describe('a guest', () => {
  it('starts with nothing on the phone and never needs the network', async () => {
    const phone = new Phone();
    phone.server.online = false;
    expect(phone.store.phase).toBe('loading');
    await phone.game.open('en');
    expect(phone.store.phase).toBe('new');
    expect(phone.run({ type: 'outing.start', together: true })).toMatchObject({ ok: false, error: 'notReady' });
    phone.store.startGuest({ ageBand: 'adult' });
    expect(phone.store.phase).toBe('playing');
    expect(phone.store.sync).toBe('guest');
    // the seeds of the day are made here, so there is somebody to meet
    expect(Object.keys(phone.player.seeds)).toContain('2026-10-14');
    phone.run({ type: 'outing.start', together: true });
    phone.walk(400);
    await phone.time.pass(DAY);
    expect(phone.server.requests).toEqual([]);
  });

  it('is still there after closing the app, and forgotten on request', async () => {
    const phone = await guest();
    phone.walk(100);
    await phone.game.settle();
    const { id } = phone.player;
    await phone.restart();
    expect(phone.player.id).toBe(id);
    expect(phone.player.stats.meters).toBeCloseTo(100, 5);
    await phone.store.forget();
    expect(phone.store.phase).toBe('new');
    expect(phone.local.items.has(GAME_KEY)).toBe(false);
    await phone.time.pass(HOUR);
    expect(phone.local.items.has(GAME_KEY)).toBe(false);
  });

  it('is written to the phone a moment after something important and rarely while walking', async () => {
    const phone = await guest();
    await phone.time.pass(1_000);
    const before = phone.local.writes;
    for (let i = 0; i < 12; i++) {
      phone.walk(6);
      await phone.time.pass(5_000);
    }
    expect(phone.local.writes - before).toBeLessThanOrEqual(4);
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(1_000);
    await phone.restart();
    expect(phone.player.flags.onboarded).toBe(1);
  });

  it('is written three times at most in five minutes of steps, and the last metre is kept when the app leaves the front', async () => {
    const phone = await guest();
    await phone.time.pass(1_000);
    const before = phone.local.writes;
    for (let i = 0; i < 60; i++) {
      phone.walk(6);
      await phone.time.pass(5_000);
    }
    expect(phone.local.writes - before).toBeLessThanOrEqual(3);
    phone.walk(6);
    await phone.game.settle();
    const { meters } = phone.player.stats;
    await phone.restart();
    expect(phone.player.stats.meters).toBe(meters);
  });

  it('survives a record that nobody can read', async () => {
    const phone = new Phone();
    await phone.local.set(GAME_KEY, { v: 99, something: 'else' });
    await phone.game.open('en');
    expect(phone.store.phase).toBe('new');
  });

  it('is asked again when only the clock has moved on: at seven the globe wakes up', async () => {
    const phone = new Phone();
    phone.time.now = Date.parse('2026-10-15T06:40:00Z');
    await phone.game.open('en');
    phone.store.startGuest({ ageBand: 'kid' });
    const { player } = phone;
    // what a screen has read, and keeps until the store tells that something is new
    let no = phone.store.wouldRefuse({ type: 'outing.start', together: true });
    expect(no).toBe('quietHours');
    phone.game.store.subscribe(({ wouldRefuse }) => {
      no = wouldRefuse({ type: 'outing.start', together: true });
    });
    phone.time.now = Date.parse('2026-10-15T09:00:00Z');
    phone.game.beat(false);
    expect(no).toBeNull();
    expect(phone.player).toBe(player);
  });

  it('lets time pass without writing down every tick', async () => {
    const phone = await guest();
    phone.run({ type: 'outing.end' });
    await phone.time.pass(1_000);
    phone.game.beat(false);
    const { player } = phone;
    phone.time.now += 1_000;
    phone.game.beat(false);
    // nothing has happened, so nobody has to draw anything
    expect(phone.player).toBe(player);
    phone.run({ type: 'outing.start', together: true });
    phone.time.now += 30_000;
    phone.game.beat(true);
    expect(phone.player.day.activeMs).toBeGreaterThanOrEqual(30_000);
  });
});

describe('a guest who gets an account', () => {
  it('takes the progress along', async () => {
    const phone = await guest();
    phone.walk(500);
    const { meters } = phone.player.stats;
    expect(await phone.game.join('player-1', 'import', keep(phone))).toEqual({ refused: false });
    expect(phone.player.id).toBe('player-1');
    expect(phone.player.guest).toBe(false);
    expect(phone.player.stats.meters).toBe(meters);
    expect(phone.store.sync).toBe('synced');
    await phone.time.pass(5_000);
    expect(phone.agrees).toBe(true);
  });

  it('keeps the player of the account when that one has already played', async () => {
    const phone = await guest();
    phone.walk(500);
    phone.server.imported = true;
    phone.server.change((state) => ({ ...state, wallet: { ...state.wallet, buttons: 321 } }));
    // and says so, because the walk of this phone stays outside
    expect(await phone.game.join('player-1', 'import', keep(phone))).toEqual({ refused: true });
    expect(phone.player.wallet.buttons).toBe(321);
    expect(phone.player.stats.meters).toBe(0);
    phone.session = null;
    await phone.store.forget();
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
  });

  it('says it as well when the account answers long after signing in', async () => {
    const phone = await guest();
    phone.walk(500);
    phone.server.imported = true;
    const joining = phone.game.join('player-1', 'import', async () => {
      await keep(phone)();
      phone.server.online = false;
    });
    await expect(joining).rejects.toMatchObject({ code: 'offline' });
    expect(phone.outside).toBe(0);
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(10);
    expect(phone.player.id).toBe('player-1');
    expect(phone.outside).toBe(1);
    expect(phone.local.items.has(LEFT_KEY)).toBe(true);
  });

  it('says nothing about two games when only the answer to the move got lost', async () => {
    const phone = await guest();
    phone.walk(500);
    phone.server.loseReplies = 1;
    await expect(phone.game.join('player-1', 'import', keep(phone))).rejects.toMatchObject({ code: 'timeout' });
    expect(await phone.game.join('player-1', 'import', keep(phone))).toEqual({ refused: false });
    expect(phone.player).toMatchObject({ id: 'player-1', guest: false });
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
    expect(phone.local.items.has(LEFT_KEY)).toBe(false);
  });

  // the last one would otherwise be tried for ever, and the family never gets into its account
  it.each(['importRefused', 'invalid'])('says when the server does not take the progress: %s', async (code) => {
    const phone = await guest();
    phone.server.before = (route) => {
      if (route === 'POST /v1/player/import') throw new NetError(code, '', 409);
    };
    expect(await phone.game.join('player-1', 'import', keep(phone))).toEqual({ refused: true });
    expect(phone.player.id).toBe('player-1');
  });

  it('finds the game that the account did not take again after signing out, and can move in with it later', async () => {
    const phone = await guest();
    phone.walk(500);
    const { id, stats } = phone.player;
    let code = 'tooLarge';
    phone.server.before = (route) => {
      if (route === 'POST /v1/player/import' && code) throw new NetError(code, '', 413);
    };
    await phone.game.join('player-1', 'import', keep(phone));
    phone.walk(40);
    await phone.game.settle();
    await phone.restart();
    expect(phone.player).toMatchObject({ id: 'player-1', guest: false });

    phone.session = null;
    await phone.store.forget();
    expect(phone.store).toMatchObject({ phase: 'playing', sync: 'guest' });
    expect(phone.player).toMatchObject({ id, guest: true, stats });
    phone.walk(100);
    await phone.game.settle();
    await phone.restart();
    expect(phone.player.stats.meters).toBeCloseTo(600, 5);

    // the server of next week takes it
    code = '';
    expect(await phone.game.join('player-1', 'import', keep(phone))).toEqual({ refused: false });
    expect(phone.server.state.stats.meters).toBeCloseTo(600, 5);
    phone.session = null;
    await phone.store.forget();
    expect(phone.store.phase).toBe('new');
    expect(phone.local.items.size).toBe(0);
  });

  it('leaves nothing behind when the game that came back is deleted', async () => {
    const phone = await guest();
    phone.server.before = (route) => {
      if (route === 'POST /v1/player/import') throw new NetError('importRefused', '', 422);
    };
    await phone.game.join('player-1', 'import', keep(phone));
    expect(phone.local.items.has(LEFT_KEY)).toBe(true);
    phone.session = null;
    await phone.store.forget();
    await phone.store.forget();
    expect(phone.store.phase).toBe('new');
    await phone.time.pass(HOUR);
    expect(phone.local.items.size).toBe(0);
  });

  it('plays on without network and moves in later, also after a restart', async () => {
    const phone = await guest();
    phone.walk(500);
    const joining = phone.game.join('player-1', 'import', async () => {
      await keep(phone)();
      phone.server.online = false;
    });
    await expect(joining).rejects.toMatchObject({ code: 'offline' });
    expect(phone.store.phase).toBe('playing');
    phone.walk(100);
    await phone.game.settle();
    await phone.restart();
    expect(phone.player.guest).toBe(true);
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(10);
    expect(phone.player.id).toBe('player-1');
    expect(phone.player.stats.meters).toBeCloseTo(600, 5);
    expect(phone.server.state.stats.meters).toBeCloseTo(600, 5);
  });

  it('moves in before the server changes anything about the player', async () => {
    const phone = await guest();
    phone.walk(500);
    phone.server.before = (route) => {
      if (route === 'POST /v1/player/import') throw new NetError('http503', '', 503);
    };
    await expect(phone.game.join('player-1', 'import', keep(phone))).rejects.toMatchObject({ status: 503 });
    phone.server.before = () => undefined;
    await phone.store.onServer(async () => ({ player: phone.server.view() }));
    expect(phone.server.state.stats.meters).toBeCloseTo(500, 5);
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
  });

  it('loads an existing account instead of the guest after a login', async () => {
    const phone = await guest();
    phone.walk(500);
    phone.server.change((state) => ({ ...state, wallet: { ...state.wallet, buttons: 77 } }));
    await phone.game.join('player-1', 'load', keep(phone));
    expect(phone.server.count('POST /v1/player/import')).toBe(0);
    expect(phone.player.wallet.buttons).toBe(77);
  });

  it('gives waiting commands back to their owner only', async () => {
    const phone = new Phone();
    await phone.signIn();
    phone.server.online = false;
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.game.settle();
    // the keychain was emptied, so nobody is signed in after the start
    phone.session = null;
    await phone.restart();
    expect(phone.store.phase).toBe('new');
    phone.server.online = true;
    await phone.game.join('player-1', 'load', keep(phone));
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(phone.player.flags.onboarded).toBe(1);
  });
});

describe('a phone whose account is gone', () => {
  /** A child has walked on for a while, and the server has not heard of it any more. */
  async function gone(): Promise<Phone> {
    const phone = new Phone();
    await phone.signIn('kid');
    phone.run({ type: 'outing.start', together: true });
    phone.walk(300);
    await phone.time.pass(5 * 60_000);
    phone.server.before = () => {
      throw new NetError('session', '', 401);
    };
    phone.walk(200);
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(5 * 60_000);
    expect(phone.store.sync).toBe('waiting');
    return phone;
  }
  const letGo = (phone: Phone) => async (): Promise<void> => {
    phone.session = null;
  };
  const today = (phone: Phone): string => new Date(phone.time.now).toISOString().slice(0, 10);

  it('goes on with everything, also with what the server has never heard', async () => {
    const phone = await gone();
    const before = phone.player;
    await phone.game.playOn(letGo(phone));
    expect(phone.store).toMatchObject({ phase: 'playing', sync: 'guest' });
    expect(phone.player).toMatchObject({ guest: true, creatures: before.creatures, album: before.album });
    expect(phone.player.id).not.toBe(before.id);
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
    expect(phone.player.flags.onboarded).toBe(1);
  });

  it('makes its own days from now on, without a single word to the server', async () => {
    const phone = await gone();
    await phone.game.playOn(letGo(phone));
    phone.server.online = false;
    const { length } = phone.server.requests;
    for (let day = 0; day < 4; day++) {
      phone.game.beat(false);
      expect(phone.player.seeds[today(phone)], today(phone)).toBeDefined();
      phone.run({ type: 'flag', key: 'ui:day', value: day });
      await phone.time.pass(DAY);
    }
    phone.server.online = true;
    phone.game.sendSoon(0);
    await phone.time.pass(HOUR);
    expect(phone.server.requests).toHaveLength(length);
    await phone.restart();
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
    expect(phone.player.flags['ui:day']).toBe(3);
  });

  it('is still the phone of the family when the app dies before the game was written down', async () => {
    const phone = await gone();
    await phone.game.settle();
    const { id } = phone.player;
    phone.local.set = async () => {
      throw new Error('The phone is full');
    };
    let kept = false;
    await expect(
      phone.game.playOn(async () => {
        kept = true;
      }),
    ).rejects.toThrow('The phone is full');
    // the session is given back only for a game that lies safely on the phone
    expect(kept).toBe(false);
    Reflect.deleteProperty(phone.local, 'set');
    await phone.restart();
    expect(phone.player).toMatchObject({ id, guest: false });
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
    await phone.game.playOn(letGo(phone));
    expect(phone.player.guest).toBe(true);
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
  });

  it('only does the rest when the app has died in between', async () => {
    const phone = await gone();
    await expect(
      phone.game.playOn(async () => {
        throw new Error('The app was closed');
      }),
    ).rejects.toThrow('The app was closed');
    await phone.restart();
    expect(phone.player.guest).toBe(true);
    const { id } = phone.player;
    await phone.game.playOn(letGo(phone));
    expect(phone.player.id).toBe(id);
    expect(phone.player.stats.meters).toBeCloseTo(500, 5);
    // nobody waits for an answer of that account any more
    phone.server.before = () => undefined;
    const { length } = phone.server.requests;
    await phone.restart();
    phone.game.sendSoon(0);
    await phone.time.pass(HOUR);
    expect(phone.server.requests).toHaveLength(length);
    expect(phone.player).toMatchObject({ id, guest: true });
  });

  it('comes to a table again with a new code, and brings everything along', async () => {
    const phone = await gone();
    await phone.game.playOn(letGo(phone));
    phone.walk(100);
    phone.server.before = () => undefined;
    expect(await phone.game.join('player-1', 'import', keep(phone, 'kid'))).toEqual({ refused: false });
    expect(phone.player).toMatchObject({ id: 'player-1', guest: false });
    expect(phone.server.state.stats.meters).toBeCloseTo(600, 5);
  });

  describe('and that gets another chair at once', () => {
    const members = (...ids: string[]) => ({ family: { members: ids.map((playerId) => ({ playerId })) } });
    /** Another player at the table, who has not played yet. */
    function newChair(phone: Phone, ...others: string[]): void {
      const { before, routes } = phone.server;
      phone.server.state = new PretendServer('player-2').state;
      phone.server.imported = false;
      routes['GET /v1/me'] = () => members('player-2', ...others);
      phone.server.before = (route) => (phone.session?.playerId === 'player-2' ? undefined : before(route, null));
    }

    it('brings everything along when the old player is gone', async () => {
      const phone = await gone();
      newChair(phone, 'somebody');
      expect(await phone.game.join('player-2', 'import', keep(phone, 'kid'))).toEqual({ refused: false });
      expect(phone.player).toMatchObject({ id: 'player-2', guest: false });
      expect(phone.player.stats.meters).toBeCloseTo(500, 5);
      expect(phone.server.state.stats.meters).toBeCloseTo(500, 5);
      phone.walk(50);
      await phone.time.pass(HOUR);
      expect(phone.agrees).toBe(true);
    });

    it('does not give the friends of a sister away: her game is with the family', async () => {
      const phone = await gone();
      newChair(phone, 'player-1');
      expect(await phone.game.join('player-2', 'import', keep(phone, 'kid'))).toEqual({ refused: false });
      expect(phone.player.id).toBe('player-2');
      expect(phone.player.stats.meters).toBe(0);
      expect(phone.server.count('POST /v1/player/import')).toBe(0);
      expect(phone.local.items.has(LEFT_KEY)).toBe(false);
    });

    it('does it after the next start as well, when the network broke in between', async () => {
      const phone = await gone();
      newChair(phone);
      const joining = phone.game.join('player-2', 'import', async () => {
        await keep(phone, 'kid')();
        phone.server.online = false;
      });
      await expect(joining).rejects.toMatchObject({ code: 'offline' });
      await phone.restart();
      // the game is there meanwhile
      expect(phone.store.phase).toBe('playing');
      phone.walk(100);
      await phone.game.settle();
      phone.server.online = true;
      phone.game.sendSoon(0);
      await phone.time.pass(10);
      expect(phone.player.id).toBe('player-2');
      expect(phone.player.stats.meters).toBeCloseTo(600, 5);
      expect(phone.server.state.stats.meters).toBeCloseTo(600, 5);
    });

    it('waits on the phone when a grown-up signs in with another address instead', async () => {
      const phone = await gone();
      newChair(phone);
      expect(await phone.game.join('player-2', 'load', keep(phone))).toEqual({ refused: true });
      expect(phone.player.stats.meters).toBe(0);
      phone.session = null;
      await phone.store.forget();
      expect(phone.store).toMatchObject({ phase: 'playing', sync: 'guest' });
      expect(phone.player.guest).toBe(true);
      expect(phone.player.stats.meters).toBeCloseTo(500, 5);
      // it makes its own days again
      expect(phone.player.seeds[today(phone)]).toBeDefined();
    });
  });
});

describe('what a phone may not decide', () => {
  it('refuses commands of the server', async () => {
    const phone = await guest();
    expect(
      phone.run({ type: 'sys.grant', grants: [{ type: 'buttons', amount: 1_000 }], reason: 'please' }),
    ).toMatchObject({ ok: false, error: 'forbidden' });
    phone.testing = { sandbox: false };
    expect(phone.run({ type: 'sys.grant', grants: [{ type: 'buttons', amount: 1_000 }], reason: 'test' }).ok).toBe(
      true,
    );
  });

  it('keeps test commands away from families', async () => {
    const phone = new Phone();
    await phone.signIn();
    phone.testing = { sandbox: true };
    expect(
      phone.run({ type: 'sys.grant', grants: [{ type: 'buttons', amount: 1_000 }], reason: 'test' }),
    ).toMatchObject({ ok: false, error: 'forbidden' });
  });

  it('never believes that a child is a grown-up', async () => {
    const phone = new Phone();
    phone.server.parent = false;
    await phone.signIn('kid');
    const command = { type: 'safety.update', patch: { dailyMinutes: 0 } } as const;
    expect(phone.run(command, { parent: true })).toMatchObject({ ok: false, error: 'parentOnly' });
    phone.session = { playerId: 'player-1', role: 'adult' };
    expect(phone.run(command, { parent: true }).ok).toBe(true);
    // money has its own route, because it belongs to the whole family
    expect(phone.run({ type: 'safety.update', patch: { purchases: 'on' } }, { parent: true })).toMatchObject({
      ok: false,
      error: 'forbidden',
    });
  });
});
