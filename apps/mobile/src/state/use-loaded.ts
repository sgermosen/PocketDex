/** A list of the server on a screen. Not in index.ts, because it knows which screen is in front, and nav/ knows the stores. */
import type { ServerMessage } from '@game/core';
import { useCallback, useEffect } from 'react';
import { useStore } from 'zustand';
import { useInFront } from '../nav/index.ts';
import { services } from '../services/index.ts';
import { watchForeground } from './foreground.ts';
import { useSession } from './index.ts';
import type { Loaded, LoadedSource } from './loaded.ts';

type Topic = Extract<ServerMessage, { t: 'notify' }>['topic'];

/**
 * Loads when the screen opens or comes to the front again, when the app or the connection comes back, and when the server
 * says that something with this topic has changed.
 *
 *   const parcels = createLoaded<readonly GiftInfo[]>([], () => services.net.call('GET /v1/gifts'));
 *   const { value, state, error, again } = useLoaded(parcels, 'gift');
 */
export function useLoaded<T>(source: LoadedSource<T>, topic: Topic): Loaded<T> & { again(): void } {
  const playerId = useSession((s) => s.playerId);
  const inFront = useInFront();
  const seen = useStore(source.shelf, (shelf) => source.look(shelf, playerId));

  useEffect(() => {
    if (!inFront) return;
    const load = (): void => void source.load(playerId);
    load();
    const ends = [
      services.realtime.listen((message) => {
        if (message.t === 'notify' && message.topic === topic) load();
      }),
      services.net.onOnline((online) => {
        if (online) load();
      }),
      watchForeground((back) => {
        if (back) load();
      }),
    ];
    return () => {
      for (const end of ends) end();
    };
  }, [source, topic, playerId, inFront]);

  const again = useCallback(() => void source.load(playerId, { again: true }), [source, playerId]);
  return { ...seen, again };
}
