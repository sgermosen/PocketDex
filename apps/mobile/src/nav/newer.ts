/**
 * This app is too old for our server, and a newer one is in the store: when may Wick say so? Once in a start, at home, when nothing else goes on.
 * Nobody in the park can install anything, and whoever is on the way out goes out first. Pure.
 */
import type { PlayerState } from '@game/core';
import type { Timers } from '../services/shared/timing.ts';
import type { NavState } from './create.ts';
import { HOME, hasArrived } from './create.ts';
import { front } from './stack.ts';

/** So long nobody has done anything at home. The picture of the start has gone by then, and a child who wants to go out is out of the door. */
export const QUIET_MS = 5_000;

export interface Moment {
  nav: NavState;
  player: Pick<PlayerState, 'outing' | 'encounter'>;
  /** A question is open, for whomever. */
  asking: boolean;
  /** The globe stands on the kitchen table, and everybody bends over it. */
  onTable: boolean;
  /** Another app is in front. */
  inPocket: boolean;
}
export function isQuiet({ nav, player, asking, onTable, inPocket }: Moment): boolean {
  const top = front(nav.stack);
  const atHome = top?.id === HOME && !top.tray && hasArrived(nav, top.key);
  return atHome && !player.outing && !player.encounter && !asking && !onTable && !inPocket;
}

export interface NoticeDeps {
  timers: Timers;
  isQuiet(): boolean;
  /** The version about which a grown-up of this phone has read in their room. Some phones never get a newer one, and nobody shall hear of it for ever. */
  read(): Promise<unknown>;
  say(): void;
}
export function createNotice({ timers, isQuiet: isStillQuiet, read, say }: NoticeDeps) {
  let said = false;
  let timer: unknown = null;

  async function speak(version: string): Promise<void> {
    const known = await read().catch(() => null);
    // somebody may have gone on while the phone was looking it up
    if (said || known === version || !isStillQuiet()) return;
    said = true;
    say();
  }

  return {
    /** Told about every change. null = this is not the moment, or there is nothing to say. */
    follow(version: string | null): void {
      if (timer !== null) timers.clear(timer);
      timer = null;
      if (said || version === null) return;
      timer = timers.set(() => {
        timer = null;
        void speak(version);
      }, QUIET_MS);
    },
  };
}
