/**
 * The stand-in for the server has to be as strict as the contract. Otherwise a console that works in front of it would
 * say nothing about the real one.
 */
import { content } from '@game/content';
import type { AdminRole, Grant, Page, PauseRequest, RouteBody } from '@game/core';
import { ADMIN_ACCESS, ADMIN_ROLES, adminMay, DAY, HEADERS, MINUTE } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { GuardedRoute } from '../src/api/context.tsx';
import type { Failure } from '../src/api/failure.ts';
import { signedHeaders } from '../src/api/sign.ts';
import { describeDetail } from '../src/lib/audit.ts';
import { oneTimeCode } from './fake/totp.ts';
import { applyCommand } from './fake/world.ts';
import { createFakeServer } from './fake-server.ts';
import type { Console } from './support/console.ts';
import { CODE, emailOf, failureOf, openConsole, PASSWORD } from './support/console.ts';

type AnyCall = (route: GuardedRoute, options?: object) => Promise<unknown>;

describe('roles', () => {
  /** A request that succeeds for everybody who may send it. */
  const requestFor = ({ server: { store } }: Console, role: AdminRole): Partial<Record<GuardedRoute, object>> => {
    const player = { params: { id: store.players[0]!.state.id } };
    const theirGrant = store.pending.find((g) => g.requestedBy !== emailOf(role))!;
    const paid = store.orders.find((o) => o.status === 'granted')!;
    return {
      'POST /admin/api/otp/confirm': { body: { otp: CODE, password: PASSWORD } },
      'POST /admin/api/password': { body: { current: PASSWORD, next: PASSWORD } },
      'GET /admin/api/players/:id': player,
      'POST /admin/api/players/:id/grant': {
        ...player,
        body: { grants: [{ type: 'buttons', amount: 5 }], reason: 'Lost a reward' },
      },
      'POST /admin/api/players/:id/suspend': {
        ...player,
        body: { suspended: true, reason: 'Three in turns', why: 'robot' },
      },
      'POST /admin/api/players/:id/suspend-family': {
        ...player,
        body: { suspended: false, reason: 'It was a mistake' },
      },
      'POST /admin/api/grants/:id': { params: { id: theirGrant.id }, body: { approve: true } },
      'POST /admin/api/risk/:id': { ...player, body: { decision: 'clear', note: 'Shared phone' } },
      'POST /admin/api/orders/:id/refund': { params: { id: paid.id }, body: { reason: 'Bought twice' } },
      'PUT /admin/api/live': { body: store.live },
      'POST /admin/api/staff': { body: { email: 'new@example.com', role: 'viewer' } },
      'PATCH /admin/api/staff/:id': { params: { id: store.staff[0]!.id }, body: { role: 'viewer' } },
    };
  };

  it.each(ADMIN_ROLES)('%s may do what the contract says, and nothing else', async (role) => {
    const opened = openConsole();
    await opened.signIn(role);
    const call = opened.client.call.bind(opened.client) as unknown as AnyCall;
    const requests = requestFor(opened, role);
    const last: GuardedRoute = 'POST /admin/api/logout';
    const others = (Object.keys(ADMIN_ACCESS) as GuardedRoute[]).filter((route) => route !== last);
    for (const route of [...others, last]) {
      const allowed = adminMay(role, route);
      const result = await call(route, requests[route] ?? {}).then(
        () => 'done',
        (failure: Failure) => failure.kind,
      );
      expect([route, result]).toEqual([route, allowed ? 'done' : 'forbidden']);
    }
  });
});

