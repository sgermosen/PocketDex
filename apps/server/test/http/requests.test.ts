import { SIGNATURE_WINDOW_MS } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld({ env: { ADMIN_ORIGIN: 'https://console.example.com' } });
});
afterAll(() => world?.close());

describe('signed requests', () => {
  it('work only once', async () => {
    const phone = await world.parent();
    const nonce = 'a'.repeat(32);
    const timestamp = world.clock.now();
    expect((await phone.call('GET /v1/me', { nonce, timestamp })).status).toBe(200);
    expect(await phone.call('GET /v1/me', { nonce, timestamp })).toMatchObject({ status: 401, error: 'replay' });
    // the same nonce on another phone is no problem
    const other = await world.parent();
    expect((await other.call('GET /v1/me', { nonce, timestamp })).status).toBe(200);
  });

  it('are used up by the first of many copies that arrive together', async () => {
    const phone = await world.parent();
    const copies = await Promise.all(
      Array.from({ length: 10 }, () =>
        phone.call('GET /v1/me', { nonce: 'b'.repeat(32), timestamp: world.clock.now() }),
      ),
    );
    expect(copies.map((c) => c.status).sort()).toEqual([200, ...Array<number>(9).fill(401)]);
  });

  it('cannot be changed on the way', async () => {
    const phone = await world.parent();
    const wrong = { status: 401, error: 'signature' };
    expect(
      await phone.call('PATCH /v1/family', { body: { name: 'Pirates' }, signedBody: { name: 'Friends' } }),
    ).toMatchObject(wrong);
    const timestamp = world.clock.now();
    const nonce = 'c'.repeat(32);
    const signed = await phone.send('GET', '/v1/family/report?days=3', undefined, { timestamp, nonce, signature: 'x' });
    expect(signed).toMatchObject(wrong);
    expect(await phone.call('GET /v1/me', { secret: 'something else' })).toMatchObject(wrong);
    expect(await phone.call('GET /v1/me', { signature: '' })).toMatchObject(wrong);
    expect(await phone.call('GET /v1/me', { nonce: 'short' })).toMatchObject(wrong);
    expect(await phone.call('GET /v1/me', { headers: { 'x-game-timestamp': '' } })).toMatchObject(wrong);
    expect((await phone.ok('GET /v1/me')).family.name).not.toBe('Pirates');
  });

  it('are bound to method, path and query', async () => {
    const phone = await world.parent();
    const { headers } = await captured(phone, 'GET', '/v1/family/report?days=3');
    const send = (method: 'GET' | 'DELETE', url: string) => world.app.inject({ method, url, headers });
    expect((await send('GET', '/v1/family/report?days=30')).json()).toMatchObject({ error: 'signature' });
    expect((await send('GET', '/v1/sessions')).json()).toMatchObject({ error: 'signature' });
    // the query is not normalised either
    expect((await send('GET', '/v1/family/report?days=%33')).json()).toMatchObject({ error: 'signature' });
    expect((await send('GET', '/v1/family/report?days=3')).statusCode).toBe(200);
  });

  it('have to be of now, and the answer says what time it is', async () => {
    const phone = await world.parent();
    for (const timestamp of [
      world.clock.now() - SIGNATURE_WINDOW_MS - 1,
      world.clock.now() + SIGNATURE_WINDOW_MS + 1,
    ]) {
      const answer = await phone.call('GET /v1/me', { timestamp });
      expect(answer).toMatchObject({ status: 401, error: 'clock' });
      expect(answer.headers.date).toBeTruthy();
    }
    expect((await phone.call('GET /v1/me', { timestamp: world.clock.now() - SIGNATURE_WINDOW_MS + 1000 })).status).toBe(
      200,
    );
  });

  it('need a known session', async () => {
    const phone = await world.parent();
    const none = { status: 401, error: 'session' };
    expect(await world.phone().call('GET /v1/me')).toMatchObject(none);
    expect(await phone.call('GET /v1/me', { token: 'x'.repeat(43) })).toMatchObject(none);
    expect(
      await phone.call('GET /v1/me', { headers: { authorization: `Basic ${phone.session!.token}` } }),
    ).toMatchObject(none);
  });

  it('of a paused player only allow to leave', async () => {
    const parent = await world.parent();
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [parent.id]);
    expect(await parent.call('GET /v1/player')).toMatchObject({ status: 403, error: 'suspended' });
    expect(await parent.call('POST /v1/player/sync', { body: { rev: 1, commands: [] } })).toMatchObject({
      status: 403,
      error: 'suspended',
    });
    expect((await parent.call('GET /v1/me')).status).toBe(200);
    expect((await parent.call('GET /v1/account/export')).status).toBe(200);
    expect((await parent.call('DELETE /v1/account', { body: { password: parent.password } })).status).toBe(200);
  });
});

