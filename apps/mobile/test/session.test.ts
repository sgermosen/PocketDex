import type { SessionInfo } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { NetError } from '../src/contracts/services.ts';
import type { Attestation } from '../src/services/net/attestation.ts';
import { createSessionVault } from '../src/services/session-vault.ts';
import { SECURE } from '../src/services/shared/keys.ts';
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
    await session.store.getState().logout();
    expect(phone.server.state.flags.onboarded).toBe(1);
    expect(session.store.getState()).toMatchObject({ status: 'guest', family: null, playerId: null });
    expect(phone.store.phase).toBe('new');
    expect(secure.items.has(SECURE.session)).toBe(false);
    expect(phone.local.items.size).toBe(0);
  });

  it('keeps the progress when the server has forgotten the session', async () => {
    await session.store.getState().login({ email: 'parent@example.com', password: 'a long password' });
    session.expired();
    expect(session.store.getState()).toMatchObject({ status: 'signedIn', problem: 'expired' });
    expect(phone.store.phase).toBe('playing');
  });
});
