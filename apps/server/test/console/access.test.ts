/** Who may call what: every route of ADMIN_ACCESS that this server has. New ones are checked without a new line here. */
import type { AdminRole } from '@game/core';
import { ADMIN_ACCESS, ADMIN_ROLES, adminMay } from '@game/core';
import type { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { sendError } from '../../src/http/errors.ts';
import { Limiter } from '../../src/http/limits.ts';
import type { Router } from '../../src/http/route.ts';
import { createRouter } from '../../src/http/route.ts';
import type { Answer, Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { codeNow, colleague, invited, use } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

type ConsoleRoute = keyof typeof ADMIN_ACCESS;
const FIRST_STEPS: readonly ConsoleRoute[] = [
  'GET /admin/api/me',
  'POST /admin/api/password',
  'POST /admin/api/otp/setup',
  'POST /admin/api/otp/confirm',
  'POST /admin/api/logout',
];
const NOBODY = '00000000-0000-4000-8000-000000000000';

let world: World;
let routes: ConsoleRoute[];
let team: Record<AdminRole, Colleague>;
beforeAll(async () => {
  world = await startWorld();
  routes = (Object.keys(ADMIN_ACCESS) as ConsoleRoute[]).filter((route) => {
    const [method, url] = route.split(' ') as ['GET', string];
    return world.app.hasRoute({ method, url });
  });
  const people: Array<[AdminRole, Colleague]> = [];
  for (const role of ADMIN_ROLES) people.push([role, await colleague(world, role)]);
  team = Object.fromEntries(people) as Record<AdminRole, Colleague>;
});
afterAll(() => world?.close());

const call = (phone: Phone, route: ConsoleRoute, body?: unknown): Promise<Answer<{ message: string }>> => {
  const [method, url] = route.split(' ') as [string, string];
  return phone.send(method, url.replace(':id', NOBODY), body);
};
/** Everything that does not end the session of the one who asks. */
const harmless = (list: readonly ConsoleRoute[]) => list.filter((route) => route !== 'POST /admin/api/logout');
const isIn = ({ status }: Answer<unknown>): boolean => status !== 401 && status !== 403;

describe('the routes of the console', () => {
  it('are there', () => {
    expect(routes).toEqual(
      expect.arrayContaining([...FIRST_STEPS, 'GET /admin/api/audit', 'PATCH /admin/api/staff/:id']),
    );
  });

  it('are closed for strangers and for families', async () => {
    const parent = await world.parent();
    const stranger = world.phone();
    for (const route of routes)
      for (const phone of [stranger, parent])
        expect(await call(phone, route), route).toMatchObject({ status: 401, error: 'session' });
    // and the other way round: a colleague is no player
    expect(await team.owner.phone.call('GET /v1/me')).toMatchObject({ status: 401, error: 'session' });
  });

  it('are closed for a role that is too low, whatever the request looks like', async () => {
    for (const role of ADMIN_ROLES)
      for (const route of routes.filter((r) => !adminMay(role, r)))
        for (const body of [undefined, {}, { role: 'owner', approve: true, version: 1 }, { lat: 1 }])
          expect(await call(team[role].phone, route, route.startsWith('GET') ? undefined : body), `${role}: ${route}`)
            // the answer names the role and nothing about what was asked for
            .toMatchObject({
              status: 403,
              error: 'forbidden',
              body: { message: `This needs the role "${ADMIN_ACCESS[route]}"` },
            });
  });

  it('are open for a role that is high enough', async () => {
    for (const role of ADMIN_ROLES)
      for (const route of harmless(routes).filter((r) => adminMay(role, r)))
        expect(
          isIn(await call(team[role].phone, route, route.startsWith('GET') ? undefined : {})),
          `${role}: ${route}`,
        ).toBe(true);
  });

  it('follow a new role, and the end of an account, with the very next request', async () => {
    const { phone, id } = await colleague(world, 'viewer');
    expect((await phone.call('GET /admin/api/staff')).status).toBe(403);
    await world.db.query("UPDATE staff SET role = 'owner' WHERE id = $1", [id]);
    expect((await phone.call('GET /admin/api/staff')).status).toBe(200);
    await world.db.query('UPDATE staff SET disabled = TRUE WHERE id = $1', [id]);
    expect(await phone.call('GET /admin/api/staff')).toMatchObject({ status: 401, error: 'session' });
  });
});

describe('before the first steps are done', () => {
  const onlyFirstSteps = async (phone: Phone): Promise<void> => {
    for (const route of harmless(routes)) {
      const answer = await call(phone, route, route.startsWith('GET') ? undefined : {});
      if (FIRST_STEPS.includes(route)) expect(isIn(answer), route).toBe(true);
      else
        expect(answer, route).toMatchObject({
          status: 403,
          error: 'forbidden',
          body: { message: 'Finish the first steps of your account' },
        });
    }
  };
  const start = async (): Promise<{ phone: Phone; password: string }> => {
    const { email, password } = await invited(world, 'owner');
    const phone = world.phone();
    use(phone, await phone.ok('POST /admin/api/login', { body: { email, password } }));
    return { phone, password };
  };
  const linkApp = async (phone: Phone): Promise<void> => {
    const { secret } = await phone.ok('POST /admin/api/otp/setup');
    await phone.ok('POST /admin/api/otp/confirm', { body: { otp: codeNow(world, secret) } });
  };

  it('even an owner can only do them', async () => {
    const { phone, password } = await start();
    await onlyFirstSteps(phone);
    await phone.ok('POST /admin/api/password', { body: { current: password, next: 'my own long words' } });
    await onlyFirstSteps(phone);
    await linkApp(phone);
    expect((await phone.call('GET /admin/api/staff')).status).toBe(200);
  });

  it('it does not help to begin with the app', async () => {
    const { phone, password } = await start();
    await linkApp(phone);
    await onlyFirstSteps(phone);
    await phone.ok('POST /admin/api/password', { body: { current: password, next: 'my own long words' } });
    expect((await phone.call('GET /admin/api/staff')).status).toBe(200);
  });

  it('it is possible to leave', async () => {
    const { phone } = await start();
    await phone.ok('POST /admin/api/logout');
    expect(await phone.call('GET /admin/api/me')).toMatchObject({ status: 401, error: 'session' });
  });

  it('only a developer may leave the app for later, and whoever has one needs it there too', async () => {
    // the same people and sessions, once more behind the server on somebody's laptop
    const laptop = await startWorld({ db: world.db, env: { APP_ENV: 'development' } });
    laptop.clock.set(world.clock.now());
    try {
      const { email, password } = await invited(world, 'owner');
      const next = 'my own long words';
      const session = await world.phone().ok('POST /admin/api/login', { body: { email, password } });
      const [here, there] = [use(world.phone(), session), use(laptop.phone(), session)];
      const team = async (phone: Phone) => (await phone.call('GET /admin/api/staff')).status;
      expect(await team(there)).toBe(403);
      await here.ok('POST /admin/api/password', { body: { current: password, next } });
      expect([await team(here), await team(there)]).toEqual([403, 200]);
      expect(await there.ok('GET /admin/api/me')).toMatchObject({ needsOtpSetup: true, needsPasswordChange: false });

      const signIn = () => laptop.phone().call('POST /admin/api/login', { body: { email, password: next } });
      expect((await signIn()).status).toBe(200);
      await laptop.settled();
      await linkApp(here);
      expect(await signIn()).toMatchObject({ status: 401, error: 'credentials' });
    } finally {
      await laptop.settled();
      await laptop.app.close();
    }
  });
});

describe('a guard of another area', () => {
  /** A server with one route and a guard that lets everybody in. */
  function small(): { app: FastifyInstance; router: Router; limiter: Limiter } {
    const app = Fastify();
    app.decorateRequest('bodyHash', '');
    app.setErrorHandler(sendError);
    const limiter = new Limiter(world.clock);
    return { app, limiter, router: createRouter(app, { ...world.services, limiter, isOurWord: () => false }) };
  }
  const ask = (app: FastifyInstance, name = 'a') =>
    app.inject({ url: '/admin/api/me', headers: { authorization: `Bearer ${name.repeat(30)}` } });
  const me = async () => ({ email: '', role: 'viewer', needsOtpSetup: false }) as const;

  it('is told which route it stands in front of', async () => {
    const { app, router } = small();
    const seen: unknown[] = [];
    router.route('GET /admin/api/me', {
      access: async (signed, network, route) => {
        seen.push(signed.path, network, route);
        return { id: 'somebody', extra: 1 };
      },
      handler: ({ session }) => {
        seen.push(session.extra);
        return me();
      },
    });
    expect((await ask(app)).statusCode).toBe(200);
    expect(seen).toEqual(['/admin/api/me', '127.0.0.0/24', 'GET /admin/api/me', 1]);
  });

  it('of the console lets nobody pass where no role is written down', async () => {
    const { app, router } = small();
    router.route('GET /v1/me', { access: world.services.staff.guard, handler: () => Promise.reject() });
    const reply = await app.inject({ url: '/v1/me', headers: { authorization: `Bearer ${'a'.repeat(30)}` } });
    expect(reply.statusCode).toBe(500);
    expect(reply.json()).toMatchObject({ error: 'internal' });
  });

  it('gets the general limit for each session', async () => {
    const { app, router } = small();
    router.route('GET /admin/api/me', { access: async ({ token }) => ({ id: token }), handler: me });
    for (let i = 0; i < 240; i++) expect((await ask(app)).statusCode).toBe(200);
    expect((await ask(app)).json()).toMatchObject({ error: 'slowDown', retryAfter: 60 });
    expect((await ask(app, 'b')).statusCode).toBe(200);
  });

  it('gets the limit of the route for each session', async () => {
    const { app, router } = small();
    router.route('GET /admin/api/me', {
      access: async ({ token }) => ({ id: token }),
      limits: [{ by: 'session', max: 2, windowS: 60 }],
      handler: me,
    });
    const statuses = [];
    for (const name of ['a', 'a', 'a', 'b']) statuses.push((await ask(app, name)).statusCode);
    expect(statuses).toEqual([200, 200, 429, 200]);
  });

  it('cannot have a limit that would count nothing, nor a proof that nobody checks', () => {
    const { router } = small();
    const access = async () => ({ id: 'somebody' });
    for (const by of ['family', 'device'] as const)
      expect(() =>
        router.route('GET /admin/api/me', { access, limits: [{ by, max: 1, windowS: 1 }], handler: me }),
      ).toThrow(`GET /admin/api/me has no ${by}`);
    for (const by of ['session', 'family'] as const)
      expect(() =>
        router.route('GET /admin/api/me', { access: 'public', limits: [{ by, max: 1, windowS: 1 }], handler: me }),
      ).toThrow(`has no ${by}`);
    const body = z.strictObject({ password: z.string() });
    expect(() => router.route('DELETE /v1/account', { access, body, handler: () => Promise.reject() })).toThrow(
      'needs the session of a player',
    );
    expect(router.registered.size).toBe(0);
  });
});
