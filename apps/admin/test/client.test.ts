/** The client in front of the fake server, which checks every signature with node:crypto. */
import { HEADERS, HOUR } from '@game/core';
import { describe, expect, it } from 'vitest';
import { Failure, isAbort } from '../src/api/failure.ts';
import { CODE, emailOf, failureOf, openConsole, PASSWORD } from './support/console.ts';

const json = (status: number, body: unknown): Response => new Response(JSON.stringify(body), { status });
const lost = (): never => {
  throw new TypeError('fetch failed');
};
const paths = (sent: ReadonlyArray<{ method: string; url: string }>): string[] =>
  sent.map((s) => `${s.method} ${s.url}`);

describe('requests', () => {
  it('are accepted by a server that checks signatures', async () => {
    const { client, signIn } = openConsole();
    await signIn('owner');
    expect(await client.call('GET /admin/api/me')).toMatchObject({ email: emailOf('owner'), role: 'owner' });
  });

  it('put parameters, query and body where the contract wants them', async () => {
    const { client, sent, signIn, server } = openConsole();
    await signIn('support');
    const { id } = server.store.players[0]!.state;
    await client.call('GET /admin/api/players', { query: { query: 'a b&c', cursor: undefined } });
    await client.call('POST /admin/api/players/:id/suspend', {
      params: { id },
      body: { suspended: true, reason: 'Three accounts in turns', why: 'robot' },
    });
    const search = new URL(sent[1]!.url, 'http://console');
    expect([search.pathname, ...search.searchParams]).toEqual(['/admin/api/players', ['query', 'a b&c']]);
    expect(paths(sent).at(-1)).toBe(`POST /admin/api/players/${id}/suspend`);
    expect(sent[2]!.headers['content-type']).toBe('application/json');
    expect(sent[2]!.init.body).toBe('{"suspended":true,"reason":"Three accounts in turns","why":"robot"}');
    expect(server.store.players[0]!.suspended).toBe(true);
  });

  it('take no cookies along, are never cached and never follow a redirect', async () => {
    const { client, sent, signIn } = openConsole();
    await signIn('viewer');
    await client.call('GET /admin/api/health');
    for (const { init } of sent)
      expect(init).toMatchObject({ credentials: 'omit', cache: 'no-store', redirect: 'error' });
  });

  it('are signed, except for signing in and the public list of assets', async () => {
    const { client, sent, signIn } = openConsole();
    await client.call('GET /v1/assets/manifest');
    await signIn('viewer');
    await client.call('GET /admin/api/assets');
    expect(sent.map((s) => HEADERS.signature in s.headers)).toEqual([false, false, true]);
    expect(sent.map((s) => 'authorization' in s.headers)).toEqual([false, false, true]);
  });

  it('are not even sent when nobody is signed in', async () => {
    const { client, sent } = openConsole();
    expect(await failureOf(client.call('GET /admin/api/me'))).toMatchObject({ kind: 'session' });
    expect(sent).toHaveLength(0);
  });
});

describe('a wrong clock on the desk', () => {
  it('costs one more request and is then known', async () => {
    const { client, sent, signIn } = openConsole({ now: () => Date.now() + 3 * HOUR });
    await signIn('owner');
    await client.call('GET /admin/api/me');
    await client.call('GET /admin/api/health');
    // The answer to the sign-in has already told the time of the server.
    expect(sent).toHaveLength(3);
  });

  it('is corrected when the server refuses the time', async () => {
    let ahead = 0;
    const { client, sent, signIn } = openConsole({ now: () => Date.now() + ahead });
    await signIn('owner');
    ahead = 2 * HOUR;
    expect(await client.call('GET /admin/api/me')).toMatchObject({ role: 'owner' });
    await client.call('GET /admin/api/health');
    expect(paths(sent)).toEqual([
      'POST /admin/api/login',
      'GET /admin/api/me',
      'GET /admin/api/me',
      'GET /admin/api/health',
    ]);
  });

  it('is not tried for ever', async () => {
    const { client, sent, sessions, signIn } = openConsole({
      answer: ({ url }) => (url === '/admin/api/me' ? json(401, { error: 'clock', message: '' }) : undefined),
    });
    await signIn('owner');
    expect(await failureOf(client.call('GET /admin/api/me'))).toMatchObject({ kind: 'session', code: 'clock' });
    expect(sent).toHaveLength(3);
    expect(sessions.get()).toBeNull();
  });
});

