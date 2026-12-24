import type { Unsubscribe } from '../../contracts/services.ts';

export interface Listeners<A extends unknown[]> {
  add(listener: (...args: A) => void): Unsubscribe;
  emit(...args: A): void;
  readonly size: number;
}

/** A list of callbacks. One that throws never stops the others. */
export function createListeners<A extends unknown[]>(): Listeners<A> {
  const all = new Set<(...args: A) => void>();
  return {
    add(listener) {
      // the same function may be added twice and must then be removed twice
      const entry = (...args: A): void => listener(...args);
      all.add(entry);
      return () => {
        all.delete(entry);
      };
    },
    emit(...args) {
      for (const listener of [...all]) {
        try {
          listener(...args);
        } catch (error) {
          console.error('A listener failed', error);
        }
      }
    },
    get size() {
      return all.size;
    },
  };
}
