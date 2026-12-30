import type { LocalStorage } from '../../contracts/services.ts';
import { createListeners } from './listeners.ts';

/**
 * A phone that is full keeps nothing any more, and says so only to whoever writes. Told after every refusal, with the number of times in a row that
 * this thing was refused: whoever has something to throw away does it at the first one, and the family hears of the second.
 */
export const noRoom = createListeners<[times: number]>();

export function watched(local: LocalStorage): LocalStorage {
  const refused = new Map<string, number>();
  return {
    get: (key) => local.get(key),
    remove: (key) => local.remove(key),
    async set(key, value) {
      try {
        await local.set(key, value);
      } catch (error) {
        const times = (refused.get(key) ?? 0) + 1;
        refused.set(key, times);
        noRoom.emit(times);
        throw error;
      }
      refused.delete(key);
    },
  };
}
