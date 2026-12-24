/** The family account on this phone. Signing in never costs progress: see Game.join for what happens to the player. */
import type { ApprovalInfo, FamilyInfo, MeResponse, SessionInfo } from '@game/core';
import { newProfile } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { LocalStorage, NetService } from '../../contracts/services.ts';
import { NetError } from '../../contracts/services.ts';
import type { SessionStore } from '../../contracts/state.ts';
import type { Attestation } from '../../services/net/attestation.ts';
import type { SessionVault } from '../../services/session-vault.ts';
import type { Game } from '../game/types.ts';

const ME = 'me';

export interface SessionDeps {
  net(): NetService;
  local(): LocalStorage;
  deviceId(): Promise<string>;
  vault: SessionVault;
  attestation: Attestation;
  game: Game;
  /** Language of this phone, for the mails to the grown-up. */
  locale(): string;
}
export interface Session {
  store: StoreApi<SessionStore>;
  /** What was known last time. Works without network. */
  open(): Promise<void>;
  refreshApprovals(): Promise<void>;
  /** The server does not accept the session any more. */
  expired(): void;
}

type Known = Pick<SessionStore, 'family' | 'friendCode' | 'emailVerified' | 'deleteAfter'>;
const NOBODY: Omit<SessionStore, 'register' | 'login' | 'pair' | 'refresh' | 'logout'> = {
  status: 'guest',
  problem: null,
  role: null,
  playerId: null,
  family: null,
  friendCode: null,
  emailVerified: false,
  deleteAfter: null,
  approvals: [],
};

export function createSession({ net, local, deviceId, vault, attestation, game, locale }: SessionDeps): Session {
  function show(info: SessionInfo): void {
    store.setState({ status: 'signedIn', problem: null, role: info.role, playerId: info.playerId });
  }

  /** From a fresh session of the server to a player on this phone. */
  async function enter(info: SessionInfo, how: 'import' | 'load'): Promise<void> {
    let refused = false;
    try {
      ({ refused } = await game.join(info.playerId, how, () => vault.save(info)));
    } catch (error) {
      // no network in this moment: the player arrives later by itself
      if (!(error instanceof NetError) || (error.status > 0 && error.status < 500)) throw error;
    } finally {
      if (vault.current()) show(info);
    }
    if (refused) store.setState({ problem: 'importRefused' });
    await refresh().catch(() => undefined);
  }

  /** What the server wants to see from a phone before it opens an account or a session. */
  async function introduce(): Promise<{
    deviceId: string;
    work?: NonNullable<Awaited<ReturnType<Attestation['work']>>>;
  }> {
    // a phone that cannot prove anything still gets in with a little work
    await attestation.attest().catch((error: unknown) => {
      if (error instanceof NetError && error.status === 0) throw error;
    });
    const work = await attestation.work();
    return { deviceId: await deviceId(), ...(work ? { work } : {}) };
  }

  async function refreshApprovals(): Promise<void> {
    if (vault.current()?.role !== 'adult') return;
    const approvals: ApprovalInfo[] = await net().call('GET /v1/approvals');
    store.setState({ approvals });
  }

  async function refresh(): Promise<void> {
    const mine = vault.current();
    if (!mine) return;
    let reply: MeResponse;
    try {
      reply = await net().call('GET /v1/me');
    } catch (error) {
      if (error instanceof NetError && error.code === 'suspended') store.setState({ problem: 'suspended' });
      throw error;
    }
    if (vault.current() !== mine) return;
    const family: FamilyInfo = reply.family;
    const known: Known = {
      family,
      friendCode: reply.friendCode,
      emailVerified: reply.emailVerified,
      deleteAfter: reply.deleteAfter ?? null,
    };
    const { problem } = store.getState();
    store.setState({ ...known, problem: problem === 'importRefused' ? problem : null });
    await local().set(ME, known);
    if (reply.pendingApprovals > 0) await refreshApprovals();
    else store.setState({ approvals: [] });
  }

  const store = createStore<SessionStore>()(() => ({
    ...NOBODY,
    async register(input) {
      const { phase, player } = game.store.getState();
      const { nickname, avatar } = phase === 'playing' ? player.profile : newProfile();
      const visitor = await introduce();
      const body = { ...input, ...visitor, nickname, avatar, locale: locale(), acceptTerms: true as const };
      await enter(await net().call('POST /v1/auth/register', { body }), 'import');
    },
    async login({ email, password }) {
      const visitor = await introduce();
      await enter(await net().call('POST /v1/auth/login', { body: { email, password, ...visitor } }), 'load');
    },
    async pair(code) {
      const { deviceId: id } = await introduce();
      await enter(await net().call('POST /v1/auth/pair', { body: { code, deviceId: id } }), 'import');
    },
    refresh,
    async logout() {
      // whatever is still waiting belongs to the family and goes to the server first
      if (!store.getState().problem) await game.store.getState().syncNow();
      await net()
        .call('POST /v1/auth/logout')
        .catch(() => undefined);
      await vault.clear();
      await local().remove(ME);
      store.setState(NOBODY);
      await game.store.getState().forget();
    },
  }));

  return {
    store,
    refreshApprovals,
    async open() {
      const info = vault.current();
      if (!info) return;
      show(info);
      const known = await local().get<Known>(ME);
      if (known) store.setState(known);
    },
    expired() {
      if (vault.current()) store.setState({ problem: 'expired' });
    },
  };
}
