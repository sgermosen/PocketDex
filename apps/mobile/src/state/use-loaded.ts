/** A list of the server on a screen. Not in index.ts, because it knows which screen is in front, and nav/ knows the stores. */
import { useCallback, useEffect } from 'react';
import { useStore } from 'zustand';
import { useInFront } from '../nav/index.ts';
import { services } from '../services/index.ts';
import { watchForeground } from './foreground.ts';
import { useSession } from './index.ts';
import type { Loaded, LoadedSource, Topic } from './loaded.ts';
import { isNews } from './loaded.ts';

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
        if (isNews(message, topic)) load();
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
