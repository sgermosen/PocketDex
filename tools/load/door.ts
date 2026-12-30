/** The network of a pretended phone: the client of the app itself, around `fetch` and a clock that measures every answer. */
import { randomBytes } from 'node:crypto';
import { WebSocket } from 'ws';
import type { NetService, RealtimeService } from '../../apps/mobile/src/contracts/services.ts';
import type { Fetch } from '../../apps/mobile/src/services/net/client.ts';
import { createNet } from '../../apps/mobile/src/services/net/client.ts';
import { isOurWord } from '../../apps/mobile/src/services/net/our-words.ts';
import type { SessionKeys } from '../../apps/mobile/src/services/net/signing.ts';
import { devProof } from '../../apps/mobile/src/services/net/signing.ts';
import type { Socket } from '../../apps/mobile/src/services/realtime/client.ts';
import { createRealtime, REALTIME_PATH } from '../../apps/mobile/src/services/realtime/client.ts';
import type { Book } from './report.ts';
import { patternOf } from './report.ts';

const random = (bytes: number): Uint8Array => new Uint8Array(randomBytes(bytes));
/** These have no body, and Response insists on it. */
const EMPTY: ReadonlySet<number> = new Set([204, 205, 304]);

/** An answer has arrived when its last byte is here. `fine`: an answer that is wanted, although it says no. */
export function measured(book: Book, network: string, fine: (route: string, status: number) => boolean): Fetch {
  return async (url, init) => {
    const { pathname } = new URL(url);
    const route = `${init.method ?? 'GET'} ${patternOf(pathname)}`;
    const start = performance.now();
    const done = (status: number | string, isFine = false): void =>
      book.answered(route, performance.now() - start, status, Date.now(), isFine);
    let reply: Response;
    let body: ArrayBuffer;
    try {
      // the front door of a rehearsal believes this name of a network, the one of production throws it away
      reply = await fetch(url, { ...init, headers: { ...init.headers, 'x-forwarded-for': network } });
      body = await reply.arrayBuffer();
    } catch (error) {
      const { name, cause } = error as Error & { cause?: { code?: string } };
      done(cause?.code ?? name);
      throw error;
    }
    book.bytes += body.byteLength;
    done(reply.status, fine(route, reply.status));
    const { status, headers } = reply;
    return new Response(EMPTY.has(status) ? null : body, { status, headers });
  };
}

export interface Address {
  server: string;
  /** Pretended address of the phone. Phones of one family share it. */
  network: string;
  book: Book;
  fine?(route: string, status: number): boolean;
}

export const openNet = (
  { server, network, book, fine = () => false }: Address,
  session: () => SessionKeys | null,
): NetService =>
  createNet({
    baseUrl: server,
    client: 'android/1.0.0',
    fetch: measured(book, network, fine),
    now: Date.now,
    random,
    session,
    prove: async (hash) => devProof(hash),
    isOurWord,
  });

/** The open line. The time until the server says "ready" counts as an answer. */
export function openLine({ server, network, book }: Address, session: () => SessionKeys | null): RealtimeService {
  let wanted = true;
  const line = createRealtime({
    url: server.replace(/^http/, 'ws') + REALTIME_PATH,
    session,
    now: Date.now,
    random,
    open(url) {
      const socket = new WebSocket(url, { headers: { 'x-forwarded-for': network }, handshakeTimeout: 15_000 });
      const start = performance.now();
      const route = `LINE ${REALTIME_PATH}`;
      let isReady = false;
      let isOver = false;
      const over = (why: string | number): void => {
        if (isOver) return;
        isOver = true;
        if (isReady) book.brokenLines += wanted ? 1 : 0;
        else if (wanted) book.answered(route, performance.now() - start, why, Date.now());
      };
      socket.once('message', () => {
        isReady = true;
        book.answered(route, performance.now() - start, 101, Date.now());
      });
      socket.once('unexpected-response', (_, reply) => {
        over(reply.statusCode ?? 'broken');
        socket.terminate();
      });
      // without somebody who listens, node ends the whole program
      socket.on('error', (error: Error & { code?: string }) => over(error.code ?? 'broken'));
      socket.once('close', (code) => over(`closed ${code}`));
      return socket as unknown as Socket;
    },
  });
  return {
    ...line,
    close() {
      wanted = false;
      line.close();
    },
  };
}
