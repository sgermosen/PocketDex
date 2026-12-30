/**
 * The parcel in somebody's hands. It outlives the sheet: the server hands over what is inside at the first shake, so whoever closes
 * the sheet then finds the loose paper again later. Nothing that somebody has sent stays unseen.
 */
import type { GiftInfo } from '@game/core';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../../contracts/services.ts';
import type { Opening } from './gifts.ts';
import { opening } from './gifts.ts';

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

export function createHands(open: (id: string) => Promise<unknown>) {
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

  function putAway(id: string): void {
    change(id, ({ away }) => ({ parcel: null, state: 'closed', error: null, away: new Set(away).add(id) }));
  }

  return {
    store,
    putAway,
    /** The first shake asks the server, so that nobody has to wait after the second one. */
    shake(playerId: string, parcel: GiftInfo): void {
      const before = handsOf(store.getState(), playerId);
      const same = before.parcel?.id === parcel.id;
      const state = same ? before.state : 'closed';
      store.setState({ ...before, parcel, state: opening(state, 'shake'), error: null });
      if (state === 'closed') void ask(parcel.id);
    },
  };
}
