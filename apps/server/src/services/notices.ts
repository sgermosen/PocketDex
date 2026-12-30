/** Tells all server processes that something has changed, so that open lines can pass it on to the phones. */
import type { ServerMessage } from '@game/core';
import type { Db, Tx } from '../db/index.ts';

export type Topic = Extract<ServerMessage, { t: 'notify' }>['topic'];

export type Notice =
  /** For these players, or for a whole family, or for everybody when neither is given. */
  | { topic: Topic; players?: string[]; family?: string }
  /** These sessions are over: close their open lines. */
  | { ended: { session?: string; player?: string; family?: string } };

const CHANNEL = 'notices';

export class Notices {
  private readonly db: Db;
  private readonly listeners = new Set<(notice: Notice) => void>();
  private readonly gapListeners = new Set<() => void>();
  private stop: (() => Promise<void>) | undefined;

  constructor(db: Db) {
    this.db = db;
  }

  /** Inside a transaction the notice leaves with the commit; without one it leaves at once. */
  async send(t: Tx | Db, notice: Notice): Promise<void> {
    await t.notify(CHANNEL, notice);
  }

  /** Notices of all processes, this one included. Returns the function that ends it. */
  on(listener: (notice: Notice) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Notices may be lost: the connection to the database was down for a while. Whoever counts on them looks again. */
  onGap(listener: () => void): () => void {
    this.gapListeners.add(listener);
    return () => this.gapListeners.delete(listener);
  }

  async start(): Promise<void> {
    this.stop = await this.db.listen(
      CHANNEL,
      (payload) => {
        for (const listener of this.listeners) listener(payload as Notice);
      },
      () => {
        for (const listener of this.gapListeners) listener();
      },
    );
  }

  async close(): Promise<void> {
    await this.stop?.();
    this.listeners.clear();
    this.gapListeners.clear();
  }
}
