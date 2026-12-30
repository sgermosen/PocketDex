/** Leads a grown-up on who had to look for our letter in another app. No React: everything comes from outside. */
import { MINUTE } from '@game/core';
import type { SessionStore } from '../../contracts/state.ts';

/** Later than this it is another evening, and nobody shall be asked in the middle of a walk. */
const PATIENCE_MS = 30 * MINUTE;

export interface WayBackDeps {
  follow(listener: (session: Pick<SessionStore, 'emailVerified' | 'role'>) => void): () => void;
  now(): number;
  /** Is a page of the grown-ups open? Then the next one comes by itself. The time says nothing: a wrong clock is corrected in the middle of a page. */
  inside(): boolean;
  lead(): void;
}
export interface WayBack {
  /** From now on somebody may be reading it. */
  wait(): void;
}

/**
 * The rooms of the grown-ups close when nobody is here for a minute, and a letter takes longer than that. Whoever comes back has done
 * everything right and would stand on the globe without a way in sight. So the way comes to them.
 */
export function createWayBack({ follow, now, inside, lead }: WayBackDeps): WayBack {
  let until = 0;
  let stop: (() => void) | null = null;
  return {
    wait() {
      until = now() + PATIENCE_MS;
      stop ??= follow(({ emailVerified, role }) => {
        // the server calls every child confirmed: it has no address that could be wrong
        if (!emailVerified || role !== 'adult') return;
        stop?.();
        stop = null;
        if (now() < until && !inside()) lead();
      });
    },
  };
}