describe('signatures', () => {
  const start = async () => {
    const opened = openConsole();
    const session = await opened.signIn('viewer');
    const url = '/admin/api/me';
    const send = async (headers: Record<string, string>, body = ''): Promise<unknown> => {
      const reply = opened.server.handle({ method: 'GET', url, headers, body });
      return reply.status === 200 ? 'fine' : (JSON.parse(reply.body) as { error: string }).error;
    };
    return { session, send, sign: (options = {}) => signedHeaders(session, 'GET', url, '', options) };
  };

  it('are good for exactly one request', async () => {
    const { send, sign } = await start();
    const headers = await sign();
    expect(await send(headers)).toBe('fine');
    expect(await send(headers)).toBe('replay');
  });

  it('do not fit to another body, another secret or another session', async () => {
    const { session, send, sign } = await start();
    expect(await send(await sign(), '{"extra":1}')).toBe('signature');
    const guessed = await signedHeaders({ ...session, secret: 'guessed' }, 'GET', '/admin/api/me', '');
    expect(await send(guessed)).toBe('signature');
    expect(await send({ ...(await sign()), authorization: 'Bearer somebody' })).toBe('session');
    expect(await send({})).toBe('session');
  });

  it('get old', async () => {
    const { send, sign } = await start();
    expect(await send(await sign({ now: Date.now() - 6 * MINUTE }))).toBe('clock');
    expect(await send({ ...(await sign()), [HEADERS.timestamp]: 'now' })).toBe('clock');
  });

  it('need a nonce that is hard to guess', async () => {
    const { send, sign } = await start();
    expect(await send(await sign({ nonce: '1' }))).toBe('replay');
  });
});

describe('the first visit', () => {
  it('has to change the password and link an app before anything else', async () => {
    const server = createFakeServer({
      accounts: [
        { email: emailOf('support'), role: 'support', fresh: true },
        { email: emailOf('owner'), role: 'owner' },
        { email: emailOf('editor'), role: 'editor' },
      ],
      password: PASSWORD,
      families: 6,
    });
    const opened = openConsole({ answer: () => undefined });
    const { client, sessions } = opened;
    // The same console, but in front of a server where the account is new.
    Object.assign(opened.server, { fetch: server.fetch });
    const email = emailOf('support');
    const login = (password: string, otp?: string) =>
      client.call('POST /admin/api/login', { body: { email, password, ...(otp ? { otp } : {}) } });

    const session = await login(PASSWORD);
    expect(session).toMatchObject({ needsOtpSetup: true, needsPasswordChange: true });
    sessions.start(session);
    expect(await failureOf(client.call('GET /admin/api/players'))).toMatchObject({ kind: 'forbidden' });

    const next = 'the kite is in the tree';
    await client.call('POST /admin/api/password', { body: { current: PASSWORD, next } });
    const { secret, uri } = await client.call('POST /admin/api/otp/setup');
    expect(new URL(uri).searchParams.get('secret')).toBe(secret);
    const wrong = client.call('POST /admin/api/otp/confirm', { body: { otp: '000000' } });
    expect(await failureOf(wrong)).toMatchObject({ kind: 'refused', code: 'code' });
    const otp = oneTimeCode(secret, Date.now());
    const { recoveryCodes } = await client.call('POST /admin/api/otp/confirm', { body: { otp } });
    expect(new Set(recoveryCodes).size).toBe(10);
    expect(await client.call('GET /admin/api/me')).toMatchObject({ needsOtpSetup: false, needsPasswordChange: false });
    await client.call('GET /admin/api/players');

    expect(await failureOf(login(PASSWORD, otp))).toMatchObject({ code: 'credentials' });
    expect(await failureOf(login(next))).toMatchObject({ code: 'credentials' });
    expect(await login(next, recoveryCodes[0]!)).toMatchObject({ needsOtpSetup: false });
    expect(await failureOf(login(next, recoveryCodes[0]!))).toMatchObject({ code: 'credentials' });
  });

  it('is the only time that an app is linked without the password', async () => {
    const { client, signIn } = openConsole();
    await signIn('viewer');
    await client.call('POST /admin/api/otp/setup');
    const link = (password?: string) =>
      client.call('POST /admin/api/otp/confirm', { body: { otp: CODE, ...(password ? { password } : {}) } });
    for (const guess of [undefined, 'not my password'])
      expect(await failureOf(link(guess))).toMatchObject({ kind: 'refused', code: 'credentials' });
    expect((await link(PASSWORD)).recoveryCodes).toHaveLength(10);
  });

  it('ends for everybody else who is signed in with this account when the app is linked', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('viewer');
    await signIn('viewer');
    expect(server.store.sessions.size).toBe(2);
    await client.call('POST /admin/api/otp/setup');
    await client.call('POST /admin/api/otp/confirm', { body: { otp: CODE, password: PASSWORD } });
    expect(server.store.sessions.size).toBe(1);
    expect(await client.call('GET /admin/api/me')).toMatchObject({ email: emailOf('viewer') });
  });
});

