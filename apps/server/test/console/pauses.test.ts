/** A pause stops one player and leaves every way out open. And what mostly leads to it: the points that an app collects. */
import { randomUUID } from 'node:crypto';
import type { RiskRow, RouteId } from '@game/core';
import { DAY, HOUR } from '@game/core';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { GRACE_DAYS } from '../../src/services/farewell.ts';
import type { SignalRule } from '../../src/services/signals.ts';
import { signal } from '../../src/services/signals.ts';
import { family } from '../friends/support.ts';
import type { LineWorld } from '../live-line/support.ts';
import { auth, call, secondPhone, startLineWorld, Talk } from '../live-line/support.ts';
import { buyer, confirm, order, realOffer } from '../shop/support.ts';
import type { CallOptions, Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import { signInAgain, statuses } from './support.ts';

let world: LineWorld;
let mia: Colleague;
let tom: Colleague;
beforeAll(async () => {
  world = await startLineWorld();
  mia = await colleague(world, 'support');
  tom = await colleague(world, 'support');
});
afterAll(() => world?.close());

const NOBODY = randomUUID();
const PAUSED = { status: 403, error: 'suspended' };
const suspend = (who: Phone | string, suspended = true, by = mia, reason = 'Plays around the clock') =>
  by.phone.call('POST /admin/api/players/:id/suspend', {
    params: { id: typeof who === 'string' ? who : who.id },
    body: suspended ? { suspended, reason, why: 'robot' } : { suspended, reason },
  });
const settle = (who: Phone | string, decision: 'clear' | 'suspend', by = mia, note = 'Shared phone') =>
  by.phone.call('POST /admin/api/risk/:id', {
    params: { id: typeof who === 'string' ? who : who.id },
    body: decision === 'suspend' ? { decision, note, why: 'app' } : { decision, note },
  });
const look = ({ id }: Phone) => mia.phone.ok('GET /admin/api/players/:id', { params: { id } });
/** What was done to somebody, oldest first. That somebody has looked is no change. */
const doneTo = (target: string) =>
  world.db.query<{ staff_id: string; action: string; detail: object }>(
    "SELECT staff_id, action, detail FROM audit WHERE target = $1 AND action <> 'player.view' ORDER BY id",
    [target],
  );

/** Every route for phones, as the server itself prints them: a new one is tried without a new line here. */
function phoneRoutes(app: FastifyInstance): string[] {
  const path: string[] = [];
  return app
    .printRoutes({ commonPrefix: false })
    .split('\n')
    .flatMap((line) => {
      const [, indent, part, methods] = /^([│ ]*)[├└]── (\S+) \(([A-Z, ]+)\)/.exec(line) ?? [];
      if (!part) return [];
      path.splice(indent!.length / 4, path.length, part);
      const url = path.join('');
      const list = methods!.split(', ').filter((method) => method !== 'HEAD');
      return url.startsWith('/v1/') && url !== '/v1/ws' ? list.map((method) => `${method} ${url}`) : [];
    });
}

describe('a pause', () => {
  /** What a family needs to leave with everything, used as the app does it. The last one ends the session. */
  const waysOut = (phone: Phone, kid: Phone, other: string): Array<[RouteId, CallOptions<RouteId>]> => [
    ['GET /v1/me', {}],
    ['GET /v1/sessions', {}],
    ['DELETE /v1/sessions/:id', { params: { id: other } }],
    ['POST /v1/account/verification', {}],
    ['GET /v1/account/export', {}],
    ['DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: phone.password } as never }],
    ['DELETE /v1/account', { body: { password: phone.password } as never }],
    ['POST /v1/account/keep', {}],
    ['POST /v1/auth/logout', {}],
  ];

  it('leaves every way out open, closes everything else, and all of it is back afterwards', async () => {
    const parent = await world.parent();
    const before = await parent.ok('GET /v1/player');
    const tablet = await secondPhone(world, parent);
    const other = (await tablet.ok('GET /v1/sessions')).find((s) => s.current)!.id;
    const out = waysOut(parent, await world.kid(parent), other);
    const ask = (phone: Phone, route: string) => {
      const [method, url] = route.split(' ') as [string, string];
      return phone.send(method, url.replaceAll(/:(id|x|y|sha256)/g, NOBODY), method === 'GET' ? undefined : {});
    };
    const stranger = world.phone();
    const closed: string[] = [];
    for (const route of phoneRoutes(world.app))
      if ((await ask(stranger, route)).error === 'session' && !out.some(([open]) => open === route)) closed.push(route);
    expect(closed).toEqual(
      expect.arrayContaining(['GET /v1/player', 'POST /v1/player/sync', 'POST /v1/shop/orders', 'POST /v1/trades']),
    );
    expect(closed).toEqual(expect.arrayContaining(['POST /v1/gifts', 'POST /v1/friends', 'PATCH /v1/family']));

    expect((await suspend(parent)).body).toEqual({ ok: true, letters: 0 });
    for (const route of closed) expect(await ask(parent, route), route).toMatchObject(PAUSED);
    for (const [route, options] of out) expect((await parent.call(route, options)).status, route).toBe(200);

    // with the password there is always a way back in, also on a new phone
    const phone = await secondPhone(world, parent);
    expect(await phone.ok('GET /v1/me')).toMatchObject({ suspended: true });
    expect(await phone.call('GET /v1/player')).toMatchObject(PAUSED);
    expect((await suspend(parent, false)).body).toEqual({ ok: true, letters: 0 });
    for (const route of closed) expect((await ask(phone, route)).error, route).not.toBe('suspended');
    expect(await phone.ok('GET /v1/player')).toEqual(before);
  });

  it('is for one player and never for the family', async () => {
    const { parent, kid } = await family(world);
    const sibling = await world.kid(parent);
    await suspend(kid);
    expect(await kid.call('GET /v1/player')).toMatchObject(PAUSED);
    const speciesId = world.services.live.content.starters[0]!;
    for (const phone of [parent, sibling]) {
      const { results, state } = await phone.play({ type: 'starter.choose', speciesId });
      expect([results.map((result) => result.ok), Object.keys(state.creatures).length]).toEqual([[true], 1]);
    }
    // the grown-ups see it on their page of the family, and whoever pays can still take the child along
    const { members } = (await parent.ok('GET /v1/me')).family;
    expect(members.filter((m) => m.suspended).map((m) => m.playerId)).toEqual([kid.id]);
    const body = { password: parent.password };
    expect((await parent.call('DELETE /v1/family/players/:id', { params: { id: kid.id }, body })).status).toBe(200);
  });

  it('lets nobody buy for whoever is paused, but delivers what was on its way already', async () => {
    const parent = await buyer(world);
    const [kid, sibling] = [await world.kid(parent), await world.kid(parent)];
    // the limit of the month has room for all of this, so a no is never about the money
    const clothes = realOffer(world, ({ lifetimeCap }, cents) => lifetimeCap === 1 && cents <= 300).id;
    const before = await order(parent, clothes, kid.id);
    await suspend(kid);
    expect(await order(parent, clothes, kid.id)).toMatchObject({ status: 409, error: 'offerUnavailable' });
    expect((await order(parent, clothes, sibling.id)).status).toBe(200);
    await suspend(kid, false);
    expect((await order(parent, clothes, kid.id)).status).toBe(200);
    // the sheet of the store was open all the time, and the money is real
    await suspend(kid);
    const paid = await confirm(parent, before.body.orderId, world.store.pay(before.body));
    expect(paid.body).toMatchObject({ order: { forPlayerId: kid.id, status: 'granted' } });
  });

  it('ends the open line, and the phone hears why when it asks for the next one', async () => {
    const { parent, kid } = await family(world);
    const [mine, theirs] = [await call(world, parent), await call(world, kid)];
    await suspend(kid);
    expect(await theirs.end()).toBe(1008);
    await mine.answered(world);
    expect(mine.code).toBeNull();
    const again = await new Talk(world.url).opened();
    again.say(auth(kid));
    expect([await again.no(), await again.end()]).toEqual(['suspended', 1008]);

    await suspend(kid, false);
    await (await call(world, kid)).hangUp();
    await mine.hangUp();
  });

  it('is written down once, however many people press and how often', async () => {
    const parent = await world.parent();
    expect(await doneTo(parent.id)).toEqual([]);
    // nobody is paused, so there is nothing to take back
    expect((await suspend(parent, false)).status).toBe(200);
    expect(await doneTo(parent.id)).toEqual([]);

    const answers = await Promise.all([
      suspend(parent, true, mia),
      suspend(parent, true, tom),
      settle(parent, 'suspend'),
    ]);
    expect(statuses(answers)).toEqual([200, 200, 200]);
    expect(await doneTo(parent.id)).toHaveLength(1);
    expect(statuses(await Promise.all([suspend(parent, false, tom), suspend(parent, false, tom)]))).toEqual([200, 200]);
    await settle(parent, 'suspend', tom, 'Three accounts in turns');
    expect((await doneTo(parent.id)).slice(1)).toEqual([
      {
        staff_id: tom.id,
        action: 'player.resume',
        detail: { reason: 'Plays around the clock', why: expect.any(String), family: expect.any(String), letters: 0 },
      },
      {
        staff_id: tom.id,
        action: 'risk.suspend',
        detail: { note: 'Three accounts in turns', why: 'app', family: expect.any(String), letters: 0 },
      },
    ]);
    for (const answer of [await suspend(NOBODY), await settle(NOBODY, 'suspend'), await settle(NOBODY, 'clear')])
      expect(answer).toMatchObject({ status: 404, error: 'notFound' });
    expect(await doneTo(NOBODY)).toEqual([]);
  });

  it('keeps nobody here: the export says whom to ask, and everything can be deleted', async () => {
    const parent = await world.parent();
    await suspend(parent, true, mia, 'Two hundred trades in an hour');
    expect(await parent.ok('GET /v1/account/export')).toMatchObject({
      players: [
        {
          suspended: true,
          // the colleague writes for the team. The family has read the reason in our letter
          pausedWhy: expect.stringContaining('Write to us'),
          support: { waiting: [], done: [{ action: 'player.suspend', reason: null }] },
        },
      ],
    });
    await parent.ok('DELETE /v1/account', { body: { password: parent.password } });
    world.clock.advance(GRACE_DAYS * DAY);
    await world.services.farewell.deleteDue();
    expect(await world.db.query('SELECT 1 FROM players WHERE id = $1', [parent.id])).toHaveLength(0);
    for (const who of [mia, tom]) await signInAgain(who);
  });
});

describe('the risk queue', () => {
  const collect = async ({ id }: Phone, ...rules: SignalRule[]): Promise<void> => {
    for (const rule of rules) {
      world.clock.advance(1);
      await signal(world.db, id, rule, `says ${rule}`, world.clock.now());
    }
  };
  const queue = () => mia.phone.ok('GET /admin/api/risk');
  const rowOf = async ({ id }: Phone): Promise<RiskRow | undefined> => (await queue()).find((r) => r.playerId === id);

  it('shows whoever has 40 points, most points first, and says why', async () => {
    const [some, more, most] = [await world.parent(), await world.parent(), await world.parent()];
    await collect(some, 'malformed', 'speed', 'time');
    expect(await rowOf(some)).toBeUndefined();
    expect((await look(some)).risk).toBe(35);
    world.clock.advance(DAY - HOUR);
    for (const who of [mia, tom]) await signInAgain(who);
    await collect(some, 'time');
    expect(await rowOf(some)).toBeUndefined();
    // one signal of each kind and day: a loop in a program is not worse than a single mistake
    world.clock.advance(HOUR);
    await collect(some, 'time', 'time', 'time');
    await collect(more, 'forged', 'receipt', 'save');
    await collect(most, 'forged', 'receipt', 'save', 'integrity');

    const rows = (await queue()).filter((r) => [some.id, more.id, most.id].includes(r.playerId));
    // more than 100 is still 100 for the reader, but not for the order
    expect(rows.map((r) => [r.playerId, r.risk])).toEqual([
      [most.id, 100],
      [more.id, 100],
      [some.id, 40],
    ]);
    const { signals, ...row } = rows[2]!;
    expect(signals.map((s) => [s.rule, s.points])).toEqual([
      ['time', 5],
      ['time', 5],
      ['speed', 10],
      ['malformed', 20],
    ]);
    expect(signals[0]).toEqual({ at: expect.any(Number), rule: 'time', points: 5, detail: 'says time' });
    expect((await mia.phone.ok('GET /admin/api/players', { query: { query: some.id } })).rows).toEqual([row]);
  });

  it('forgets the points of somebody harmless, and only something new brings them back', async () => {
    const parent = await world.parent();
    await collect(parent, 'forged', 'save');
    expect(await rowOf(parent)).toMatchObject({ risk: 60 });
    expect((await settle(parent, 'clear', tom)).body).toEqual({ ok: true, letters: 0 });
    expect(await rowOf(parent)).toBeUndefined();
    // the page of the player still tells what there was, for the next person who looks
    const seen = await look(parent);
    expect([seen.risk, seen.signals.map((s) => s.rule)]).toEqual([0, ['save', 'forged']]);
    expect(await doneTo(parent.id)).toEqual([
      { staff_id: tom.id, action: 'risk.clear', detail: { note: 'Shared phone' } },
    ]);
    // the same thing on the same day is new
    await collect(parent, 'save');
    expect((await look(parent)).risk).toBe(20);
    await collect(parent, 'save', 'forged');
    const back = await rowOf(parent);
    expect([back!.risk, back!.signals.map((s) => s.rule)]).toEqual([60, ['forged', 'save']]);
  });

  it('has whoever is paused behind the others, and shows them again after the pause if nobody has said that they are harmless', async () => {
    const [parent, other] = [await world.parent(), await world.parent()];
    for (const phone of [parent, other]) {
      await collect(phone, 'forged');
      await settle(phone, 'suspend');
      world.clock.advance(1_000);
      expect(await rowOf(phone)).toMatchObject({ suspended: true, pause: { why: 'app' } });
    }
    const waiting = await world.parent();
    await collect(waiting, 'forged');
    const rows = await queue();
    // whoever waits for a decision first, then the longest pause: they wait for an answer
    expect(rows.map((r) => r.suspended)).toEqual(rows.map((r) => r.suspended).sort());
    const since = rows.flatMap((r) => (r.pause ? [r.pause.at] : []));
    expect(since).toEqual(since.toSorted((a, b) => a - b));
    expect(rows.slice(-2).map((r) => r.playerId)).toEqual([parent.id, other.id]);
    for (const phone of [parent, other]) await suspend(phone, false);
    await settle(other, 'clear');
    expect(await rowOf(parent)).toMatchObject({ risk: 40, suspended: false });
    expect(await rowOf(other)).toBeUndefined();
  });

  it('never pauses anybody by itself, however many points there are', async () => {
    const parent = await world.parent();
    await collect(parent, 'forged', 'receipt', 'save', 'integrity', 'malformed', 'speed', 'daily', 'time');
    expect((await parent.call('GET /v1/player')).status).toBe(200);
    expect(await rowOf(parent)).toMatchObject({ risk: 100, suspended: false });
  });
});
