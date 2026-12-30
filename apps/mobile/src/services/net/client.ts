/**
 * The only door to the network. Refuses places, signs, adds proofs, waits, repeats what is safe to repeat and turns
 * every problem into a NetError. Knows nothing about React Native, so that tests run the real thing.
 */
import type { ApiError, IntegrityProof, RouteId, RouteReply } from '@game/core';
import { HEADERS, routeUrl } from '@game/core';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { NetService, Unsubscribe } from '../../contracts/services.ts';
import { NetError } from '../../contracts/services.ts';
import { createListeners } from '../shared/listeners.ts';
import type { Timers } from '../shared/timing.ts';
import { backoff, realTimers, sleep } from '../shared/timing.ts';
import type { KnownWord } from './privacy-gate.ts';
import { refusePlaces } from './privacy-gate.ts';
import { isPublic, isRepeatable, needsProof, timeoutOf } from './routes.ts';
import type { SessionKeys } from './signing.ts';
import { proofHeader, signRequest } from './signing.ts';

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface NetDeps {
  baseUrl: string;
  /** 'ios/1.2.0': only platform and version of the app, never of the phone. */
  client: string;
  fetch: Fetch;
  now(): number;
  random(bytes: number): Uint8Array;
  session(): SessionKeys | null;
  prove(hash: Uint8Array): Promise<IntegrityProof | null>;
  /** Names of our own content that only look like places. */
  isOurWord?: KnownWord;
  /** Registers this phone's proof key again. Called once when the server does not accept a proof. */
  attestAgain?(): Promise<void>;
  /** The clock of the phone is wrong by this much: from now on now() has to include it. */
  correctClock?(ms: number): void;
  timers?: Timers;
}

export interface NetClient extends NetService {
  /** The server does not know this session any more. */
  onSignedOut(listener: () => void): Unsubscribe;
  /** Stops asking whether the server is back. */
  dispose(): void;
}

const REPEATS = 2;
/** Somebody waits for the answer. When the server needs longer than this they get the error at once and ask again later. */
const LONGEST_WAIT_S = 60;
/** The head of an answer is here. The rest may be large and the network slow, but a line that falls silent in the middle must not keep anybody waiting. */
const REST_MS = 60_000;
const RETRY_STATUS = new Set([502, 503, 504]);
const PROBE = { first: 3_000, max: 60_000 };
/** Smaller differences are normal and may come from the Date header itself, which has whole seconds only. */
const CLOCK_TOLERANCE = 20_000;

interface Attempt {
  route: RouteId;
  method: string;
  path: string;
  body: string;
  /** The answer that is on the phone already. */
  tag?: string | null;
}
interface Answer {
  reply: unknown;
  /** Name of exactly this answer, for the next time. */
  tag: string | null;
  /** Nothing has changed since `Attempt.tag`, and there is no reply. */
  same: boolean;
}

