/** Token and signing secret of this phone's session. They live in the Keychain or Keystore and in memory, nowhere else. */
import type { SessionInfo } from '@game/core';
import type { SecureStorage } from '../contracts/services.ts';
import { SECURE } from './shared/keys.ts';

const KEY = SECURE.session;

export interface SessionVault {
  current(): SessionInfo | null;
  load(): Promise<SessionInfo | null>;
  save(session: SessionInfo): Promise<void>;
  clear(): Promise<void>;
}

const isSession = (value: unknown): value is SessionInfo => {
  const s = value as Partial<SessionInfo> | null;
  return typeof s?.token === 'string' && typeof s.secret === 'string' && typeof s.playerId === 'string' && !!s.role;
};

export function createSessionVault(secure: () => SecureStorage): SessionVault {
  let session: SessionInfo | null = null;
  return {
    current: () => session,
    async load() {
      const text = await secure().get(KEY);
      try {
        const saved: unknown = text ? JSON.parse(text) : null;
        session = isSession(saved) ? saved : null;
      } catch {
        session = null;
      }
      return session;
    },
    async save(next) {
      session = next;
      await secure().set(KEY, JSON.stringify(next));
    },
    async clear() {
      session = null;
      await secure().remove(KEY);
    },
  };
}
