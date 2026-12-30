/**
 * The engine hears of a new material on another road than the one on which its views arrive, and the views can be quicker. A view that asks
 * for a material before the engine knows it stays grey on the iPhone and stops the whole app on Android. So a name is handed out only
 * after the engine has answered. No React and no engine in here.
 */
import type { Unsubscribe } from '../../contracts/services.ts';

export interface Pupil<Look> {
  learn(looks: Readonly<Record<string, Look>>): void;
  /** Resolves when everything that was taught before has arrived. */
  heard(): Promise<void>;
}

export function createLessons<Look>(pupil: Pupil<Look>) {
  const taught = new Set<string>();
  const known = new Set<string>();
  const listeners = new Set<() => void>();
  return {
    /** May be called again and again: every name is taught once. */
    teach(looks: Readonly<Record<string, Look>>): void {
      const fresh = Object.entries(looks).filter(([name]) => !taught.has(name));
      if (fresh.length === 0) return;
      for (const [name] of fresh) taught.add(name);
      pupil.learn(Object.fromEntries(fresh));
      void pupil.heard().then(() => {
        for (const [name] of fresh) known.add(name);
        for (const listener of [...listeners]) listener();
      });
    },
    knows: (name: string): boolean => known.has(name),
    onLearned(listener: () => void): Unsubscribe {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