/** The headers of a request that was sent to nowhere. */
async function captured(
  phone: Awaited<ReturnType<World['parent']>>,
  method: string,
  path: string,
): Promise<{ headers: Record<string, string> }> {
  let headers: Record<string, string> = {};
  const app = {
    inject: async (request: { headers: Record<string, string> }) => {
      headers = request.headers;
      return { headers: {}, statusCode: 200, body: '' };
    },
  };
  await Object.assign(Object.create(phone) as typeof phone, { app }).send(method, path);
  return { headers };
}

describe('errors', () => {
  it('all look the same', async () => {
    const parent = await world.parent();
    const answers = await Promise.all([
      parent.send('GET', '/v1/nothing-here'),
      parent.send('POST', '/v1/auth/login', { email: 'a@example.com' }),
      parent.call('GET /v1/me', { signature: 'x' }),
      parent.send('GET', '/v1/family/players/not-an-id/safety'),
    ]);
    expect(answers.map((a) => a.status)).toEqual([404, 400, 401, 400]);
    for (const { body, headers } of answers) {
      expect(Object.keys(body as object).sort()).toEqual(['error', 'message']);
      expect(headers['content-type']).toContain('application/json');
      expect(headers['cache-control']).toBe('no-store');
    }
  });

  it('of our own come with a reference and without details', async () => {
    const parent = await world.parent();
    const { query } = world.db;
    world.db.query = async () => {
      throw Object.assign(new Error('relation "secrets" does not exist'), {
        detail: 'Key (email)=(someone@example.com) exists',
        code: '42P01',
      });
    };
    const answer = await parent.call('GET /v1/me');
    world.db.query = query;
    expect(answer).toMatchObject({ status: 500, error: 'internal' });
    expect(JSON.stringify(answer.body)).not.toMatch(/relation|someone/);
    const reference = /reference ([\w-]+)/.exec((answer.body as unknown as { message: string }).message)![1]!;
    const line = world.log.find((l) => l.includes('unexpected error') && l.includes(reference))!;
    expect(line).toContain('42P01');
    expect(line).not.toContain('someone@example.com');
  });

  it.each([
    ['no JSON', { payload: '{"email":', type: 'application/json' }, 400, 'invalid'],
    ['a form', { payload: 'email=a@example.com', type: 'application/x-www-form-urlencoded' }, 415, 'invalid'],
    ['a poisoned prototype', { payload: '{"__proto__":{"role":"adult"}}', type: 'application/json' }, 400, 'invalid'],
    [
      'too much',
      { payload: JSON.stringify({ email: 'x'.repeat(300_000) }), type: 'application/json' },
      413,
      'tooLarge',
    ],
  ])('answer a body with %s', async (_, { payload, type }, status, error) => {
    const answer = await world.app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      headers: { 'content-type': type },
      payload,
    });
    expect(answer.statusCode).toBe(status);
    expect(answer.json()).toMatchObject({ error });
  });
});

describe('browsers', () => {
  const ask = (origin: string, method: 'GET' | 'OPTIONS' = 'GET') =>
    world.app.inject({
      method,
      url: '/v1/live',
      headers: {
        origin,
        host: 'play.example.com',
        ...(method === 'OPTIONS'
          ? { 'access-control-request-method': 'POST', 'access-control-request-headers': 'x-game-nonce' }
          : {}),
      },
    });

  it('may only come from the console', async () => {
    const known = await ask('https://console.example.com');
    expect(known.headers['access-control-allow-origin']).toBe('https://console.example.com');
    expect(known.headers['access-control-expose-headers']).toContain('date');
    expect((await ask('https://console.example.com', 'OPTIONS')).headers['access-control-allow-headers']).toContain(
      'x-game-nonce',
    );
    const foreign = await ask('https://evil.example.org');
    expect(foreign.statusCode).toBe(403);
    expect(foreign.headers['access-control-allow-origin']).toBeUndefined();
    // the console of the same server, and phones that open a line, name the server itself
    expect((await ask('https://play.example.com')).statusCode).toBe(200);
  });

  it('are told to run nothing and to show nothing in a frame', async () => {
    const { headers } = await world.app.inject('/v1/live');
    expect(headers['content-security-policy']).toContain("default-src 'none'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });
});
