/** Who is signed in: in memory and in the storage of this tab, nowhere else. */
import type { AdminSession } from '@game/core';
import { HOUR } from '@game/core';
import { describe, expect, it, vi } from 'vitest';
import { SessionStore } from '../src/api/session.ts';
import { memoryStorage } from './support/console.ts';

const now = Date.now();
const session: AdminSession = {
  token: 'token',
  secret: 'secret',
  expiresAt: now + 8 * HOUR,
  email: 'edda@example.com',
  role: 'editor',
  needsOtpSetup: false,
};

describe('the session', () => {
  it('survives a reload of the tab', () => {
    const storage = memoryStorage();
    new SessionStore(storage).start(session);
    expect(new SessionStore(storage).get()).toEqual(session);
  });

  it('is gone after signing out, also from the storage', () => {
    const storage = memoryStorage();
    const store = new SessionStore(storage);
    store.start(session);
    store.end('signedOut');
    expect(store.get()).toBeNull();
    expect(store.farewell).toBe('signedOut');
    expect(storage.entries.size).toBe(0);
  });

  it('is not taken from the storage when it is over', () => {
    const storage = memoryStorage();
    new SessionStore(storage).start(session);
    expect(new SessionStore(storage, session.expiresAt).get()).toBeNull();
    expect(storage.entries.size).toBe(0);
  });

  const { email: _email, ...withoutEmail } = session;
  it.each([
    ['no JSON', '{"token"'],
    ['something else', '42'],
    ['nothing', 'null'],
    ['a role that does not exist', JSON.stringify({ ...session, role: 'king' })],
    ['a missing part', JSON.stringify(withoutEmail)],
  ])('ignores a storage with %s', (_, text) => {
    const storage = memoryStorage();
    new SessionStore(storage).start(session);
    const key = [...storage.entries.keys()][0]!;
    storage.setItem(key, text);
    expect(new SessionStore(storage).get()).toBeNull();
    expect(storage.entries.size).toBe(0);
  });

  it('works without any storage', () => {
    const store = new SessionStore(undefined);
    store.start(session);
    expect(store.get()).toEqual(session);
  });

  it('tells everybody who listens, once per change', () => {
    const store = new SessionStore(memoryStorage());
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    store.start(session);
    store.update({ role: 'viewer' });
    expect(store.get()?.role).toBe('viewer');
    store.end('expired');
    store.end('expired');
    expect(listener).toHaveBeenCalledTimes(3);
    stop();
    store.start(session);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('forgets the old farewell with the next sign-in', () => {
    const store = new SessionStore(memoryStorage());
    store.start(session);
    store.end('expired');
    store.start(session);
    expect(store.farewell).toBeNull();
  });

  it('cannot be changed when nobody is signed in', () => {
    const storage = memoryStorage();
    const store = new SessionStore(storage);
    store.update({ role: 'owner' });
    expect(store.get()).toBeNull();
    expect(storage.entries.size).toBe(0);
  });
});
