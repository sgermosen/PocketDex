/** A console without a browser: the real client and the real session store in front of the fake server. */
import type { AdminRole, AdminSession } from '@game/core';
import { ADMIN_ROLES } from '@game/core';
import { Client } from '../../src/api/client.ts';
import type { SmallStorage } from '../../src/api/session.ts';
import { SessionStore } from '../../src/api/session.ts';
import type { FakeServer } from '../fake-server.ts';
import { createFakeServer } from '../fake-server.ts';

export const PASSWORD = 'lanterns-glow-softly';
/** The fake server takes this code from everybody. */
export const CODE = '123456';
export const emailOf = (role: AdminRole): string => `${role}@example.com`;

export function memoryStorage(): SmallStorage & { entries: Map<string, string> } {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
    removeItem: (key) => void entries.delete(key),
  };
}

/** One request as it left the console. */
export interface Sent {
  method: string;
  url: string;
  headers: Record<string, string>;
  init: RequestInit;
}

export interface Console {
  server: FakeServer;
  sessions: SessionStore;
  client: Client;
  /** Everything that was sent since the console was opened. */
  sent: Sent[];
  signIn: (role: AdminRole) => Promise<AdminSession>;
}

/** `answer` takes the place of the server for some requests. */
export function openConsole(
  options: { now?: () => number; answer?: (sent: Sent, count: number) => Response | undefined } = {},
): Console {
  const accounts = ADMIN_ROLES.map((role) => ({ email: emailOf(role), role }));
  const server = createFakeServer({
    accounts,
    password: PASSWORD,
    families: 6,
    ...(options.now ? { now: options.now } : {}),
  });
  const sent: Sent[] = [];
  const sessions = new SessionStore(memoryStorage());
  const send: typeof fetch = async (input, init = {}) => {
    const request = {
      method: init.method ?? 'GET',
      url: String(input),
      headers: Object.fromEntries(new Headers(init.headers)),
      init,
    };
    sent.push(request);
    return options.answer?.(request, sent.length) ?? server.fetch(input, init);
  };
  const client = new Client({ sessions, fetch: send });
  const signIn = async (role: AdminRole): Promise<AdminSession> => {
    const session = await client.call('POST /admin/api/login', {
      body: { email: emailOf(role), password: PASSWORD, otp: CODE },
    });
    sessions.start(session);
    return session;
  };
  return { server, sessions, client, sent, signIn };
}

/** The error that a promise ends with. */
export async function failureOf(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => {
      throw new Error('This should have failed');
    },
    (error: unknown) => error,
  );
}
