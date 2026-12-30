import type { MeResponse, SessionInfo } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { NetError } from '../src/contracts/services.ts';
import type { Attestation } from '../src/services/net/attestation.ts';
import { createSessionVault } from '../src/services/session-vault.ts';
import { HELD_PARCEL, SECURE } from '../src/services/shared/keys.ts';
import type { Session } from '../src/state/session/store.ts';
import { createSession } from '../src/state/session/store.ts';
import { MemorySecure } from './support/memory.ts';
import { Phone } from './support/phone.ts';

const INFO: SessionInfo = { token: 'token', secret: 'secret', playerId: 'player-1', role: 'adult', expiresAt: 0 };
const family = { id: 'family-1', name: 'Our family', members: [], blocked: [] };

describe('the family account', () => {
  let phone: Phone;
  let secure: MemorySecure;
  let session: Session;
  let vault: ReturnType<typeof createSessionVault>;
  let work: Awaited<ReturnType<Attestation['work']>>;
  let pendingApprovals = 0;
  /** What only the server knows about this account. */
  let more: Partial<MeResponse> = {};

  const open = async (): Promise<void> => {
    vault = createSessionVault(() => secure);
    await vault.load();
    phone.session = vault.current();
    session = createSession({
      net: () => phone.server.net,
      local: () => phone.local,
      deviceId: async () => 'device-1',
      vault: {
        ...vault,
        async save(next) {
          await vault.save(next);
          phone.session = { playerId: next.playerId, role: next.role };
        },
        async clear() {
          await vault.clear();
          phone.session = null;
        },
      },
      attestation: { attest: async () => 'basic', work: async () => work },
      game: phone.game,
      locale: () => 'es-MX',
    });
    await session.open();
  };
  const bodyOf = (route: string): Record<string, unknown> =>
    phone.server.requests.find((r) => r.route === route)!.body as Record<string, unknown>;

  beforeEach(async () => {
    phone = new Phone();
    secure = new MemorySecure();
    work = { challenge: 'c', answer: 'a' };
    pendingApprovals = 0;
    more = {};
    const { routes } = phone.server;
    routes['POST /v1/auth/register'] = () => INFO;
    routes['POST /v1/auth/login'] = () => INFO;
    routes['POST /v1/auth/pair'] = () => ({ ...INFO, role: 'kid' });
    routes['POST /v1/auth/logout'] = () => ({ ok: true });
    routes['GET /v1/me'] = () => ({
      playerId: 'player-1',
      role: 'adult',
      family,
      friendCode: 'FERN',
      emailVerified: false,
      pendingApprovals,
      ...more,
    });
    routes['GET /v1/approvals'] = () => [{ id: 'approval-1' }];
    await open();
    await phone.game.open('es');
  });

  it('takes a guest with name, looks and progress into a new account', async () => {
    phone.store.startGuest({ ageBand: 'adult' });
    const { nickname, avatar } = phone.player.profile;
    phone.run({ type: 'outing.start', together: true });
    phone.walk(300);
    await session.store
      .getState()
      .register({ email: 'parent@example.com', password: 'a long password', birthYear: 1985 });
    expect(bodyOf('POST /v1/auth/register')).toEqual({
      email: 'parent@example.com',
      password: 'a long password',
      birthYear: 1985,
      nickname,
      avatar,
      locale: 'es-MX',
      acceptTerms: true,
      deviceId: 'device-1',
      work: { challenge: 'c', answer: 'a' },
    });
    expect(session.store.getState()).toMatchObject({
      status: 'signedIn',
      role: 'adult',
      playerId: 'player-1',
      family,
      friendCode: 'FERN',
      problem: null,
    });
    expect(phone.player.id).toBe('player-1');
    expect(phone.player.stats.meters).toBeCloseTo(300, 5);
  });

  it('knows the family again after a restart without network', async () => {
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    phone.server.online = false;
    await open();
    expect(session.store.getState()).toMatchObject({ status: 'signedIn', family, friendCode: 'FERN' });
  });

  it('stays signed in when the network breaks while the player is loading', async () => {
    phone.server.before = (route) => {
      if (route !== 'POST /v1/auth/login') throw new NetError('offline', '');
    };
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    expect(session.store.getState().status).toBe('signedIn');
    phone.server.before = () => undefined;
    await phone.time.pass(20_000);
    expect(phone.player.id).toBe('player-1');
  });

  it('says why somebody cannot get in', async () => {
    phone.server.routes['POST /v1/auth/login'] = () => {
      throw new NetError('wrongLogin', '', 401);
    };
    await expect(
      session.store.getState().login({ email: 'parent@example.com', password: 'wrong' }),
    ).rejects.toMatchObject({ code: 'wrongLogin' });
    expect(session.store.getState().status).toBe('guest');
    expect(secure.items.has(SECURE.session)).toBe(false);
  });

  it('fetches the questions of the children only when there are some', async () => {
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    expect(phone.server.count('GET /v1/approvals')).toBe(0);
    pendingApprovals = 1;
    await session.store.getState().refresh();
    expect(session.store.getState().approvals).toHaveLength(1);
  });

  it('believes the newest answer, also when an older one comes in after it', async () => {
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    let answer = (): void => undefined;
    phone.server.before = () =>
      new Promise((done) => {
        answer = done;
      });
    const old = session.store.getState().refresh();
    phone.server.before = () => undefined;
    // the link of the letter was opened in between
    more = { emailVerified: true };
    await session.store.getState().refresh();
    expect(session.store.getState().emailVerified).toBe(true);
    more = { emailVerified: false };
    answer();
    await old;
    expect(session.store.getState().emailVerified).toBe(true);
  });

  it('never asks for approvals on the phone of a child', async () => {
    await session.store.getState().pair('ABCD-EFGH');
    pendingApprovals = 1;
    await session.refreshApprovals();
    expect(session.store.getState().role).toBe('kid');
    expect(phone.server.count('GET /v1/approvals')).toBe(0);
  });

  it('sends everything and then leaves nothing behind when somebody signs out', async () => {
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.local.set(HELD_PARCEL, { owner: 'player-1', parcel: { from: { nickname: 'Kind Kite' } } });
    await session.store.getState().logout();
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(session.store.getState()).toMatchObject({ status: 'guest', family: null, playerId: null });
    expect(phone.store.phase).toBe('new');
    expect(secure.items.has(SECURE.session)).toBe(false);
    expect(phone.local.items.size).toBe(0);
  });

  it('goes on saying that the game of a guest could not move in, and loses nothing of the new one', async () => {
    phone.store.startGuest({ ageBand: 'adult' });
    phone.server.routes['POST /v1/player/import'] = () => {
      throw new NetError('importRefused', '', 409);
    };
    await session.store.getState().register({ email: 'parent@example.com', password: 'a long one', birthYear: 1985 });
    expect(session.store.getState().problem).toBe('importRefused');
    await session.store.getState().refresh();
    expect(session.store.getState().problem).toBe('importRefused');
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await session.store.getState().logout();
    expect(phone.server.state.flags.onboarded).toBe(1);
  });

  it('knows after one refresh that the account is paused, and after another one that the pause is over', async () => {
    pendingApprovals = 1;
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    expect(session.store.getState().approvals).toHaveLength(1);
    more = { suspended: true };
    await session.store.getState().refresh();
    expect(session.store.getState()).toMatchObject({ status: 'signedIn', problem: 'suspended', family, approvals: [] });
    // the server would refuse to say anything about them
    expect(phone.server.count('GET /v1/approvals')).toBe(1);
    more = {};
    await session.store.getState().refresh();
    expect(session.store.getState().problem).toBeNull();
    expect(session.store.getState().approvals).toHaveLength(1);
  });

  it('says why nothing works to somebody who signs in during a pause', async () => {
    more = { suspended: true, email: 'parent@example.com' };
    phone.server.routes['GET /v1/player'] = () => {
      throw new NetError('suspended', '', 403);
    };
    await expect(
      session.store.getState().login({ email: 'parent@example.com', password: 'a long password' }),
    ).rejects.toMatchObject({ code: 'suspended' });
    // signed in all the same: export and deletion still work
    expect(session.store.getState()).toMatchObject({
      status: 'signedIn',
      problem: 'suspended',
      family,
      email: 'parent@example.com',
    });
  });

  describe('the address and the limit that waits', () => {
    const nextCap = { cents: 2_000, at: Date.parse('2026-10-15T14:00:00Z') };
    const nothing = { email: null, nextCap: null };

    beforeEach(async () => {
      expect(session.store.getState()).toMatchObject(nothing);
      more = { email: 'parent@example.com', nextCap };
      await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    });

    it('are there while the server says so', async () => {
      expect(session.store.getState()).toMatchObject({ email: 'parent@example.com', nextCap });
      more = { email: 'parent@example.com' };
      await session.store.getState().refresh();
      expect(session.store.getState()).toMatchObject({ email: 'parent@example.com', nextCap: null });
      await session.store.getState().logout();
      expect(session.store.getState()).toMatchObject(nothing);
    });

    it('are never kept on the phone', async () => {
      await phone.time.pass(60_000);
      for (const { items } of [phone.local, secure])
        expect([...items].flat().join()).not.toMatch(/parent@example\.com|nextCap|2000/);
      phone.server.online = false;
      await open();
      expect(session.store.getState()).toMatchObject({ status: 'signedIn', family, ...nothing });
    });

    it('are not shown to the next one who signs in here', async () => {
      session.expired();
      phone.server.before = (route) => {
        if (route !== 'POST /v1/auth/pair') throw new NetError('offline', '');
      };
      await session.store.getState().pair('ABCD-EFGH');
      expect(session.store.getState()).toMatchObject({ role: 'kid', ...nothing });
    });
  });

  it('keeps the progress when the server has forgotten the session', async () => {
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    session.expired();
    expect(session.store.getState()).toMatchObject({ status: 'signedIn', problem: 'expired' });
    expect(phone.store.phase).toBe('playing');
  });

  describe('playing on without the account', () => {
    /** Signed in, a walk that the server has never heard of, and then nobody knows this phone any more. */
    async function goneAfterAWalk(): Promise<void> {
      await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
      phone.run({ type: 'outing.start', together: true });
      phone.walk(200);
      phone.server.before = () => {
        throw new NetError('session', '', 401);
      };
      session.expired();
    }

    it('makes a guest of this phone, with everything, and forgets the session', async () => {
      await goneAfterAWalk();
      await session.store.getState().playOn();
      expect(session.store.getState()).toMatchObject({ status: 'guest', role: null, playerId: null, family: null });
      expect(session.store.getState().problem).toBeNull();
      expect(phone.store.sync).toBe('guest');
      expect(phone.player.guest).toBe(true);
      expect(phone.player.stats.meters).toBeCloseTo(200, 5);
      expect(secure.items.size).toBe(0);
      expect(vault.current()).toBeNull();
      const { length } = phone.server.requests;
      await open();
      await phone.time.pass(60 * 60_000);
      expect(session.store.getState().status).toBe('guest');
      expect(phone.server.requests).toHaveLength(length);
    });

    it('is refused as long as the account knows this phone, and for somebody who has none', async () => {
      await expect(session.store.getState().playOn()).rejects.toThrow('still belongs');
      await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
      const before = phone.player;
      await expect(session.store.getState().playOn()).rejects.toThrow('still belongs');
      expect(session.store.getState()).toMatchObject({ status: 'signedIn', playerId: 'player-1' });
      expect(phone.player).toBe(before);
    });

    it('never happens by itself, however long the session is over', async () => {
      await goneAfterAWalk();
      await phone.time.pass(3 * 24 * 60 * 60_000);
      await open();
      expect(session.store.getState()).toMatchObject({ status: 'signedIn', playerId: 'player-1' });
      expect(phone.player.guest).toBe(false);
    });

    it('is finished with the same button when the app was closed in the middle of it', async () => {
      await goneAfterAWalk();
      secure.remove = async () => {
        throw new Error('The app was closed');
      };
      await expect(session.store.getState().playOn()).rejects.toThrow('The app was closed');
      Reflect.deleteProperty(secure, 'remove');
      await phone.restart();
      await open();
      // the game goes on already, and the next answer of the server brings the button back
      expect(phone.player).toMatchObject({ guest: true });
      expect(phone.player.stats.meters).toBeCloseTo(200, 5);
      session.expired();
      await session.store.getState().playOn();
      expect(session.store.getState()).toMatchObject({ status: 'guest', problem: null, family: null });
      expect(secure.items.size).toBe(0);
      expect(phone.player.stats.meters).toBeCloseTo(200, 5);
    });

    it('leaves no name of the family behind, also when the app was closed right before the last step', async () => {
      await goneAfterAWalk();
      await phone.local.set(HELD_PARCEL, { owner: 'player-1', parcel: { from: { nickname: 'Kind Kite' } } });
      phone.local.remove = async () => {
        throw new Error('The app was closed');
      };
      await expect(session.store.getState().playOn()).rejects.toThrow('The app was closed');
      Reflect.deleteProperty(phone.local, 'remove');
      expect(phone.local.items.get('me')).toContain('Our family');
      await open();
      expect(session.store.getState().status).toBe('guest');
      for (const key of ['me', HELD_PARCEL]) expect(phone.local.items.has(key), key).toBe(false);
    });

    it('stays possible when the phone could not write it down', async () => {
      await goneAfterAWalk();
      phone.local.set = async () => {
        throw new Error('The phone is full');
      };
      await expect(session.store.getState().playOn()).rejects.toThrow('The phone is full');
      expect(session.store.getState()).toMatchObject({ status: 'signedIn', problem: 'expired' });
      expect(secure.items.size).toBeGreaterThan(0);
      Reflect.deleteProperty(phone.local, 'set');
      await session.store.getState().playOn();
      expect(session.store.getState().status).toBe('guest');
      expect(phone.player.stats.meters).toBeCloseTo(200, 5);
    });
  });
});
