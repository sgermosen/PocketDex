/** The only place that talks to the server. Routes, bodies and replies come from the shared contract. */
import type { AdminRouteId, ApiError, RouteBody, RouteId, RouteParams, RouteQuery, RouteReply } from '@game/core';
import { HEADERS, routeUrl, SIGNATURE_WINDOW_MS } from '@game/core';
import { Failure, isAbort } from './failure.ts';
import type { SessionStore } from './session.ts';
import { signedHeaders } from './sign.ts';

/** The console only ever needs its own routes and the public asset manifest. */
export type ConsoleRoute = AdminRouteId | 'GET /v1/assets/manifest';

type Part<Name extends string, Value> = [Value] extends [undefined]
  ? { [K in Name]?: undefined }
  : { [K in Name]: Value };

export type CallOptions<R extends RouteId> = Part<'body', RouteBody<R>> &
  ([keyof RouteParams<R>] extends [never] ? { params?: undefined } : { params: RouteParams<R> }) & {
    query?: RouteQuery<R>;
    signal?: AbortSignal;
  };

/** Options may be left out when the route needs neither body nor parameters. */
type Args<R extends RouteId> =
  Record<string, never> extends Omit<CallOptions<R>, 'query' | 'signal'>
    ? [options?: CallOptions<R>]
    : [options: CallOptions<R>];

/** Time for a laptop to finish changing its network before a request is repeated. */
const PAUSE_MS = 400;
const UNSIGNED: readonly RouteId[] = ['POST /admin/api/login', 'GET /v1/assets/manifest'];
const CLIENT_NAME = 'console/1';

export interface ClientOptions {
  sessions: SessionStore;
  fetch?: typeof fetch;
}

export class Client {
  private readonly sessions: SessionStore;
  private readonly fetch: typeof fetch;
  /** Server time minus own time. A wrong clock on the desk must not lock anybody out. */
  private clockOffset = 0;

  constructor(options: ClientOptions) {
    this.sessions = options.sessions;
    this.fetch = options.fetch ?? ((input, init) => fetch(input, init));
  }

  async call<R extends ConsoleRoute>(route: R, ...[options]: Args<R>): Promise<RouteReply<R>> {
    const first = await this.sendSafely(route, options);
    // One more try when the clock was the reason: the answer has told us the right time.
    const response = first.clockWasWrong ? await this.send(route, options) : first;
    if (response.status >= 200 && response.status < 300) return response.body as RouteReply<R>;
    const failure = new Failure(response.status, response.body as Partial<ApiError>);
    if (failure.kind === 'session' && !UNSIGNED.includes(route)) this.sessions.end('expired');
    throw failure;
  }

  /** A lost connection is worth a second try, but only where asking twice changes nothing. */
  private async sendSafely<R extends ConsoleRoute>(route: R, options: CallOptions<R> | undefined) {
    try {
      return await this.send(route, options);
    } catch (error) {
      const lost = error instanceof Failure && error.kind === 'offline';
      if (!lost || !route.startsWith('GET ')) throw error;
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
      return this.send(route, options);
    }
  }

  private async send<R extends ConsoleRoute>(route: R, options: CallOptions<R> | undefined) {
    const [method, url] = routeUrl(
      route,
      options?.params as Partial<RouteParams<R>>,
      options?.query as Record<string, string | undefined>,
    );
    const body = options?.body === undefined ? '' : JSON.stringify(options.body);
    const signed = !UNSIGNED.includes(route);
    const session = this.sessions.get();
    if (signed && !session) throw new Failure(401);
    const headers: Record<string, string> = {
      accept: 'application/json',
      [HEADERS.client]: CLIENT_NAME,
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(signed && session
        ? await signedHeaders(session, method, url, body, { now: Date.now() + this.clockOffset })
        : {}),
    };
    let response: Response;
    try {
      response = await this.fetch(url, {
        method,
        headers,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        ...(body ? { body } : {}),
        ...(options?.signal ? { signal: options.signal } : {}),
      });
    } catch (error) {
      if (isAbort(error)) throw error;
      throw new Failure(0);
    }
    const drift = this.readClock(response);
    const answer = await readBody(response);
    const code = (answer as Partial<ApiError>).error;
    const clockWasWrong = signed && response.status === 401 && (code === 'clock' || drift > SIGNATURE_WINDOW_MS / 2);
    return { status: response.status, body: answer, clockWasWrong };
  }

  /** Learns the server's time from its answer. Returns how much the known offset has changed. */
  private readClock(response: Response): number {
    const server = Date.parse(response.headers.get('date') ?? '');
    if (Number.isNaN(server)) return 0;
    const offset = server - Date.now();
    const drift = Math.abs(offset - this.clockOffset);
    // The header has whole seconds only, so small differences say nothing.
    if (drift > 2000) this.clockOffset = offset;
    return drift;
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    // A proxy or load balancer answered with a page instead of data.
    return {};
  }
}