describe('the team', () => {
  const start = async () => {
    const opened = openConsole();
    const person = (role: AdminRole) => opened.server.store.staff.find((s) => s.email === emailOf(role))!;
    const change = (role: AdminRole, body: RouteBody<'PATCH /admin/api/staff/:id'>) =>
      opened.client.call('PATCH /admin/api/staff/:id', { params: { id: person(role).id }, body });
    return { ...opened, person, change };
  };

  it('gets a new password from an owner: shown once, nobody stays signed in, and the app is still linked', async () => {
    const { client, server, signIn, person, change } = await start();
    await signIn('viewer');
    await signIn('owner');
    const { oneTimePassword, ...member } = await change('viewer', { newPassword: true });
    expect(oneTimePassword).toMatch(/^([B-Z2-9]{5}-){3}[B-Z2-9]{5}$/);
    expect(member).toMatchObject({ email: emailOf('viewer'), role: 'viewer', otp: true, disabled: false });
    expect([...server.store.sessions.values()].map((s) => s.staffId)).toEqual([person('owner').id]);
    const [line] = (await client.call('GET /admin/api/audit')).rows;
    expect(line).toMatchObject({ action: 'staff.change', target: member.id, detail: { newPassword: true } });
    expect(describeDetail(line!)).toEqual(['New one-time password']);

    const login = (password: string, otp?: string) =>
      client.call('POST /admin/api/login', { body: { email: member.email, password, ...(otp ? { otp } : {}) } });
    expect(await failureOf(login(PASSWORD, CODE))).toMatchObject({ code: 'credentials' });
    expect(await failureOf(login(oneTimePassword!))).toMatchObject({ code: 'credentials' });
    expect(await login(oneTimePassword!, CODE)).toMatchObject({ needsPasswordChange: true, needsOtpSetup: false });
    expect(await change('viewer', { role: 'support' })).not.toHaveProperty('oneTimePassword');
  });

  it('keeps its last owner, and nobody changes the own account', async () => {
    const { signIn, change } = await start();
    await signIn('owner');
    expect(await failureOf(change('owner', { role: 'viewer' }))).toMatchObject({ kind: 'conflict' });
    expect(await failureOf(change('owner', { newPassword: true }))).toMatchObject({ kind: 'forbidden' });
  });
});

