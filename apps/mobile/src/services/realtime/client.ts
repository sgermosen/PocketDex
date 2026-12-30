/**
 * The open line to the server while a family plays together. Signs in with the first message, comes back by itself after
 * a tunnel, and keeps quiet when nobody is signed in. Pure logic: the socket and the timers come from outside.
 */
import type { ClientMessage, ServerMessage } from '@game/core';
import { canonicalRequest } from '@game/core';
import { bytesToHex } from '@noble/hashes/utils.js';
import type { RealtimeService } from '../../contracts/services.ts';
import { refusePlaces } from '../net/privacy-gate.ts';
import type { SessionKeys } from '../net/signing.ts';
import { sign } from '../net/signing.ts';
import { createListeners } from '../shared/listeners.ts';
import type { Timers } from '../shared/timing.ts';
import { backoff, realTimers } from '../shared/timing.ts';

/** The part of WebSocket that is needed here. */
export interface Socket {
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
  send(text: string): void;
  close(): void;
}
export interface RealtimeDeps {
  url: string;
  open(url: string): Socket;
  session(): SessionKeys | null;
  now(): number;
  random(bytes: number): Uint8Array;
  timers?: Timers;
}

/** The server checks the same text as for a signed GET request without a body. */
export const REALTIME_PATH = '/v1/ws';
const PING_MS = 25_000;
/** Two pings without any answer: the line is dead, even if the phone has not noticed. */
const SILENCE_MS = 60_000;
const WAIT = { first: 1_000, max: 30_000 };
/** Messages that are written while the line is still opening. More than this means that something is wrong. */
const MAX_WAITING = 20;

export function createRealtime(deps: RealtimeDeps): RealtimeService {
  const timers = deps.timers ?? realTimers;
  const listeners = createListeners<[ServerMessage]>();
  let wanted = false;
  let state: 'closed' | 'connecting' | 'open' = 'closed';
  let socket: Socket | null = null;
  let attempts = 0;
  let retry: unknown = null;
  let ping: unknown = null;
  let lastHeard = 0;
  let waiting: ClientMessage[] = [];

  function stopTimers(): void {
    if (retry !== null) timers.clear(retry);
    if (ping !== null) timers.clear(ping);
    retry = ping = null;
  }

  function open(): void {
    const keys = deps.session();
    retry = null;
    if (!wanted || !keys) {
      state = 'closed';
      return;
    }
    state = 'connecting';
    const s = deps.open(deps.url);
    socket = s;
    // events of an old socket must not touch the new one
    const mine = (run: () => void) => () => {
      if (socket === s) run();
    };
    s.onopen = mine(() => {
      const timestamp = String(Math.round(deps.now()));
      const nonce = bytesToHex(deps.random(16));
      const signature = sign(keys.secret, canonicalRequest('GET', REALTIME_PATH, timestamp, nonce, ''));
      lastHeard = deps.now();
      s.send(JSON.stringify({ t: 'auth', token: keys.token, timestamp, nonce, signature } satisfies ClientMessage));
    });
    s.onmessage = (event) => {
      if (socket === s) hear(event.data);
    };
    s.onclose = mine(lost);
    s.onerror = mine(lost);
  }

  function hear(data: unknown): void {
    lastHeard = deps.now();
    let message: ServerMessage;
    try {
      message = JSON.parse(String(data)) as ServerMessage;
    } catch {
      return;
    }
    if (message.t === 'ready') {
      state = 'open';
      attempts = 0;
      for (const m of waiting.splice(0)) socket?.send(JSON.stringify(m));
      ping = timers.set(keepAlive, PING_MS);
    }
    if (message.t !== 'pong') listeners.emit(message);
  }

  function keepAlive(): void {
    if (deps.now() - lastHeard > SILENCE_MS) return lost();
    socket?.send(JSON.stringify({ t: 'ping' } satisfies ClientMessage));
    ping = timers.set(keepAlive, PING_MS);
  }

  function lost(): void {
    const old = socket;
    socket = null;
    stopTimers();
    old?.close();
    state = 'closed';
    if (!wanted) return;
    state = 'connecting';
    retry = timers.set(open, backoff(attempts++, WAIT.first, WAIT.max));
  }

  return {
    connect() {
      wanted = true;
      if (state === 'closed') open();
    },
    close() {
      wanted = false;
      waiting = [];
      attempts = 0;
      lost();
    },
    send(message) {
      refusePlaces(message);
      if (state === 'open') socket?.send(JSON.stringify(message));
      // what a guest says is not kept: it would leave after a later sign-in, when nobody means it any more
      else if (wanted && deps.session() && message.t !== 'ping' && waiting.length < MAX_WAITING) waiting.push(message);
    },
    listen: (listener) => listeners.add(listener),
    state: () => state,
  };
}
