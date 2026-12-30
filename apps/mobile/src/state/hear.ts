/** Our server calls on the open line when something has changed. It never says what: whoever knows the old version looks again. */
import type { ServerMessage } from '@game/core';

export interface HearDeps {
  /** Sends what waits, and brings what has happened to the player. */
  sync(): void;
  /** The same, also from an app that is too old for our server: see Game.ask(). */
  ask(): void;
  /** Family, rules and account, and for grown-ups also the questions that wait for them. */
  refresh(): Promise<void>;
  refreshApprovals(): Promise<void>;
  refreshLive(): Promise<void>;
}

/** Rejects when the server cannot be asked right now. The next call, or the next time the app is opened, asks again. */
export async function hearNotice(message: ServerMessage, deps: HearDeps): Promise<void> {
  if (message.t !== 'notify') return;
  switch (message.topic) {
    case 'approval':
      return deps.refreshApprovals();
    case 'live':
      return deps.refreshLive();
    case 'family':
      return deps.refresh();
    // state is also the first word on a line that has opened again. What was called while it was closed is lost, and nobody calls twice
    case 'state':
      deps.sync();
      return deps.refresh();
    case 'safety':
      deps.ask();
      return deps.refresh();
    default:
      // gift, trade, friend: the player may have changed
      deps.sync();
  }
}