describe('gifts and refunds', () => {
  it('small gifts arrive at once and are written into the ledger', async () => {
    const { client, signIn } = openConsole();
    await signIn('support');
    const { rows } = await client.call('GET /admin/api/players');
    const params = { id: rows[0]!.playerId };
    const before = await client.call('GET /admin/api/players/:id', { params });
    const grants: Grant[] = [{ type: 'buttons', amount: 50 }];
    const reason = 'Lost a reward';
    expect(await client.call('POST /admin/api/players/:id/grant', { params, body: { grants, reason } })).toEqual({
      status: 'granted',
    });
    const after = await client.call('GET /admin/api/players/:id', { params });
    expect(after.state.wallet.buttons).toBe(before.state.wallet.buttons + 50);
    expect(after.ledger[0]).toMatchObject({ currency: 'buttons', delta: 50, reason: `support:${reason}` });
  });

  it('large gifts need a second person', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('support');
    const player = server.store.players[0]!;
    const { buttons } = player.state.wallet;
    const body = { grants: [{ type: 'buttons' as const, amount: 5000 }], reason: 'Lost a whole album' };
    const params = { id: player.state.id };
    expect(await client.call('POST /admin/api/players/:id/grant', { params, body })).toEqual({ status: 'pending' });
    const [waiting] = await client.call('GET /admin/api/grants');
    expect(waiting).toMatchObject({ ...body, playerId: params.id, requestedBy: emailOf('support') });
    const approve = () =>
      client.call('POST /admin/api/grants/:id', { params: { id: waiting!.id }, body: { approve: true } });
    expect(await failureOf(approve())).toMatchObject({ kind: 'forbidden' });
    expect(player.state.wallet.buttons).toBe(buttons);
    await signIn('editor');
    await approve();
    expect(player.state.wallet.buttons).toBe(buttons + 5000);
    expect(await failureOf(approve())).toMatchObject({ kind: 'notFound' });
  });

  it.each<Grant[]>([
    [{ type: 'pot' }],
    [{ type: 'seed', speciesId: 'snoozle', meters: 500 }],
    [{ type: 'item', id: 'seed-small', qty: 1 }],
    [
      { type: 'item', id: 'blueberry', qty: 6 },
      { type: 'item', id: 'popcorn', qty: 6 },
    ],
  ])('so does what looks small and is not: %o', async (...grants) => {
    const { client, server, signIn } = openConsole();
    await signIn('support');
    const params = { id: server.store.players[0]!.state.id };
    const body = { grants, reason: 'Lost on the way' };
    expect(await client.call('POST /admin/api/players/:id/grant', { params, body })).toEqual({ status: 'pending' });
  });

  it('a refund takes the content back once and works only for orders that were paid', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('support');
    const refund = (id: string) =>
      client.call('POST /admin/api/orders/:id/refund', { params: { id }, body: { reason: 'Bought twice' } });
    const order = server.store.orders.find((o) => o.status === 'granted')!;
    const player = server.store.players.find((p) => p.state.id === order.forPlayerId)!;
    const { grants } = content.allOffersById.get(order.offerId)!;
    // Made-up players do not always still have what they have bought.
    applyCommand(player, { type: 'sys.grant', grants, reason: 'test' }, server.store.now(), server.store.live);
    const before = player.state;
    expect(await refund(order.id)).toMatchObject({ id: order.id, status: 'refunded', note: 'refunded by support' });
    const after = player.state;
    expect(after).not.toEqual(before);
    expect(await refund(order.id)).toMatchObject({ id: order.id, status: 'refunded' });
    expect(player.state).toBe(after);
    const failed = server.store.orders.find((o) => o.status === 'failed')!;
    expect(await failureOf(refund(failed.id))).toMatchObject({ kind: 'conflict' });
  });

  it('a refund also works when the player has left the game', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('support');
    const order = server.store.orders.find((o) => o.status === 'granted')!;
    order.forPlayerId = '';
    const request = { params: { id: order.id }, body: { reason: 'Account deleted' } };
    expect(await client.call('POST /admin/api/orders/:id/refund', request)).toMatchObject({ status: 'refunded' });
  });
});

