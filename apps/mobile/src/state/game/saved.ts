/** What the phone keeps about the game: one record, so that player and waiting commands always belong together. */
import type { LiveConfig, PlayerState, QueuedCommand } from '@game/core';
import { DEFAULT_LIVE } from '@game/core';

export const GAME_KEY = 'game';
/** The game of a guest that the account did not take. There is no other copy of it, so it waits here for whoever signs out. */
export const LEFT_KEY = 'game.left';
export const GUEST = 'guest';

export interface SavedGame {
  v: 1;
  /** 'guest' or the id of the player on the server. */
  owner: string;
  state: PlayerState;
  /** Revision of the server that state and queue build on. */
  rev: number;
  queue: QueuedCommand[];
  /** When the last thing happened that the server knows of. */
  after?: number;
  live: LiveConfig;
  /** Version of the app that has written this down. A newer one asks for the whole player: the old one may have left somebody out. */
  app?: string;
  /**
   * Somebody has signed in, but the player has not arrived yet (no network in that moment).
   * import = the progress of this phone moves into the account. load = the account has its own.
   */
  joining?: 'import' | 'load';
}

/** null when there is nothing or something that this version cannot read. */
export function readSaved(value: unknown): SavedGame | null {
  const saved = value as Partial<SavedGame> | null;
  if (typeof saved !== 'object' || saved === null || saved.v !== 1) return null;
  if (typeof saved.owner !== 'string' || typeof saved.state !== 'object' || saved.state === null) return null;
  return {
    v: 1,
    owner: saved.owner,
    state: saved.state,
    rev: Number.isInteger(saved.rev) ? saved.rev! : 0,
    queue: Array.isArray(saved.queue) ? saved.queue : [],
    ...(Number.isFinite(saved.after) ? { after: saved.after! } : {}),
    live: saved.live ?? DEFAULT_LIVE,
    ...(typeof saved.app === 'string' ? { app: saved.app } : {}),
    ...(saved.joining === 'import' || saved.joining === 'load' ? { joining: saved.joining } : {}),
  };
}
