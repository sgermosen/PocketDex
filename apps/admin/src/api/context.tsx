/** Gives every component the client and the signed-in person. */
import type { ReactNode } from 'react';
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { AdminSession } from '@game/core';
import { adminMay } from '@game/core';
import type { ADMIN_ACCESS } from '@game/core';
import type { Client } from './client.ts';
import type { SessionStore } from './session.ts';

export interface Api {
  client: Client;
  sessions: SessionStore;
}

const ApiContext = createContext<Api | null>(null);

export const ApiProvider = ({ api, children }: { api: Api; children: ReactNode }) => <ApiContext value={api}>{children}</ApiContext>;

function useApi(): Api {
  const api = useContext(ApiContext);
  if (!api) throw new Error('This component needs an ApiProvider');
  return api;
}

export const useClient = (): Client => useApi().client;
export const useSessions = (): SessionStore => useApi().sessions;

/** null while nobody is signed in. */
export function useSessionOrNull(): AdminSession | null {
  const { sessions } = useApi();
  return useSyncExternalStore(sessions.subscribe, sessions.get);
}

/** Inside the console somebody is always signed in. */
export function useSession(): AdminSession {
  const session = useSessionOrNull();
  if (!session) throw new Error('Nobody is signed in');
  return session;
}

export type GuardedRoute = keyof typeof ADMIN_ACCESS;

/** May the signed-in person call this route? Buttons and pages that lead to a refusal are not shown. */
export function useMay(): (route: GuardedRoute) => boolean {
  const { role } = useSession();
  return (route) => adminMay(role, route);
}