describe('data', () => {
  it('comes in pages without gaps and without doubles', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('owner');
    const collect = async <T>(load: (cursor?: string) => Promise<Page<T>>): Promise<T[]> => {
      const all: T[] = [];
      for (let cursor: string | undefined, first = true; first || cursor; first = false) {
        const page = await load(cursor);
        all.push(...page.rows);
        cursor = page.next;
      }
      return all;
    };
    const next = (cursor?: string) => ({ query: cursor ? { cursor } : {} });
    const audit = await collect((cursor) => client.call('GET /admin/api/audit', next(cursor)));
    expect(new Set(audit.map((r) => r.id)).size).toBe(server.store.audit.length);
    const orders = await collect((cursor) => client.call('GET /admin/api/orders', next(cursor)));
    expect(orders).toEqual(server.store.orders);
  });

  it('is published live only on top of the newest version', async () => {
    const { client, signIn } = openConsole();
    await signIn('editor');
    const live = await client.call('GET /admin/api/live');
    const body = { ...live, flags: { ...live.flags, night: true } };
    expect(await client.call('PUT /admin/api/live', { body })).toEqual({ ...body, version: live.version + 1 });
    expect(await failureOf(client.call('PUT /admin/api/live', { body }))).toMatchObject({ kind: 'conflict' });
  });

  it('never says where somebody is', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('owner');
    const { id } = server.store.players[0]!.state;
    const replies = await Promise.all([
      client.call('GET /admin/api/players'),
      client.call('GET /admin/api/players/:id', { params: { id } }),
      client.call('GET /admin/api/metrics', { query: { days: '90' } }),
      client.call('GET /admin/api/audit'),
      client.call('GET /admin/api/risk'),
    ]);
    expect(JSON.stringify(replies)).not.toMatch(/"(lat|lng|lon|latitude|longitude|position|coords|street|address)"/i);
  });

  it('makes sense: nothing happens before an account exists or in the future', () => {
    const { store } = createFakeServer();
    const now = store.now();
    for (const p of store.players) {
      const times = [
        ...p.signals,
        ...p.ledger,
        ...Object.values(p.state.creatures).map((c) => ({ at: c.metAt })),
        ...p.friends.flatMap((f) => [{ at: f.since }, ...(f.ended ? [f.ended] : [])]),
        ...(p.pause ? [p.pause] : []),
      ];
      for (const { at } of times) {
        expect(at).toBeGreaterThanOrEqual(p.createdAt);
        expect(at).toBeLessThanOrEqual(now);
      }
    }
    const friendships = store.players.flatMap((p) => p.friends.map((f) => f.status));
    expect(new Set(friendships)).toEqual(new Set(['friend', 'waiting', 'ended']));
    for (const order of store.orders) {
      const { createdAt } = store.players.find((p) => p.state.id === order.forPlayerId)!;
      expect(order.createdAt).toBeGreaterThanOrEqual(createdAt);
    }
  });

  it('has friends who know of each other, live in two families and have the yes of both', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('support');
    const open = (id: string) => client.call('GET /admin/api/players/:id', { params: { id } });
    const kid = server.store.players.find((p) => p.friends.some((f) => f.status === 'friend'))!;
    const seen = await open(kid.state.id);
    const friend = seen.friends.find((f) => f.status === 'friend')!;
    const other = await open(friend.playerId);
    expect(other.familyId).not.toBe(seen.familyId);
    expect(other.friends.find((f) => f.playerId === seen.playerId)).toEqual({
      playerId: seen.playerId,
      nickname: seen.nickname,
      status: 'friend',
      since: friend.since,
      yesHere: friend.yesThere,
      yesThere: friend.yesHere,
    });
  });

  it('pauses a whole family like the real server, and leaves whoever was paused alone', async () => {
    const { client, server, signIn } = openConsole();
    await signIn('support');
    const familyOf = (id: string) => server.store.players.filter((p) => p.familyId === id);
    const kid = server.store.players.find(
      (p) => p.role === 'kid' && familyOf(p.familyId).length > 2 && familyOf(p.familyId).every((q) => !q.suspended),
    )!;
    const everybody = familyOf(kid.familyId);
    const alone = everybody.find((p) => p !== kid)!;
    const send = (id: string, body: PauseRequest, whole = true) =>
      whole
        ? client.call('POST /admin/api/players/:id/suspend-family', { params: { id }, body })
        : client.call('POST /admin/api/players/:id/suspend', { params: { id }, body });
    const reason = 'Bothers a child';
    await send(alone.state.id, { suspended: true, reason, why: 'robot' }, false);
    expect((await send(kid.state.id, { suspended: true, reason, why: 'contact' })).letters).toBeGreaterThan(0);
    const seen = await client.call('GET /admin/api/players/:id', { params: { id: kid.state.id } });
    expect(seen.household).toEqual({ players: everybody.length, playing: 0, paused: true });
    expect(seen.pause).toMatchObject({ why: 'contact', family: true });
    // somebody got in as well: the same pause, another letter, and whoever is alone keeps the own reason
    expect((await send(kid.state.id, { suspended: true, reason, why: 'takenOver' })).letters).toBeGreaterThan(0);
    expect(kid.pause).toEqual({ ...seen.pause, why: 'takenOver' });
    expect(alone.pause!.why).toBe('robot');
    await send(kid.state.id, { suspended: false, reason });
    expect(everybody.filter((p) => p.suspended)).toEqual([alone]);
    expect((await send(alone.state.id, { suspended: true, reason, why: 'danger' })).letters).toBe(0);
    expect(alone.pause!.why).toBe('robot');
    expect((await send(alone.state.id, { suspended: true, reason, why: 'danger' }, false)).letters).toBe(0);
    expect(alone.pause!.why).toBe('danger');
    expect((await send(alone.state.id, { suspended: true, reason, why: 'takenOver' }, false)).letters).toBe(0);
    expect(alone.pause!.why).toBe('danger');
  });

  it('is the same every time, so that pictures can be compared', () => {
    const now = (): number => 60 * 365 * DAY;
    const [a, b] = [createFakeServer({ now, families: 6 }), createFakeServer({ now, families: 6 })];
    expect(a.store.players).toEqual(b.store.players);
    expect(a.store.orders).toEqual(b.store.orders);
  });
});
