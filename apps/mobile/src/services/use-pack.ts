/** How much of the models and stickers of a globe or a festival is on this phone. */
import { useSyncExternalStore } from 'react';
import { services } from './index.ts';

/** A number and never the object: `pack()` makes a new one every time, and React would never come to rest. */
export function shareOf({ state, progress }: ReturnType<typeof services.assets.pack>): number {
  if (state === 'ready') return 1;
  return state === 'missing' ? -1 : Math.min(0.99, Math.max(0, progress));
}

/** 1 = everything is there, 0 to 0.99 = it is on its way, -1 = missing. `id` is a globe or a festival: `species.eventId ?? species.realm`. */
export const usePack = (id: string): number =>
  useSyncExternalStore(
    (listener) => services.assets.onChange(listener),
    () => shareOf(services.assets.pack(id)),
  );
