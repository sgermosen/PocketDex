/** The signed-in person. Token and secret live in memory and in sessionStorage: closing the tab signs out. */
import type { AdminSession } from '@game/core';
import { ADMIN_ROLES } from '@game/core';

const KEY = 'console.session';

type Listener = () => void;

/** The part of the Storage interface that is needed, so that tests can bring their own. */
export type SmallStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const isSession = (value: unknown): value is AdminSession => {
  if (typeof value !== 'object' || value === null) return false;
  const s = value as Partial<AdminSession>;
  return (
    typeof s.token === 'string' &&
    typeof s.secret === 'string' &&
    typeof s.expiresAt === 'number' &&
    typeof s.email === 'string' &&
    ADMIN_ROLES.includes(s.role!)
  );
};

export class SessionStore {
  private session: AdminSession | null = null;
  private readonly listeners = new Set<Listener>();
  private readonly storage: SmallStorage | undefined;
  /** Why the last session ended, shown once on the sign-in page. */
  farewell: 'expired' | 'signedOut' | null = null;

  constructor(storage: SmallStorage | undefined, now = Date.now()) {
    this.storage = storage;
    try {
      const saved: unknown = JSON.parse(storage?.getItem(KEY) ?? 'null');
      if (isSession(saved) && saved.expiresAt > now) this.session = saved;
      else storage?.removeItem(KEY);
    } catch {
      storage?.removeItem(KEY);
    }
  }

  readonly get = (): AdminSession | null => this.session;

  readonly subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  start(session: AdminSession): void {
    this.farewell = null;
    this.write(session);
  }

  /** Role changes and finished first steps. */
  update(patch: Partial<AdminSession>): void {
    if (this.session) this.write({ ...this.session, ...patch });
  }

  end(why: 'expired' | 'signedOut'): void {
    if (!this.session) return;
    this.farewell = why;
    this.write(null);
  }

  private write(session: AdminSession | null): void {
    this.session = session;
    if (session) this.storage?.setItem(KEY, JSON.stringify(session));
    else this.storage?.removeItem(KEY);
    for (const listener of this.listeners) listener();
  }
}
