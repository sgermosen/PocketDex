import type { AppClient, MemberRole } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import type { LocalStorage, NetService } from '../../contracts/services.ts';
import type { GameStore } from '../../contracts/state.ts';
import type { Ahead } from '../../services/shared/clock.ts';
import type { Timers } from '../../services/shared/timing.ts';

export interface GameDeps {
  local(): LocalStorage;
  net(): NetService;
  now(): number;
  tz(): number;
  /** Something has happened at this time, so now() is never earlier again, even if the clock of the phone has lost days. 0 = nobody knows. */
  notBefore?(time: number, atLeast?: number): void;
  /** The clock was ahead by so much when the last command was made, and the server has put it right since. */
  aheadBy?(): Ahead;
  /** A new id for a command or a guest. */
  id(): string;
  /** What this app calls itself. */
  app(): AppClient;
  session(): { playerId: string; role: MemberRole } | null;
  /** The grown-up on this phone has confirmed the address of the account. */
  confirmed(): boolean;
  /** The server takes nothing any more, because the support team has paused this account. */
  paused?(): void;
  /** The account has a game of its own. The one of this phone waits here, also when that turns out long after signing in. */
  stayedOutside?(): void;
  timers?: Timers;
  /** Automated tests may use system commands and forget about quiet hours, as long as nobody is signed in. */
  testing?(): { sandbox: boolean } | null;
}

/** What the other stores use. Screens only see GameStore. */
export interface Game {
  store: StoreApi<GameStore>;
  /** Reads the phone. Afterwards the phase is 'new' or 'playing'. */
  open(language: string): Promise<void>;
  /** Texts of creatures and quests in another language. */
  speak(language: string): void;
  /**
   * Somebody signs in on this phone. import = the guest's progress moves into the account, as far as the server
   * accepts it. load = the account has its own. keep() stores the session in between, so that a crash loses nothing.
   * The game of an account that is gone counts like that of a guest, unless its player sits at the same table still.
   * refused = the game of this phone stayed outside, and waits here until somebody signs out. Rejects without network; the player arrives later.
   */
  join(playerId: string, how: 'import' | 'load', keep: () => Promise<void>): Promise<{ refused: boolean }>;
  /**
   * Goes on without the account that this phone belonged to: everything stays, and the days are made here again. keep() forgets the session
   * after the game was written down, so that a crash in between loses nothing: the next call only does the rest.
   */
  playOn(keep: () => Promise<void>): Promise<void>;
  /** Tells the rules how late it is, and every screen that asks them. playing = the time since the last call was spent in front of the screen. */
  beat(playing: boolean): void;
  refreshLive(): Promise<void>;
  /** The line said that something is new. An app that is too old for our server stays silent. */
  sendSoon(ms: number): void;
  /**
   * Speaks to the server at once, also when it has said that this app is too old. Only for a reason, never by a clock: the app comes to the
   * front, the network is back, or a grown-up has changed the rules. The answer brings those rules and the seeds of the coming days, and the
   * operators may have put the limit back.
   */
  ask(): void;
  /** The app goes to the background: save and send everything. */
  settle(): Promise<void>;
  /** Tells the screens again whether everything is with the server. */
  showSync(): void;
}
