import { once } from 'node:events';
import type { ClientRequest, IncomingMessage, ServerResponse } from 'node:http';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

/** The real limits, on a real port: whoever stands in front of us says where a request comes from. */
let world: World;
let port: number;
beforeAll(async () => {
  world = await startWorld({ env: { RATE_LIMIT_SCALE: '1', TRUST_PROXY: '1' } });
  await world.app.listen({ port: 0, host: '127.0.0.1' });
  ({ port } = world.app.server.address() as AddressInfo);
});
afterAll(() => world?.close());

const WHOLE_GAME = 4 * 1024 * 1024;
const NOBODY = 'x'.repeat(43);
const send = (url: string, payload: string, headers: Record<string, string> = {}, network = '203.0.113.7') =>
  world.app.inject({
    method: 'POST',
    url,
    remoteAddress: network,
    headers: { 'content-type': 'application/json', ...headers },
    payload,
  });

describe('what a body says is read', () => {
  it('only for somebody with a session', async () => {
    for (const url of ['/v1/player/sync', '/v1/player/import', '/v1/gifts', '/admin/api/password'])
      expect((await send(url, 'no JSON', { authorization: `Bearer ${NOBODY}` })).json(), url).toMatchObject({
        error: 'session',
      });
  });

  it('only when its sender may still ask', async () => {
    const network = '198.51.100.7';
    const forgot = (payload: string) => send('/v1/auth/forgot', payload, {}, network);
    for (let i = 0; i < 20; i++) expect((await forgot('no JSON')).json()).toMatchObject({ error: 'invalid' });
    expect((await forgot('no JSON')).json()).toMatchObject({ error: 'slowDown' });
  });
});

describe('a phone without a session', () => {
  const counted = (route: string, id: string) => world.services.limiter.count(`${route}:device:${id}`);

  it('is counted when it says in the right form which one it is', async () => {
    const wrong = `${'a'.repeat(20)} `;
    const ask = async (deviceId: string) =>
      (await send('/v1/device/challenge', JSON.stringify({ deviceId }))).statusCode;
    for (let i = 0; i < 40; i++) expect(await ask(wrong)).toBe(400);
    expect(counted('POST /v1/device/challenge', wrong)).toBe(0);
    const phone = 'b'.repeat(20);
    for (let i = 0; i < 30; i++) expect(await ask(phone)).toBe(200);
    expect(await ask(phone)).toBe(429);
  });

  it('is not remembered when its network has already asked too often', async () => {
    const network = '198.51.100.8';
    const register = (deviceId: string) => send('/v1/auth/register', JSON.stringify({ deviceId }), {}, network);
    for (let i = 0; i < 100; i++) expect((await register(`${i}`.padStart(20, '0'))).statusCode).toBe(400);
    expect(counted('POST /v1/auth/register', '99'.padStart(20, '0'))).toBe(1);
    const late = 'c'.repeat(20);
    expect((await register(late)).statusCode).toBe(429);
    expect(counted('POST /v1/auth/register', late)).toBe(0);
  });
});

describe('the size of a body', () => {
  it.each([
    ['/v1/auth/login', 16, false],
    ['/v1/auth/login', 17, true],
    ['/v1/device/attest', 90, false],
    ['/v1/store/apple/notifications', 200, false],
    ['/v1/store/google/notifications', 17, true],
    ['/v1/family', 200, false],
    ['/v1/family', 300, true],
    ['/v1/player/sync', 500, false],
    ['/v1/player/import', 4_000, false],
    ['/v1/player/import', 4_100, true],
    ['/v1/nothing-here', 17, true],
  ])('%s takes %i KB: too much is %s', async (url, kilobytes, tooMuch) => {
    const method = url === '/v1/family' ? 'PATCH' : 'POST';
    const answer = await world.app.inject({
      method,
      url,
      headers: { 'content-type': 'application/json' },
      payload: JSON.stringify('x'.repeat(kilobytes * 1024 - 2)),
    });
    expect(answer.statusCode === 413).toBe(tooMuch);
  });

  it('of a letter from a store may be large, so a network has only so many of them', async () => {
    const letter = () => send('/v1/store/apple/notifications', '{"signedPayload":"x"}', {}, '198.51.100.9');
    const answers = await Promise.all(Array.from({ length: 601 }, letter));
    expect(answers.filter(({ statusCode }) => statusCode === 429)).toHaveLength(1);
  });
});

describe('large bodies on their way at the same moment', () => {
  const open: Array<{ call: ClientRequest; reply: ServerResponse }> = [];
  /** Says that so many bytes are coming, sends a few of them and stops. null: does not even say how many. */
  async function begin(network: string, size: number | null = WHOLE_GAME): Promise<string> {
    const length = size === null ? { 'transfer-encoding': 'chunked' } : { 'content-length': String(size) };
    const call = request({
      port,
      method: 'POST',
      path: '/v1/player/import',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': network, ...length },
    });
    const answer = new Promise<IncomingMessage>((resolve) => call.once('response', resolve));
    call.on('error', () => {});
    call.write('{"state":');
    const [, reply] = (await once(world.app.server, 'request')) as [IncomingMessage, ServerResponse];
    open.push({ call, reply });
    await nextTurn();
    if (!reply.writableEnded) return 'waits';
    const { statusCode, headers } = await answer;
    return `${statusCode}, again in ${headers['retry-after']} s`;
  }
  const NO_ROOM = '503, again in 5 s';
  async function hangUp(count = open.length): Promise<void> {
    for (const { call, reply } of open.splice(0, count)) {
      const noticed = reply.closed ? null : once(reply, 'close');
      call.destroy();
      await noticed;
    }
    await nextTurn();
  }

  it('have only so much room for each network, and whoever hangs up makes room again', async () => {
    for (let i = 0; i < 4; i++) expect(await begin(`203.0.113.${i}`)).toBe('waits');
    expect(await begin('203.0.113.9')).toBe(NO_ROOM);
    expect(await begin('203.0.113.9', null)).toBe(NO_ROOM);
    expect(await begin('192.0.2.9')).toBe('waits');
    // what is small never waits for room
    expect((await send('/v1/auth/login', '{}', {}, '203.0.113.9')).statusCode).toBe(400);
    await hangUp(1);
    expect(await begin('203.0.113.9', null)).toBe('waits');
    expect(await begin('203.0.113.9')).toBe(NO_ROOM);
    await hangUp();
  });

  it('have only so much room together', async () => {
    for (let i = 0; i < 32; i++) expect(await begin(`198.51.${i >> 2}.7`)).toBe('waits');
    expect(await begin('192.0.2.9')).toBe(NO_ROOM);
    await hangUp();
    expect(await begin('192.0.2.9')).toBe('waits');
    await hangUp();
  });

  it('leave their room when they have been answered', async () => {
    const game = JSON.stringify('x'.repeat(WHOLE_GAME - 2));
    for (let i = 0; i < 6; i++) expect((await send('/v1/player/import', game, {}, '192.0.2.200')).statusCode).toBe(401);
  });
});
