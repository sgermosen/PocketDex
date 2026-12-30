/** The family account on this phone. Signing in never costs progress: see Game.join for what happens to the player. */
import type { ApprovalInfo, SessionInfo } from '@game/core';
import { newProfile } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { LocalStorage, NetService } from '../../contracts/services.ts';
import { NetError } from '../../contracts/services.ts';
import type { SessionStore } from '../../contracts/state.ts';
import type { Attestation } from '../../services/net/attestation.ts';
import type { SessionVault } from '../../services/session-vault.ts';
import { HELD_PARCEL } from '../../services/shared/keys.ts';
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
  /** The game of this phone did not move into the account. */
  importRefused(): void;
  /** The server does not accept the session any more. */
  expired(): void;
}

/** What the phone keeps for a start without network. The address is not among it: whoever finds the phone finds none. */
type Known = Pick<SessionStore, 'family' | 'friendCode' | 'emailVerified' | 'deleteAfter'>;
const NOBODY: Omit<SessionStore, 'register' | 'login' | 'pair' | 'refresh' | 'logout' | 'playOn'> = {
  status: 'guest',
  problem: null,
  role: null,
  playerId: null,
  family: null,
  friendCode: null,
  emailVerified: false,
  email: null,
  nextCap: null,
  deleteAfter: null,
  approvals: [],
};

export function createSession({ net, local, deviceId, vault, attestation, game, locale }: SessionDeps): Session {
  /** No name of a family or of its friends stays behind on a phone that has left it. */
  async function forgetNames(): Promise<void> {
    for (const key of [ME, HELD_PARCEL]) await local().remove(key);
  }

  function show({ role, playerId }: SessionInfo): void {
    // on this phone somebody else may have been signed in before
    store.setState({ status: 'signedIn', problem: null, role, playerId, email: null, nextCap: null });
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
      if (vault.current()) {
        show(info);
        if (refused) store.setState({ problem: 'importRefused' });
        // also when the player may not come in: only this answer says that the account is paused
        await refresh().catch(() => undefined);
      }
    }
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

  /** Counts the questions, and which of them was answered last. */
  let [questions, answered] = [0, 0];
  async function refresh(): Promise<void> {
    const mine = vault.current();
    if (!mine) return;
    const question = ++questions;
    const reply = await net().call('GET /v1/me');
    // on a slow network an older question may be answered last, and it does not know yet that the address is confirmed
    if (vault.current() !== mine || question < answered) return;
    answered = question;
    const known: Known = {
      family: reply.family,
      friendCode: reply.friendCode,
      emailVerified: reply.emailVerified,
      deleteAfter: reply.deleteAfter ?? null,
    };
    const { problem } = store.getState();
    store.setState({
      ...known,
      email: reply.email ?? null,
      nextCap: reply.nextCap ?? null,
      problem: reply.suspended ? 'suspended' : problem === 'importRefused' ? problem : null,
    });
    await local().set(ME, known);
    // nobody can answer questions during a pause
    if (reply.pendingApprovals > 0 && !reply.suspended) await refreshApprovals();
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
      // whatever is still waiting belongs to the family and goes to the server first, if it still listens
      const { problem } = store.getState();
      if (problem !== 'expired' && problem !== 'suspended') await game.store.getState().syncNow();
      await net()
        .call('POST /v1/auth/logout')
        .catch(() => undefined);
      await vault.clear();
      await forgetNames();
      store.setState(NOBODY);
      await game.store.getState().forget();
    },
    async playOn() {
      // as long as the family still knows this phone, only signing out leads away from it
      if (store.getState().problem !== 'expired') throw new Error('This phone still belongs to an account');
      await game.playOn(async () => {
        await vault.clear();
        await forgetNames();
        store.setState(NOBODY);
      });
    },
  }));

  return {
    store,
    refreshApprovals,
    async open() {
      const info = vault.current();
      // the app may have been closed between the two halves of signing out
      if (!info) return forgetNames();
      show(info);
      const known = await local().get<Known>(ME);
      if (known) store.setState(known);
    },
    importRefused() {
      if (vault.current()) store.setState({ problem: 'importRefused' });
    },
    expired() {
      if (vault.current()) store.setState({ problem: 'expired' });
    },
  };
}