export function createNet(deps: NetDeps): NetClient {
  const timers = deps.timers ?? realTimers;
  const changes = createListeners<[boolean]>();
  const signedOut = createListeners<[]>();
  let online = true;
  let clockOffset = 0;
  let probe: unknown = null;
  let probes = 0;
  let disposed = false;

  function setOnline(next: boolean): void {
    if (next) {
      probes = 0;
      if (probe !== null) timers.clear(probe);
      probe = null;
    } else if (probe === null && !disposed) {
      probe = timers.set(check, backoff(probes++, PROBE.first, PROBE.max));
    }
    if (online === next) return;
    online = next;
    changes.emit(next);
  }

  /** Asks the server for a sign of life. Any answer at all means that we are back. */
  async function check(): Promise<void> {
    probe = null;
    try {
      await exchange(`${deps.baseUrl}/healthz`, { method: 'GET' }, 8_000);
    } catch {
      setOnline(false);
    }
  }

  /** Whoever waits longer than this gives up, wherever the answer is by then. */
  async function inTime<T>(ms: number, abort: AbortController, job: () => Promise<T>): Promise<T> {
    let late = false;
    const timer = timers.set(() => {
      late = true;
      abort.abort();
    }, ms);
    try {
      return await job();
    } catch {
      setOnline(false);
      throw late
        ? new NetError('timeout', 'The server did not answer in time')
        : new NetError('offline', 'The server cannot be reached');
    } finally {
      timers.clear(timer);
    }
  }

  async function exchange(
    url: string,
    init: RequestInit,
    timeout: number,
  ): Promise<{ reply: Response; text(): Promise<string> }> {
    const abort = new AbortController();
    const reply = await inTime(timeout, abort, () =>
      deps.fetch(url, { ...init, credentials: 'omit', cache: 'no-store', redirect: 'error', signal: abort.signal }),
    );
    setOnline(true);
    return { reply, text: () => inTime(REST_MS, abort, () => reply.text()) };
  }

  /**
   * The server compares timestamps, of requests and of commands. A phone with a wrong clock takes over the difference.
   * Returns whether the request had a wrong time, so that it is worth to sign it again.
   */
  function learnClock(reply: Response, signedAt: number): boolean {
    const written = Date.parse(reply.headers.get('date') ?? '');
    if (Number.isNaN(written)) return false;
    const now = deps.now() + clockOffset;
    // written between question and answer: the clock is right, and the phone has slept until somebody took it out of the pocket
    const hasSlept = written >= signedAt - CLOCK_TOLERANCE && written <= now;
    if (Math.abs(written - now) > CLOCK_TOLERANCE && !hasSlept) {
      if (deps.correctClock) deps.correctClock(written - now);
      else clockOffset += written - now;
    }
    // several requests are often under way when the app starts: the first answer puts the clock right for all of them
    return Math.abs(written - signedAt) > CLOCK_TOLERANCE;
  }

  async function send({ route, method, path, body, tag }: Attempt): Promise<Answer> {
    const headers: Record<string, string> = { accept: 'application/json', [HEADERS.client]: deps.client };
    if (body) headers['content-type'] = 'application/json';
    if (tag) headers['if-none-match'] = tag;
    const signedAt = deps.now() + clockOffset;
    if (!isPublic(route)) {
      const keys = deps.session();
      if (!keys) throw new NetError('session', 'Nobody is signed in on this phone', 401);
      const nonce = bytesToHex(deps.random(16));
      const signed = signRequest(keys, { method, path, body, now: signedAt, nonce });
      Object.assign(headers, signed.headers);
      if (needsProof(route)) {
        const proof = await deps.prove(signed.hash);
        if (proof) headers[HEADERS.integrity] = proofHeader(proof);
      }
    }
    const request = { method, headers, ...(body ? { body } : {}) };
    const { reply, text } = await exchange(deps.baseUrl + path, request, timeoutOf(route));
    // public replies may come out of a cache with an old date
    const hadWrongTime = !isPublic(route) && learnClock(reply, signedAt);
    if (tag && reply.status === 304) return { reply: undefined, tag, same: true };
    const words = await text();
    if (reply.ok) return { reply: readJson(words), tag: reply.headers.get('etag'), same: false };
    const problem = readProblem(reply, words);
    if (problem.code === 'clock' && !hadWrongTime) throw new NetError('clockWrong', problem.message, problem.status);
    throw problem;
  }

  async function call(attempt: Attempt): Promise<Answer> {
    const once = new Set<string>();
    for (let repeats = 0; ; ) {
      try {
        return await send(attempt);
      } catch (error) {
        if (!(error instanceof NetError)) throw error;
        // each of these is repaired once: sign again with the right time, a new nonce or a new proof key
        const repairable = ['clock', 'replay', 'integrity'].includes(error.code) && !once.has(error.code);
        if (repairable) {
          once.add(error.code);
          if (error.code === 'integrity') {
            if (!deps.attestAgain) throw error;
            await deps.attestAgain();
          }
          continue;
        }
        if (error.code === 'session' && error.status === 401 && deps.session()) signedOut.emit();
        const wait = error.retryAfter ?? 0;
        const passing = (error.status === 0 || RETRY_STATUS.has(error.status)) && wait <= LONGEST_WAIT_S;
        if (!passing || !isRepeatable(attempt.route) || repeats >= REPEATS) throw error;
        await sleep(Math.max(backoff(repeats++, 500, 4_000), wait * 1000), timers);
      }
    }
  }

  return {
    async call<R extends RouteId>(
      route: R,
      options?: { body?: unknown; params?: object; query?: object },
    ): Promise<RouteReply<R>> {
      const [method, path] = routeUrl(route, options?.params as never, options?.query as never);
      if (options?.body !== undefined) refusePlaces(options.body, deps.isOurWord);
      // a zoom 12 tile covers 24 km2 or more and is the one place that may be asked for, without a session
      if (options?.query) refusePlaces(options.query);
      const body = options?.body === undefined ? '' : JSON.stringify(options.body);
      return (await call({ route, method, path, body })).reply as RouteReply<R>;
    },
    async renew<R extends RouteId>(
      route: R,
      options: { params?: object },
      known: string | null,
    ): Promise<{ reply: RouteReply<R>; tag: string | null } | null> {
      const [method, path] = routeUrl(route, options.params as never);
      const { reply, tag, same } = await call({ route, method, path, body: '', tag: known });
      return same ? null : { reply: reply as RouteReply<R>, tag };
    },
    online: () => online,
    onOnline: (listener) => changes.add(listener),
    onSignedOut: (listener) => signedOut.add(listener),
    dispose() {
      disposed = true;
      if (probe !== null) timers.clear(probe);
      probe = null;
    },
  } as NetClient;
}

function readJson(text: string): unknown {
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    // a hotel Wi-Fi login page answers with 200 and HTML
    throw new NetError('badReply', 'The answer did not come from the game server');
  }
}

function readProblem(reply: Response, text: string): NetError {
  let problem: Partial<ApiError> | null | undefined;
  try {
    problem = readJson(text) as typeof problem;
  } catch {
    // whoever stands in front of our server says it in words of its own
  }
  const header = Number(reply.headers.get('retry-after'));
  const wait = problem?.retryAfter ?? (Number.isFinite(header) && header > 0 ? header : undefined);
  const code = typeof problem?.error === 'string' ? problem.error : `http${reply.status}`;
  const message = problem?.message ?? `The server answered ${reply.status}`;
  return new NetError(code, message, reply.status, wait, problem?.alone);
}
