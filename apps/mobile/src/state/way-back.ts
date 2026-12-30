/** Leads a grown-up on who had to look for our letter in another app. No React: everything comes from outside. */
import type { SessionStore } from '../contracts/state.ts';

type Session = Pick<SessionStore, 'emailVerified' | 'role' | 'problem'>;

export interface WayBackDeps {
  follow(listener: (session: Session) => void): () => void;
  /** They have done what the letter was for. Asked only about grown-ups: the server calls every child confirmed, it has no address that could be wrong. */
  done(session: Session): boolean;
  now(): number;
  /** Later than this it is another evening, and nobody shall be asked in the middle of a walk. */
  patienceMs: number;
  /** Is a page of the grown-ups open? Then the next one comes by itself. The time says nothing: a wrong clock is corrected in the middle of a page. */
  inside(): boolean;
  /** goOn opens what they were about to do. */
  lead(goOn: () => void): void;
}
export interface WayBack {
  /** From now on somebody may be reading it. */
  wait(goOn: () => void): void;
}

/**
 * The rooms of the grown-ups close when nobody is here for a minute, and a letter takes longer than that. Whoever comes back has done
 * everything right and would stand on the globe without a way in sight. So the way comes to them.
 */
export function createWayBack({ follow, done, now, patienceMs, inside, lead }: WayBackDeps): WayBack {
  let until = 0;
  let onward: () => void;
  let stop: (() => void) | null = null;
  return {
    wait(goOn) {
      until = now() + patienceMs;
      onward = goOn;
      stop ??= follow((session) => {
        if (session.role !== 'adult' || !done(session)) return;
        stop?.();
        stop = null;
        if (now() < until && !inside()) lead(onward);
      });
    },
  };
}