describe('a lost connection', () => {
  it('is worth a second try for something that only reads', async () => {
    const { client, sent, signIn } = openConsole({ answer: (_, count) => (count === 2 ? lost() : undefined) });
    await signIn('viewer');
    expect(await client.call('GET /admin/api/health')).toMatchObject({ ok: true });
    expect(sent).toHaveLength(3);
  });

  it('never sends a change twice, because the first one may have arrived', async () => {
    const { client, sent, signIn, server } = openConsole({ answer: (_, count) => (count === 2 ? lost() : undefined) });
    await signIn('support');
    const { id } = server.store.players[0]!.state;
    const grants = [{ type: 'buttons' as const, amount: 50 }];
    const give = client.call('POST /admin/api/players/:id/grant', {
      params: { id },
      body: { grants, reason: 'Lost a reward' },
    });
    expect(await failureOf(give)).toMatchObject({ kind: 'offline', status: 0 });
    expect(sent).toHaveLength(2);
  });

  it('keeps the session', async () => {
    const { client, sessions, signIn } = openConsole({ answer: (_, count) => (count > 1 ? lost() : undefined) });
    await signIn('viewer');
    expect(await failureOf(client.call('GET /admin/api/health'))).toMatchObject({ kind: 'offline' });
    expect(sessions.get()).not.toBeNull();
  });
});

describe('refusals', () => {
  it('end the session when the server does not know it any more', async () => {
    const { client, sessions, server, signIn } = openConsole();
    await signIn('editor');
    server.store.sessions.clear();
    expect(await failureOf(client.call('GET /admin/api/live'))).toMatchObject({ kind: 'session', code: 'session' });
    expect(sessions.get()).toBeNull();
    expect(sessions.farewell).toBe('expired');
  });

  it('about what somebody has typed do not end it', async () => {
    const { client, sessions, signIn } = openConsole();
    await signIn('editor');
    const body = { current: 'not my password', next: 'a much better password' };
    expect(await failureOf(client.call('POST /admin/api/password', { body }))).toMatchObject({
      kind: 'refused',
      status: 401,
      code: 'credentials',
    });
    expect(sessions.get()).not.toBeNull();
  });

  it('of a wrong password look like wrong input, not like an ended session', async () => {
    const { client } = openConsole();
    const body = { email: emailOf('owner'), password: 'something else', otp: CODE };
    expect(await failureOf(client.call('POST /admin/api/login', { body }))).toMatchObject({ kind: 'refused' });
  });

  it('say how long to wait after too many tries', async () => {
    const { client } = openConsole();
    const login = (password: string): Promise<unknown> =>
      client.call('POST /admin/api/login', { body: { email: emailOf('owner'), password, otp: CODE } });
    for (let i = 0; i < 5; i++) await failureOf(login('something else'));
    expect(await failureOf(login(PASSWORD))).toMatchObject({ kind: 'tooMany', retryAfter: 15 * 60 });
  });

  it('name a missing right, a missing thing and a conflict', async () => {
    const { client, signIn, server } = openConsole();
    await signIn('support');
    expect(await failureOf(client.call('GET /admin/api/audit'))).toMatchObject({ kind: 'forbidden' });
    const params = { id: 'nobody' };
    expect(await failureOf(client.call('GET /admin/api/players/:id', { params }))).toMatchObject({ kind: 'notFound' });
    await signIn('editor');
    const body = { ...server.store.live, version: 3 };
    expect(await failureOf(client.call('PUT /admin/api/live', { body }))).toMatchObject({ kind: 'conflict' });
  });

  it('bring the problems that the content check has found', async () => {
    const { client, signIn, server } = openConsole();
    await signIn('editor');
    const { live } = server.store;
    const window = { start: '02-01', end: '02-03' };
    const festival = { id: 'empty', name: '', tagline: '', description: '', window, theme: { icon: 'x' } };
    const events = [{ ...festival, species: [], spawnShare: 0, quests: [] }];
    const failure = (await failureOf(client.call('PUT /admin/api/live', { body: { ...live, events } }))) as Failure;
    expect(failure.kind).toBe('refused');
    expect(failure.problems).toContainEqual({ level: 'error', where: 'festival empty name', message: 'is empty' });
  });

  it('of a proxy that answers with a web page are still understood', async () => {
    const page = '<html><body>502 Bad Gateway</body></html>';
    const { client, signIn } = openConsole({
      answer: ({ url }) => (url === '/admin/api/health' ? new Response(page, { status: 502 }) : undefined),
    });
    await signIn('viewer');
    expect(await failureOf(client.call('GET /admin/api/health'))).toMatchObject({ kind: 'server', status: 502 });
  });

  it('are not made up when the page has stopped waiting', async () => {
    const { client, signIn, sessions } = openConsole();
    await signIn('viewer');
    const error = await failureOf(client.call('GET /admin/api/health', { signal: AbortSignal.abort() }));
    expect(error).not.toBeInstanceOf(Failure);
    expect(isAbort(error)).toBe(true);
    expect(sessions.get()).not.toBeNull();
  });
});
