/**
 * The parcel in somebody's hands. It outlives the sheet, and the app: the server hands over what is inside at the first shake and does not
 * tell of it again, so whoever closes the sheet then finds the loose paper later. Nothing that somebody has sent stays unseen.
 */
import type { GiftInfo } from '@game/core';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../../contracts/services.ts';
import type { Opening } from './gifts.ts';
import { lyingThere, opening } from './gifts.ts';

export interface Hands {
  owner: string | null;
  parcel: GiftInfo | null;
  state: Opening;
  /** Why the paper is closed again. */
  error: unknown;
  /** Opened here, or gone. The list of the server may be older than that. */
  away: ReadonlySet<string>;
}
const EMPTY: Hands = { owner: null, parcel: null, state: 'closed', error: null, away: new Set() };

/** Somebody else on the same phone begins with empty hands. */
export const handsOf = (hands: Hands, playerId: string): Hands =>
  hands.owner === playerId ? hands : { ...EMPTY, owner: playerId };

export interface Kept {
  owner: string;
  parcel: GiftInfo;
}
/** Where the phone keeps it while the app is closed. */
export interface Drawer {
  get(): Promise<Kept | null>;
  set(kept: Kept): Promise<void>;
  remove(): Promise<void>;
}
/** A phone that is full keeps nothing. The parcel can be opened all the same. */
const quietly = (writing: Promise<void>): void => void writing.catch(() => undefined);

export function createHands(open: (id: string) => Promise<unknown>, drawer: Drawer) {
  const store = createStore<Hands>(() => EMPTY);

  const change = (id: string, how: (now: Hands) => Partial<Hands>): void =>
    store.setState((now) => (now.parcel?.id === id ? how(now) : now));

  async function ask(id: string): Promise<void> {
    try {
      await open(id);
      change(id, ({ state }) => ({ state: opening(state, 'answer') }));
    } catch (error) {
      // the friendship has ended in the meantime. Nobody has to hear about it from a parcel
      if (error instanceof NetError && error.code === 'notFound') return putAway(id);
      change(id, ({ state }) => ({ state: opening(state, 'problem'), error }));
    }
  }

  /** Its picture is on the screen: from now on it may be lost with the app. */
  const seen = (): void => quietly(drawer.remove());

  function putAway(id: string): void {
    if (store.getState().parcel?.id !== id) return;
    store.setState(({ away }) => ({ parcel: null, state: 'closed', error: null, away: new Set(away).add(id) }));
    seen();
  }

  return {
    store,
    seen,
    putAway,
    /**
     * Before the first look at the post: what this player had begun to open when the app was closed. The bow is tied again, because to ask the
     * server once more is harmless. From then on `owner` is this player.
     */
    async find(playerId: string): Promise<void> {
      if (store.getState().owner === playerId) return;
      const kept = await drawer.get().catch(() => null);
      if (kept && kept.owner !== playerId) quietly(drawer.remove());
      store.setState((now) => {
        // somebody was quicker and holds another one already
        if (now.owner === playerId) return now;
        const [parcel = null] = kept?.owner === playerId ? lyingThere([kept.parcel], EMPTY.away) : [];
        return { ...EMPTY, owner: playerId, parcel };
      });
    },
    /** The first shake asks the server, so that nobody has to wait after the second one. */
    shake(playerId: string, parcel: GiftInfo): void {
      const before = handsOf(store.getState(), playerId);
      const same = before.parcel?.id === parcel.id;
      const state = same ? before.state : 'closed';
      store.setState({ ...before, parcel, state: opening(state, 'shake'), error: null });
      if (state !== 'closed') return;
      quietly(drawer.set({ owner: playerId, parcel }));
      void ask(parcel.id);
    },
  };
}
