/**
 * Something that lies on the server and is looked at here: friends, parcels, trades. What was there stays visible while it loads again.
 * It belongs to one player: with somebody else on this phone it is gone. Screens take the hook in use-loaded.ts.
 */
import type { ServerMessage } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import { NetError } from '../contracts/services.ts';

export interface Loaded<T> {
  value: T;
  /**
   * loading = nothing is known yet, or somebody tries again after a problem. A list that loads again by itself stays 'ready'.
   * problem = the newest answer was a no. What was there before is still in `value`.
   */
  state: 'loading' | 'ready' | 'problem';
  error: unknown;
}

interface Shelf<T> {
  owner: string | null;
  seen: Loaded<T>;
}
export interface LoadedSource<T> {
  shelf: StoreApi<Shelf<T>>;
  /** What this player may see. A guest has nothing on the server. */
  look(shelf: Shelf<T>, playerId: string | null): Loaded<T>;
  /** Never rejects. Ends when the shelf has the answer to the newest question, also when somebody else has asked it meanwhile. */
  load(playerId: string | null, how?: { again: boolean }): Promise<void>;
}

export function createLoaded<T>(nothing: T, ask: () => Promise<T>): LoadedSource<T> {
  const empty: Loaded<T> = { value: nothing, state: 'ready', error: null };
  const unknown: Loaded<T> = { value: nothing, state: 'loading', error: null };
  const shelf = createStore<Shelf<T>>(() => ({ owner: null, seen: empty }));
  /** Answers may overtake each other: only the one to the newest question counts. */
  let newest = 0;
  let last: Promise<void> = Promise.resolve();

  const look: LoadedSource<T>['look'] = ({ owner, seen }, playerId) =>
    playerId === null ? empty : owner === playerId ? seen : unknown;

  return {
    shelf,
    look,
    load(owner, { again } = { again: false }) {
      const mine = ++newest;
      const before = look(shelf.getState(), owner);
      shelf.setState({ owner, seen: again && before.state === 'problem' ? { ...before, state: 'loading' } : before });
      const answer = async (): Promise<void> => {
        const seen = await ask().then(
          (value): Loaded<T> => ({ value, state: 'ready', error: null }),
          // a server that is older than this app does not know the list yet
          (error: unknown): Loaded<T> => (unheardOf(error) ? empty : { value: before.value, state: 'problem', error }),
        );
        if (mine !== newest) return last;
        shelf.setState({ seen });
      };
      last = owner === null ? Promise.resolve() : answer();
      return last;
    },
  };
}

const unheardOf = (error: unknown): boolean =>
  error instanceof NetError && error.code === 'notFound' && error.status === 404;

/** What a list is about. The server uses the same words. */
export type Topic = Extract<ServerMessage, { t: 'notify' }>['topic'];

/** 'state' comes whenever the live line has opened again: something may have happened while it was closed, and nobody repeats what. */
export const isNews = (message: ServerMessage, topic: Topic): boolean =>
  message.t === 'notify' && (message.topic === topic || message.topic === 'state');
