import { HEADERS } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { NetError } from '../src/contracts/services.ts';
import type { NetClient, NetDeps } from '../src/services/net/client.ts';
import { createNet } from '../src/services/net/client.ts';
import { signRequest } from '../src/services/net/signing.ts';
import { ManualTime, settled } from './support/time.ts';

interface Seen {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string;
}
type Answer =
  | {
      status?: number;
      body?: unknown;
      headers?: Record<string, string>;
      /** The head comes at once, the rest so much later. Infinity = the line falls silent in the middle. */
      restAfter?: number;
    }
  | 'offline'
  | 'silence';

describe('the door to the network', () => {
  let time: ManualTime;
  let net: NetClient;
  let seen: Seen[];
  let answers: Answer[];
  let session: { token: string; secret: string } | null;
  let attested: number;
  let nonces: number;

  const make = (more: Partial<NetDeps> = {}): NetClient =>
    createNet({
      baseUrl: 'https://game.example',
      client: 'ios/1.2.0',
      now: () => time.now,
      random: (bytes) => new Uint8Array(bytes).fill(++nonces),
      session: () => session,
      prove: async () => ({ kind: 'dev', mac: 'proof' }),
      attestAgain: async () => void attested++,
      timers: time,
      fetch: (url, init) =>
        new Promise((done, fail) => {
          seen.push({
            url,
            method: init.method!,
            headers: init.headers as Record<string, string>,
            body: (init.body as string | undefined) ?? '',
          });
          // the last answer is repeated for ever
          const answer = answers.length > 1 ? answers.shift()! : answers[0]!;
          if (answer === 'offline') return fail(new TypeError('Network request failed'));
          init.signal?.addEventListener('abort', () => fail(new Error('aborted')));
          if (answer === 'silence') return;
          const { status = 200, body = {}, headers = {}, restAfter = 0 } = answer;
          const text = typeof body === 'string' ? body : JSON.stringify(body);
          const inPieces = new ReadableStream({
            start(pieces) {
              const say = (words: string): void => pieces.enqueue(new TextEncoder().encode(words));
              say(text.slice(0, 9));
              init.signal?.addEventListener('abort', () => pieces.error(new Error('aborted')));
              if (restAfter === Number.POSITIVE_INFINITY) return;
              time.set(() => {
                say(text.slice(9));
                pieces.close();
              }, restAfter);
            },
          });
          done(
            new Response(status === 304 ? null : restAfter ? inPieces : text, {
              status,
              headers: { date: new Date(time.now).toUTCString(), ...headers },
            }),
          );
        }),
      ...more,
    });
  /** The error of a call, with all waiting in between. */
  const failure = async (call: Promise<unknown>, ms = 120_000): Promise<NetError> => {
    const caught = call.then(
      () => expect.unreachable('should have failed'),
      (error: unknown) => error as NetError,
    );
    await time.pass(ms);
    return caught;
  };

  beforeEach(() => {
    time = new ManualTime();
    seen = [];
    answers = [{}];
    session = { token: 'test-token', secret: 'test-signing-secret' };
    attested = 0;
    nonces = 0;
    net = make();
  });

  it('signs requests of a session exactly as they are sent', async () => {
    answers = [{ body: { rev: 1, results: [], liveVersion: 0 } }];
    await net.call('POST /v1/player/sync', { body: { rev: 0, commands: [] } });
    const [request] = seen;
    expect(request).toMatchObject({
      url: 'https://game.example/v1/player/sync',
      method: 'POST',
      body: '{"rev":0,"commands":[]}',
    });
    const nonce = request!.headers[HEADERS.nonce]!;
    expect(nonce).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
    const { headers } = signRequest(session!, {
      method: 'POST',
      path: '/v1/player/sync',
      body: request!.body,
      now: time.now,
      nonce,
    });
    expect(request!.headers).toMatchObject({ ...headers, [HEADERS.client]: 'ios/1.2.0' });
    expect(request!.headers[HEADERS.integrity]).toBeUndefined();
  });

  it('proves that the app is genuine where that is needed', async () => {
    await net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi' } });
    expect(JSON.parse(Buffer.from(seen[0]!.headers[HEADERS.integrity]!, 'base64url').toString())).toEqual({
      kind: 'dev',
      mac: 'proof',
    });
  });

  it('asks for map packs without telling who asks', async () => {
    answers = [{ body: { id: '12/1/2' } }];
    await net.call('GET /v1/atlas/12/:x/:y', { params: { x: '1', y: '2' } });
    expect(seen[0]!.url).toBe('https://game.example/v1/atlas/12/1/2');
    expect(Object.keys(seen[0]!.headers).sort()).toEqual(['accept', HEADERS.client].sort());
  });

  describe('asks whether a map is still the same', () => {
    const renew = (tag: string | null) => net.renew('GET /v1/atlas/12/:x/:y', { params: { x: '1', y: '2' } }, tag);

    it('and gets it whole the first time, with a name for the next question', async () => {
      answers = [{ body: { id: '12/1/2' }, headers: { etag: '"one"' } }];
      expect(await renew(null)).toEqual({ reply: { id: '12/1/2' }, tag: '"one"' });
      expect(Object.keys(seen[0]!.headers).sort()).toEqual(['accept', HEADERS.client].sort());
    });

    it('and hears nothing when it is', async () => {
      answers = [{ status: 304 }];
      expect(await renew('"one"')).toBeNull();
      expect(seen[0]!.headers).toEqual({
        accept: 'application/json',
        [HEADERS.client]: 'ios/1.2.0',
        'if-none-match': '"one"',
      });
      answers = [{ body: { id: '12/1/2', quiet: [] }, headers: { etag: '"two"' } }];
      expect(await renew('"one"')).toMatchObject({ tag: '"two"' });
      answers = [{ body: { id: '12/1/2' } }];
      expect(await renew('"one"')).toMatchObject({ tag: null });
    });

    it('with the same patience as every other question', async () => {
      answers = ['offline', { status: 503 }, { status: 304 }];
      const reply = renew('"one"');
      await time.pass(20_000);
      expect(await reply).toBeNull();
      expect(seen).toHaveLength(3);
      expect(seen.every(({ headers }) => headers['if-none-match'] === '"one"')).toBe(true);
      answers = [{ status: 429, headers: { 'retry-after': '60' } }];
      expect(await failure(renew('"one"'))).toMatchObject({ status: 429, retryAfter: 60 });
      // nobody has asked for "the same", so this is no answer
      answers = [{ status: 304 }];
      expect(await failure(renew(null))).toMatchObject({ status: 304 });
    });
  });

  it('never sends a place, not even once', async () => {
    const error = await failure(net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi', lat: 1 } as never }));
    expect(error.code).toBe('privacy');
    expect(seen).toHaveLength(0);
  });

  it('needs a session for everything that belongs to somebody', async () => {
    session = null;
    expect(await failure(net.call('GET /v1/player'))).toMatchObject({ code: 'session', status: 401 });
    expect(seen).toHaveLength(0);
  });

  it('repeats questions after a hiccup, but never something that happens twice', async () => {
    answers = ['offline', { status: 503 }, { body: { ok: 'yes' } }];
    const reply = net.call('GET /v1/me');
    await time.pass(20_000);
    expect(await reply).toEqual({ ok: 'yes' });
    expect(seen).toHaveLength(3);
    // a repetition is a new request with its own signature
    expect(new Set(seen.map((r) => r.headers[HEADERS.nonce])).size).toBe(3);

    seen = [];
    answers = [{ status: 503 }];
    expect(await failure(net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi' } }))).toMatchObject({
      status: 503,
    });
    expect(seen).toHaveLength(1);
  });

  it('waits as long as the server asks for, but nobody sleeps for an hour', async () => {
    const busy = (retryAfter: number): Answer => ({ status: 503, body: { error: 'busy', retryAfter } });
    const square = () => net.call('GET /v1/atlas/12/:x/:y', { params: { x: '1', y: '2' } });
    answers = [busy(30), { body: { id: '12/1/2' } }];
    const patient = square();
    await time.pass(29_000);
    expect(seen).toHaveLength(1);
    await time.pass(1_000);
    expect(await patient).toEqual({ id: '12/1/2' });

    seen = [];
    answers = [busy(3_600)];
    expect(await failure(square(), 0)).toMatchObject({ code: 'busy', retryAfter: 3_600 });
    await time.pass(3 * 3_600_000);
    expect(seen).toHaveLength(1);
  });

  it('gives up after a while', async () => {
    answers = ['silence'];
    expect(await failure(net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi' } }))).toMatchObject({
      code: 'timeout',
      status: 0,
    });
    answers = ['offline'];
    seen = [];
    expect(await failure(net.call('GET /v1/me'))).toMatchObject({ code: 'offline' });
    expect(seen.filter((r) => r.url.endsWith('/me'))).toHaveLength(3);
  });

  it('does not wait for ever for an answer that stops in the middle, and hears the next one', async () => {
    answers = [{ body: { rev: 1, results: [] }, restAfter: Number.POSITIVE_INFINITY }, { body: { ok: true } }];
    const sync = failure(net.call('POST /v1/player/sync', { body: { rev: 0, commands: [] } }), 60_000);
    expect(await sync).toMatchObject({ code: 'timeout', status: 0 });
    expect(net.online()).toBe(false);
    await time.pass(5_000);
    expect(net.online()).toBe(true);
    expect(time.waiting).toBe(0);
  });

  it('leaves a large answer on a slow network its time, and does not take that for a wrong clock', async () => {
    let offset = 0;
    net = make({ correctClock: (ms) => (offset += ms) });
    answers = [{ body: { rev: 1, results: [] }, restAfter: 45_000 }];
    const sync = net.call('POST /v1/player/sync', { body: { rev: 0, commands: [] } });
    await time.pass(45_000);
    expect(await sync).toEqual({ rev: 1, results: [] });
    expect(offset).toBe(0);
  });

  it('knows whether the server can be reached, and asks until it is back', async () => {
    const news: boolean[] = [];
    net.onOnline((online) => news.push(online));
    answers = ['offline'];
    await failure(net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi' } }), 60_000);
    expect(net.online()).toBe(false);
    answers = [{ body: { ok: true } }];
    await time.pass(80_000);
    expect(net.online()).toBe(true);
    expect(news).toEqual([false, true]);
    const asked = seen.length;
    await time.pass(600_000);
    expect(seen).toHaveLength(asked);
  });

  it('keeps the words of the server when it says no', async () => {
    answers = [{ status: 409, body: { error: 'monthlyCap', message: 'Enough for this month' } }];
    expect(
      await failure(net.call('POST /v1/shop/orders', { body: { offerId: 'x', forPlayerId: 'y', provider: 'google' } })),
    ).toMatchObject({
      code: 'monthlyCap',
      message: 'Enough for this month',
      status: 409,
    });
    answers = [{ status: 429, body: '', headers: { 'retry-after': '40' } }];
    expect(await failure(net.call('GET /v1/me'))).toMatchObject({ code: 'http429', retryAfter: 40 });
  });

  it('does not take the login page of a hotel for an answer', async () => {
    answers = [{ body: '<html>Welcome to our Wi-Fi</html>' }];
    expect(await failure(net.call('GET /v1/me'))).toMatchObject({ code: 'badReply' });
  });

  it('corrects a wrong clock and signs again', async () => {
    const minutes = 60_000;
    answers = [
      { status: 401, body: { error: 'clock' }, headers: { date: new Date(time.now + 40 * minutes).toUTCString() } },
      { body: { fine: true } },
    ];
    expect(await net.call('GET /v1/me')).toEqual({ fine: true });
    expect(Number(seen[1]!.headers[HEADERS.timestamp]) - Number(seen[0]!.headers[HEADERS.timestamp])).toBe(
      40 * minutes,
    );
  });

  it('tells the clock of the app about it when there is one', async () => {
    let offset = 0;
    net = make({ now: () => time.now + offset, correctClock: (ms) => (offset += ms) });
    answers = [{ headers: { date: new Date(time.now - 3_600_000).toUTCString() } }];
    await net.call('GET /v1/me');
    expect(offset).toBe(-3_600_000);
    // the Date header has whole seconds only, so small differences are left alone
    answers = [{ headers: { date: new Date(time.now - 3_600_000 + 9_000).toUTCString() } }];
    await net.call('GET /v1/me');
    expect(offset).toBe(-3_600_000);
  });

  it('signs every question again that was under way when the first answer has put the clock right', async () => {
    let offset = -3 * 86_400_000;
    let corrections = 0;
    net = make({
      now: () => time.now + offset,
      correctClock(ms) {
        offset += ms;
        corrections++;
      },
    });
    const date = new Date(time.now).toUTCString();
    const no = { status: 401, body: { error: 'clock' }, headers: { date } };
    answers = [no, no, no, { body: { fine: true }, headers: { date } }];
    const all = Promise.all([net.call('GET /v1/me'), net.call('GET /v1/player'), net.call('GET /v1/me')]);
    await settled();
    expect(await all).toEqual([{ fine: true }, { fine: true }, { fine: true }]);
    expect(corrections).toBe(1);
    expect(Math.abs(offset)).toBeLessThan(1_000);
  });

  it('does not take the hour for a wrong clock in which the phone has slept between question and answer', async () => {
    let offset = 0;
    let wake = (): void => undefined;
    const date = new Date(time.now).toUTCString();
    net = make({
      now: () => time.now + offset,
      correctClock: (ms) => (offset += ms),
      fetch: () => new Promise((done) => (wake = () => done(new Response('{}', { headers: { date } })))),
    });
    const question = net.call('GET /v1/me');
    await settled();
    time.now += 3_600_000;
    wake();
    await question;
    expect(offset).toBe(0);
  });

  it('does not turn in circles when the clock cannot be repaired', async () => {
    answers = [{ status: 401, body: { error: 'clock' } }];
    expect(await failure(net.call('GET /v1/me'))).toMatchObject({ code: 'clockWrong' });
    expect(seen).toHaveLength(1);
  });

  it('registers its proof key again when the server does not know it', async () => {
    answers = [{ status: 403, body: { error: 'integrity' } }, { body: { ok: true } }];
    await net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi' } });
    expect(attested).toBe(1);
    answers = [{ status: 403, body: { error: 'integrity' } }];
    expect(await failure(net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi' } }))).toMatchObject({
      code: 'integrity',
    });
    expect(attested).toBe(2);
  });

  it('says once when the server has forgotten the session', async () => {
    let signedOut = 0;
    net.onSignedOut(() => signedOut++);
    answers = [{ status: 401, body: { error: 'session' } }];
    await failure(net.call('GET /v1/me'));
    expect(signedOut).toBe(1);
  });

  it('is quiet after it was thrown away', async () => {
    answers = ['offline'];
    await failure(net.call('POST /v1/gifts', { body: { to: 'x', emote: 'hi' } }), 100);
    net.dispose();
    await settled();
    expect(time.waiting).toBe(0);
  });
});
