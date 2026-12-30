/** An app that is too old for this server: what it hears, what it may do all the same, and that nothing gets lost on the way. */
import { randomUUID } from 'node:crypto';
import type { ApiError, Command, LiveConfig } from '@game/core';
import { BALANCE, HEADERS } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, utcDay } from '../../src/lib/clock.ts';
import { buyer, confirm, order, outfit } from '../shop/support.ts';
import type { Phone } from '../support/phone.ts';
import { phoneRoutes } from '../support/routes.ts';
import type { World } from '../support/world.ts';
import { child, startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const OUTDATED = { status: 426, error: 'outdated' };
/** The operators raise the limit, or take it back. */
const settle = ({ services: { live } }: World, apps: LiveConfig['apps']) =>
  live.save({ ...live.config, apps }, 'editor@example.com');
const onlyFrom = (oldest: string) =>
  settle(world, { ios: { newest: '9.0.0', oldest }, android: { newest: '9.0.0', oldest: '1.0.0' } });
const everybody = () => settle(world, {});

async function family(platform: 'ios' | 'android' = 'ios'): Promise<Phone> {
  await everybody();
  return world.parent({}, world.phone(platform));
}
const greet = (phone: Phone, headers: Record<string, string> = {}) =>
  phone.call('POST /v1/player/sync', { body: { rev: 0, commands: [] }, headers });
/** What a refusal gives to a phone that goes on without us. */
const aloneIn = ({ body }: { body: unknown }) => (body as { alone: Required<NonNullable<ApiError['alone']>> }).alone;

describe('an app below the limit', () => {
  it('hears that it is too old, and gets the seeds of the coming days along', async () => {
    const phone = await family();
    const { state } = await phone.ok('GET /v1/player');
    await onlyFrom('1.0.1');
    // a family that stays away from us for some days: what it has does not reach that far any more
    world.clock.advance(4 * 86_400_000);
    const answer = await greet(phone);
    expect(answer).toMatchObject(OUTDATED);
    const { seeds } = aloneIn(answer);
    const today = utcDay(world.clock.now());
    expect(Object.keys(seeds)).toEqual(
      Array.from({ length: BALANCE.limits.seedDays }, (_, n) => addDays(today, n - 1)),
    );
    // the days that the phone has already stay as they are, or somebody else would stand on the map all at once
    const both = Object.keys(seeds).filter((day) => state.seeds[day] !== undefined);
    expect(both.length).toBeGreaterThan(0);
    for (const day of both) expect(seeds[day], day).toBe(state.seeds[day]);
    expect((await greet(phone)).body).toEqual(answer.body);

    await everybody();
    expect((await phone.ok('GET /v1/player')).state.seeds).toMatchObject(seeds);
  });

  it('has not played in vain: after the update everything arrives, and once', async () => {
    const phone = await family();
    const { rev } = await phone.ok('GET /v1/player');
    const speciesId = world.services.live.content.starters[0]!;
    const walk: Command = { type: 'walk', meters: 20, ms: 20_000, mode: 'steps', ring: 0 };
    const moves = phone.queue([
      { type: 'starter.choose', speciesId },
      { type: 'outing.start', together: true },
    ]);
    for (let n = 0; n < 18; n++) {
      world.clock.advance(60_000);
      moves.push(...phone.queue([walk]));
    }
    await onlyFrom('1.1.0');
    expect(await phone.sync(rev, moves)).toMatchObject(OUTDATED);
    // weeks later somebody big presses "update"
    world.clock.advance(20 * 86_400_000);
    phone.version = '1.1.0';
    const { body } = await phone.sync(rev, moves);
    expect(body.results.map(({ ok }) => ok)).toEqual(moves.map(() => true));
    const { state } = await phone.ok('GET /v1/player');
    expect(Object.values(state.creatures).map((one) => one.speciesId)).toEqual([speciesId]);
    expect(state.stats.meters).toBe(18 * 20);
    await phone.sync(0, moves);
    expect((await phone.ok('GET /v1/player')).state.stats.meters).toBe(18 * 20);
  });

  it.each([
    ['ios/1.4.9', true],
    ['ios/1.5.0', false],
    ['ios/1.10.0', false],
    // each store has its own limit, and the browser has none
    ['android/1.0.0', false],
    ['android/0.9.0', true],
    ['web/0.0.1', false],
    // builds for tests, and whoever says nothing or something else
    ['ios/0.0.0', false],
    ['ios/newest', false],
    ['ios', false],
    ['', false],
  ])('is what the operators mean, and nobody else: %s', async (client, tooOld) => {
    const phone = await family();
    await onlyFrom('1.5.0');
    const answer = await greet(phone, { [HEADERS.client]: client });
    expect([answer.status, answer.error]).toEqual(tooOld ? [426, 'outdated'] : [200, undefined]);
  });

  it('is nobody when the limit is a word that no one can read', async () => {
    const phone = await family();
    // no console can save this, but a hand in the database
    const { live } = world.services;
    Object.assign(live.config, { apps: { ios: { newest: '', oldest: 'soon' } } });
    expect((await greet(phone)).status).toBe(200);
  });

  /** With every app: to know, to take along and to leave, what protects a child, and what was paid. */
  const RIGHTS = [
    'GET /v1/me',
    'GET /v1/sessions',
    'DELETE /v1/sessions/:id',
    'POST /v1/auth/logout',
    'POST /v1/account/verification',
    'GET /v1/account/export',
    'DELETE /v1/account',
    'POST /v1/account/keep',
    'DELETE /v1/family/players/:id',
    'GET /v1/family/players/:id/safety',
    'PUT /v1/family/players/:id/safety',
    'DELETE /v1/friends/:id',
    'DELETE /v1/trades/:id',
    'GET /v1/shop/orders',
    'DELETE /v1/shop/orders/:id',
    'POST /v1/shop/orders/:id/waits',
    'POST /v1/shop/orders/:id/confirm',
  ];
  it('takes no right from anybody, and no play', async () => {
    const phone = await family();
    const ask = (who: Phone, route: string) => {
      const [method, url] = route.split(' ') as [string, string];
      return who.send(method, url.replaceAll(/:(id|x|y|sha256)/g, randomUUID()), method === 'GET' ? undefined : {});
    };
    await onlyFrom('2.0.0');
    const open: string[] = [];
    const closed: string[] = [];
    for (const route of phoneRoutes(world.app)) {
      if ((await ask(world.phone(), route)).error !== 'session') continue;
      // it ends the session, so it comes last
      if (route === 'POST /v1/auth/logout') continue;
      ((await ask(phone, route)).error === 'outdated' ? closed : open).push(route);
    }
    expect((await phone.call('POST /v1/auth/logout')).status).toBe(200);
    expect([...open, 'POST /v1/auth/logout'].sort()).toEqual([...RIGHTS].sort());
    expect(closed).toEqual(
      expect.arrayContaining(['GET /v1/player', 'POST /v1/player/sync', 'POST /v1/player/import', 'POST /v1/gifts']),
    );
    expect(closed).toEqual(expect.arrayContaining(['POST /v1/trades', 'POST /v1/shop/orders', 'POST /v1/friends']));
  });

  it('can still switch off what costs money or brings strangers', async () => {
    const parent = await family();
    const kid = await world.kid(parent);
    await onlyFrom('2.0.0');
    const params = { id: kid.id };
    await parent.ok('PUT /v1/family/players/:id/safety', { params, body: { trading: 'off', purchases: 'off' } });
    expect((await kid.ok('GET /v1/player')).state.safety).toMatchObject({ trading: 'off', purchases: 'off' });
  });

  it('brings the rules of a grown-up to the phone of a child, however old that one is', async () => {
    const parent = await family();
    const kid = await world.kid(parent);
    await onlyFrom('2.0.0');
    const rules = async () => aloneIn(await greet(kid, { [HEADERS.client]: 'ios/1.0.0' })).safety;
    const before = await rules();
    expect(before.radiusM).toBeGreaterThan(300);
    await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: kid.id }, body: { radiusM: 300 } });
    expect(await rules()).toEqual({ ...before, radiusM: 300 });
  });

  it('gets no session that would be no help, and nobody has begun anything', async () => {
    const parent = await family();
    const { playerId } = await parent.ok('POST /v1/family/kids', { body: child() });
    const { code } = await parent.ok('POST /v1/family/players/:id/pair-code', { params: { id: playerId } });
    await onlyFrom('2.0.0');
    const count = () =>
      world.db.query('SELECT (SELECT count(*) FROM players) AS players, (SELECT count(*) FROM sessions) AS sessions');
    const before = await count();
    const phone = world.phone('ios');
    const { deviceId } = phone;
    const { email, password } = parent;
    await expect(world.parent({}, phone)).rejects.toThrow('426');
    const login = async () =>
      phone.call('POST /v1/auth/login', { body: { email, password, work: await phone.work(), deviceId } });
    expect(await login()).toMatchObject(OUTDATED);
    const pair = () => phone.call('POST /v1/auth/pair', { body: { code, deviceId } });
    expect(await pair()).toMatchObject(OUTDATED);
    // without a session there is no family whose seeds and rules they could be
    expect((await pair()).body).not.toHaveProperty('alone');
    expect(await count()).toEqual(before);

    // the code still works, and so does the password
    phone.version = '2.0.0';
    expect((await login()).status).toBe(200);
    expect((await pair()).body).toMatchObject({ playerId });
  });

  it('finishes a payment that has begun, and begins no new one', async () => {
    await everybody();
    const parent = await buyer(world);
    const offer = outfit(world);
    const { body } = await order(parent, offer.id);
    const receipt = world.store.pay(body);
    await settle(world, { web: { newest: '2.0.0', oldest: '2.0.0' } });
    expect(await parent.call('GET /v1/player')).toMatchObject(OUTDATED);
    expect((await confirm(parent, body.orderId, receipt)).body).toMatchObject({ order: { status: 'granted' } });
    expect((await parent.ok('GET /v1/shop/orders')).map(({ status }) => status)).toEqual(['granted']);
    expect(await order(parent, offer.id)).toMatchObject(OUTDATED);
  });

  it('hears of a pause first: that one no update takes away', async () => {
    const phone = await family();
    await onlyFrom('2.0.0');
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [phone.id]);
    expect(await greet(phone)).toMatchObject({ status: 403, error: 'suspended' });
  });
});
