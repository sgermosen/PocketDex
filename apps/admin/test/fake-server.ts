/**
 * A stand-in for the game server: the admin part of ApiRoutes on invented families. It checks signatures, roles and
 * versions like the real one, so the console is tested against refusals as well. Used only by tests and `npm run dev:demo`.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { AdminRouteId } from '@game/core';
import { ADMIN_ACCESS } from '@game/core';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../src/pages/sign-in/demo-accounts.ts';
import type { GuardedRoute, PlainRequest } from './fake/guard.ts';
import { Refusal, whoAsks } from './fake/guard.ts';
import type { Call } from './fake/handlers.ts';
import { handlers } from './fake/handlers.ts';
import type { Account, Store } from './fake/store.ts';
import { makeStore } from './fake/store.ts';

export interface PlainResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

export interface FakeServer {
  store: Store;
  handle: (request: PlainRequest) => PlainResponse;
  /** Can be given to the client in place of the browser's fetch. */
  fetch: typeof fetch;
}

/** ':id' matches one part of the path. */
function matchRoute(method: string, path: string): { route: AdminRouteId; params: Record<string, string> } | undefined {
  for (const route of ['POST /admin/api/login', ...Object.keys(ADMIN_ACCESS)] as AdminRouteId[]) {
    const [wanted, pattern] = route.split(' ') as [string, string];
    if (wanted !== method) continue;
    const names = [...pattern.matchAll(/:(\w+)/g)].map((m) => m[1]!);
    const found = new RegExp(`^${pattern.replace(/:\w+/g, '([^/]+)')}$`).exec(path);
    if (found)
      return { route, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(found[i + 1]!)])) };
  }
  return undefined;
}

function answer(store: Store, request: PlainRequest): unknown {
  const url = new URL(request.url, 'http://fake');
  if (request.method === 'GET' && url.pathname === '/v1/assets/manifest') return store.assets.signed;
  const match = matchRoute(request.method, url.pathname);
  if (!match) throw new Refusal(404, 'notFound', 'This address does not exist.');
  const { route, params } = match;
  const asker = route === 'POST /admin/api/login' ? undefined : whoAsks(store, request, route as GuardedRoute);
  const handler = handlers[route] as unknown as (call: Call<AdminRouteId>) => unknown;
  return handler({
    store,
    params,
    query: Object.fromEntries(url.searchParams),
    body: request.body ? JSON.parse(request.body) : undefined,
    ...asker,
  } as unknown as Call<AdminRouteId>);
}

export function createFakeServer(
  options: { accounts?: readonly Account[]; password?: string; now?: () => number; families?: number } = {},
): FakeServer {
  const { accounts = DEMO_ACCOUNTS, password = DEMO_PASSWORD, now = Date.now } = options;
  const store = makeStore({ accounts, password, now, ...(options.families ? { families: options.families } : {}) });
  const handle = (request: PlainRequest): PlainResponse => {
    const headers = {
      'content-type': 'application/json',
      'cache-control': 'no-store',
      date: new Date(now()).toUTCString(),
    };
    try {
      return { status: 200, headers, body: JSON.stringify(answer(store, request)) };
    } catch (error) {
      if (!(error instanceof Refusal)) throw error;
      return { status: error.status, headers, body: JSON.stringify(error.body) };
    }
  };
  const fakeFetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    init.signal?.throwIfAborted();
    const headers = Object.fromEntries(new Headers(init.headers));
    const reply = handle({
      method: init.method ?? 'GET',
      url: String(input),
      headers,
      body: (init.body as string | undefined) ?? '',
    });
    return new Response(reply.body, { status: reply.status, headers: reply.headers });
  };
  return { store, handle, fetch: fakeFetch };
}

const readBody = async (request: IncomingMessage): Promise<string> => {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return Buffer.concat(parts).toString('utf8');
};

/** For the plugin in vite.config.ts. Answers a little late, as a real network would. */
export function createDemoHandler(): (request: IncomingMessage, response: ServerResponse) => Promise<void> {
  const server = createFakeServer();
  return async (request, response) => {
    const headers = Object.fromEntries(
      Object.entries(request.headers).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : v]),
    );
    const reply = server.handle({
      method: request.method ?? 'GET',
      url: request.url ?? '/',
      headers,
      body: await readBody(request),
    });
    await new Promise((resolve) => setTimeout(resolve, 60));
    response.writeHead(reply.status, reply.headers).end(reply.body);
  };
}
