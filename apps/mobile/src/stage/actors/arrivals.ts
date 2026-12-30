/**
 * Who has really come. `director.ready()` only says that the curtain may open: on a slow phone it opens after some seconds, whatever is
 * missing, and then a question would stand there about somebody who has not come yet. Pure: no React and no engine.
 */
import { createStore } from 'zustand/vanilla';

export interface Arrivals {
  /** Everybody belongs to one build of the stage: the next one begins with nobody. */
  visit: number;
  names: ReadonlySet<string>;
}
/** The keeper's name in the cast. */
export const KEEPER = 'keeper';
type Named = { key: string; speciesId: string };

/** The same friend after its Glow-Up is somebody else: another model has to come. */
export const nameOf = (creature: Named | null | undefined): string =>
  creature ? `${creature.key}:${creature.speciesId}` : KEEPER;

export const createArrivals = () => {
  const store = createStore<Arrivals>(() => ({ visit: -1, names: new Set() }));
  return {
    store,
    /** Stays true when it leaves again: whoever has said goodbye is not missing. */
    arrived(name: string, visit: number): void {
      const { visit: known, names } = store.getState();
      if (known === visit && names.has(name)) return;
      store.setState({ visit, names: new Set(known === visit ? [...names, name] : [name]) });
    },
    hasOneOf(names: readonly string[], visit: number): boolean {
      const now = store.getState();
      return now.visit === visit && names.some((name) => now.names.has(name));
    },
  };
};
export const arrivals = createArrivals();
