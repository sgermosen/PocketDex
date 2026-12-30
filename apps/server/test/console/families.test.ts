/** What the support team sees of the families that write to us: how somebody is found, one player, the orders. */
import { randomUUID } from 'node:crypto';
import { DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { removeOld } from '../../src/jobs/cleaning.ts';
import { GRACE_DAYS } from '../../src/services/farewell.ts';
import { signal } from '../../src/services/signals.ts';
import { accept, ask, crowd, end, family, sign } from '../friends/support.ts';
import { buy, buyer, confirm, order, outfit, pack, sellShortcuts } from '../shop/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import { untilOthersWait } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { log, office, signInAgain, statuses } from './support.ts';

let world: World;
let mia: Colleague;
let boss: Colleague;
beforeAll(async () => {
  world = await startWorld();
  await sellShortcuts(world, true);
  mia = await colleague(world, 'support');
  boss = await colleague(world, 'owner');
});
afterAll(() => world?.close());

const familyOf = async (phone: Phone): Promise<string> => (await phone.ok('GET /v1/me')).family.id;
const find = (query: string, cursor?: string) =>
  mia.phone.ok('GET /admin/api/players', { query: { query, ...(cursor ? { cursor } : {}) } });
const found = async (query: string): Promise<string[]> => (await find(query)).rows.map((row) => row.playerId);
const look = (id: string, who = mia) => who.phone.call('GET /admin/api/players/:id', { params: { id } });
const refund = (id: string, reason = 'Bought twice', who = mia) =>
  who.phone.call('POST /admin/api/orders/:id/refund', { params: { id }, body: { reason } });
/** What the log says about somebody or something, oldest first. */
const linesAbout = (target: string) =>
  world.db.query<{ staff_id: string; action: string; detail: object | null }>(
    'SELECT staff_id, action, detail FROM audit WHERE target = $1 ORDER BY id',
    [target],
  );

describe('somebody is found', () => {
  it('by a part of the name in the game, however it is typed', async () => {
    const parent = await world.parent({ nickname: 'Velvet Radish' });
    const kid = await world.kid(parent, { nickname: 'Coral Whistle' });
    for (const typed of ['Velvet Radish', 'velvet', '  RADISH ', 'et ra', '\u202evelvet \u0000\t radish'])
      expect(await found(typed), typed).toEqual([parent.id]);
    expect(await found('l Whist')).toEqual([kid.id]);
    expect(await found('Velvet Whistle')).toEqual([]);
  });

  it('and a sign is only a sign', async () => {
    await world.parent({ nickname: 'Velvet Drum' });
    for (const typed of ['%', '_', 'Velvet%', 'V_lvet', '\\', '\\%', "'", '$1', '.*', 'Velvet\\ Drum'])
      expect(await found(typed), typed).toEqual([]);
  });

  it('by the beginning of an id, from four signs on', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const familyId = await familyOf(parent);
    for (const length of [4, 8, 13, 20, 36]) {
      expect(await found(kid.id.slice(0, length))).toContain(kid.id);
      expect(await found(familyId.slice(0, length).toUpperCase())).toEqual(expect.arrayContaining([parent.id, kid.id]));
    }
    expect(await found(kid.id)).toEqual([kid.id]);
    expect((await found(familyId)).sort()).toEqual([parent.id, kid.id].sort());
    expect(await found(kid.id.slice(0, 3))).not.toContain(kid.id);
    // neither the end, nor something that only looks like an id
    expect(await found(kid.id.slice(24))).toEqual([]);
    expect(await found(randomUUID())).toEqual([]);
  });

  it('by the whole address of the grown-up, together with the children', async () => {
    const parent = await world.parent({ email: "Rose.O'Garden@Example.com" });
    const kid = await world.kid(parent);
    const partner = await world.parent({
      familyCode: (await parent.ok('POST /v1/family/invite')).code,
      email: 'partner@example.com',
    });
    const everybody = [parent.id, kid.id, partner.id].sort();
    for (const typed of ["rose.o'garden@example.com", "  ROSE.O'garden@example.COM ", 'partner@example.com'])
      expect((await found(typed)).sort(), typed).toEqual(everybody);
    // with less than all of it, a stolen session could guess its way to somebody
    for (const typed of ["rose.o'garden@", '@example.com', 'garden@example.com', '%@example.com', '@', mia.email])
      expect(await found(typed), typed).toEqual([]);
    expect(world.log.join('\n').toLowerCase()).not.toMatch(/garden|partner/);
  });

  it('never by the names that a family gives itself', async () => {
    const parent = await world.parent();
    await parent.ok('PATCH /v1/family', { body: { name: 'The Quaggas' } });
    await petName(parent, 'Zebra123');
    for (const typed of ['Quagga', 'The Quaggas', 'Zebra', 'Zebra123', parent.deviceId])
      expect(await found(typed), typed).toEqual([]);
  });
});

/** The first friend of somebody gets a name that a child could have typed. */
async function petName(phone: Phone, nickname: string): Promise<string> {
  const { state } = await phone.play({
    type: 'starter.choose',
    speciesId: world.services.live.content.starters[0]!,
  });
  const [uid] = Object.keys(state.creatures);
  const named = await phone.play({ type: 'creature.rename', uid: uid!, nickname });
  expect(named.state.creatures[uid!]!.nickname).toBe(nickname);
  return uid!;
}

describe('a long list', () => {
  it('comes in pages, newest first, without gaps and doubles', async () => {
    const people = (await crowd(world, 57)).map(({ id }) => id);
    const familyId = (await world.services.players.read(world.db, people[0]!)).familyId;
    // some have come at the very same moment
    for (const [i, id] of people.entries())
      await world.db.query('UPDATE players SET created_at = created_at - $2 WHERE id = $1', [id, (i % 5) * 1_000]);

    const first = await find(familyId);
    expect(first.rows).toHaveLength(25);
    const second = await find(familyId, first.next);
    // somebody comes while a person is reading
    const late = await crowd(world, 1);
    await world.db.query('UPDATE players SET family_id = $2 WHERE id = $1', [late[0]!.id, familyId]);
    const third = await find(familyId, second.next);
    expect(third.next).toBeUndefined();
    const all = [...first.rows, ...second.rows, ...third.rows];
    // the crowd, and the parent who has made the family
    expect(all).toHaveLength(58);
    const [parent] = all.map((row) => row.playerId).filter((id) => !people.includes(id));
    expect(all.map((row) => row.playerId)).toEqual(
      (
        await world.db.query<{ id: string }>(
          'SELECT id FROM players WHERE id = ANY($1::UUID[]) ORDER BY created_at DESC, id DESC',
          [[parent, ...people]],
        )
      ).map((row) => row.id),
    );
    expect(await found(late[0]!.id)).toEqual([late[0]!.id]);
  });

  it('goes on where another one has stopped, and still shows only what was asked for', async () => {
    const { next } = await mia.phone.ok('GET /admin/api/players');
    const one = await world.parent({ nickname: 'Marble Turnip' });
    expect(await find('Marble Turnip', next)).toEqual({ rows: [] });
    const last = `${world.clock.now() + 1}.${randomUUID()}`;
    expect((await find('Marble Turnip', last)).rows.map((row) => row.playerId)).toEqual([one.id]);
    // orders and players have the same form of a page end
    expect(await mia.phone.ok('GET /admin/api/orders', { query: { cursor: next! } })).toEqual({ rows: [] });
  });
});

describe('one player', () => {
  it('is shown with everything that explains a letter to us', async () => {
    const parent = await buyer(world);
    const uid = await petName(parent, 'Zebra123');
    const { id } = await buy(world, parent, pack(world).id);
    await signal(world.db, parent.id, 'time', '4 hours in one', world.clock.now());
    await signal(world.db, parent.id, 'daily', '900 talks', world.clock.now() + 1);
    const familyId = await familyOf(parent);

    const { body: seen } = await look(parent.id);
    const { state } = await parent.ok('GET /v1/player');
    expect(seen).toEqual({
      playerId: parent.id,
      familyId,
      role: 'adult',
      nickname: 'Sunny Otter',
      level: state.level,
      createdAt: state.createdAt,
      lastDay: '2027-03-10',
      suspended: false,
      risk: 15,
      household: { players: 1, playing: 1, paused: false },
      state: { ...state, creatures: { [uid]: { ...state.creatures[uid], nickname: '*' } } },
      friends: [],
      orders: [expect.objectContaining({ id, status: 'granted', forPlayerId: parent.id, provider: 'google' })],
      ledger: expect.any(Array),
      signals: [
        { at: world.clock.now() + 1, rule: 'daily', points: 10, detail: '900 talks' },
        { at: world.clock.now(), rule: 'time', points: 5, detail: '4 hours in one' },
      ],
      devices: [{ id: parent.deviceId, platform: 'web', trust: 'basic', lastDay: '2027-03-10' }],
    });
    expect(seen.ledger[0]).toEqual({
      at: world.clock.now(),
      currency: expect.any(String),
      delta: expect.any(Number),
      reason: `store:${id}`,
    });
    expect(seen.ledger.at(-1)!.reason).toBe('opening');
    // the list says the same about this player
    const { state: _, household, friends, orders, ledger, signals, devices, ...row } = seen;
    expect((await find(parent.id)).rows).toEqual([row]);
  });

  it('is shown with the newest lines only', async () => {
    const parent = await world.parent();
    await world.db.query(
      `INSERT INTO ledger (player_id, at, currency, delta, reason)
       SELECT $1, n, 'buttons', 1, 'line ' || n FROM generate_series(1, 150) n`,
      [parent.id],
    );
    await world.db.query(
      `INSERT INTO signals (player_id, at, rule, points, detail) SELECT $1, n, 'time', 5, 'signal ' || n FROM generate_series(1, 230) n`,
      [parent.id],
    );
    const { body } = await look(parent.id);
    expect(body.ledger.map((l) => l.reason)).toEqual(Array.from({ length: 120 }, (_, i) => `line ${150 - i}`));
    expect(body.signals.map((s) => s.detail)).toEqual(Array.from({ length: 200 }, (_, i) => `signal ${230 - i}`));
    expect(body.risk).toBe(100);
  });

  it('is shown with the friends in other families, and with who has agreed to them', async () => {
    const [ours, theirs] = [await family(world), await family(world)];
    const friendsOf = async ({ id }: Phone) => (await look(id)).body.friends;
    const [rose, leo] = [ours, theirs].map(({ parent }) => ({ playerId: parent.id, nickname: 'Sunny Otter' }));
    const [ana, tim] = [ours, theirs].map(({ kid }) => ({ playerId: kid.id, nickname: 'Brave Marmot' }));
    const asked = world.clock.now();
    await ask(ours.kid, theirs.kid);
    expect(await friendsOf(ours.kid)).toEqual([{ ...tim, status: 'waiting', since: asked }]);
    world.clock.advance(HOUR);
    await sign(world, ours.kid);
    const yes = { at: asked + HOUR, by: rose };
    expect(await friendsOf(ours.kid)).toEqual([{ ...tim, status: 'waiting', since: asked, yesHere: yes }]);
    expect(await friendsOf(theirs.kid)).toEqual([{ ...ana, status: 'waiting', since: asked, yesThere: yes }]);
    world.clock.advance(HOUR);
    await accept(theirs.kid, ours.kid);
    await sign(world, theirs.kid);
    const friends = { status: 'friend', since: asked + 2 * HOUR };
    const both = { yesHere: yes, yesThere: { at: asked + 2 * HOUR, by: leo } };
    expect(await friendsOf(ours.kid)).toEqual([{ ...tim, ...friends, ...both }]);
    expect(await friendsOf(theirs.kid)).toEqual([
      { ...ana, ...friends, yesHere: both.yesThere, yesThere: both.yesHere },
    ]);
    // the family itself is on the page already
    expect(await friendsOf(ours.parent)).toEqual([]);

    // a grown-up who has gone has still said yes, and a request of somebody else hides no friend
    await world.db.query('UPDATE friendships SET b_ok_by = NULL, a_ok_by = NULL WHERE $1 IN (a_id, b_id)', [
      ours.kid.id,
    ]);
    world.clock.advance(HOUR);
    const grandma = await world.parent();
    await ask(grandma, ours.kid);
    const now = world.clock.now();
    expect(await friendsOf(ours.kid)).toEqual([
      { ...tim, ...friends, yesHere: { at: yes.at }, yesThere: { at: both.yesThere.at } },
      {
        playerId: grandma.id,
        nickname: 'Sunny Otter',
        status: 'waiting',
        since: now,
        yesThere: { at: now, by: { playerId: grandma.id, nickname: 'Sunny Otter' } },
      },
    ]);
    // whoever has bothered somebody ends it first: that is written below the others, on both pages
    await end(ours.kid, theirs.kid);
    const ended = { ...friends, status: 'ended', ended: { at: now, by: ana } };
    expect((await friendsOf(ours.kid)).slice(1)).toEqual([{ ...tim, ...ended }]);
    expect((await friendsOf(ours.kid))[0]!.playerId).toBe(grandma.id);
    expect(await friendsOf(theirs.kid)).toEqual([{ ...ana, ...ended }]);
  });

  it('has only the phones that are still signed in', async () => {
    const parent = await world.parent();
    const second = world.phone('ios');
    const login = { email: parent.email, password: parent.password };
    second.session = await second.ok('POST /v1/auth/login', {
      body: { ...login, deviceId: second.deviceId, work: await second.work() },
    });
    const phones = async () => (await look(parent.id)).body.devices.map((d) => [d.id, d.platform]).sort();
    expect(await phones()).toEqual(
      [
        [parent.deviceId, 'web'],
        [second.deviceId, 'ios'],
      ].sort(),
    );
    await second.ok('POST /v1/auth/logout');
    expect(await phones()).toEqual([[parent.deviceId, 'web']]);
    await world.db.query('UPDATE sessions SET expires_at = $2 WHERE player_id = $1', [parent.id, world.clock.now()]);
    expect(await phones()).toEqual([]);
  });

  it('is in the log once an hour for each colleague, also when somebody presses twice', async () => {
    const parent = await world.parent();
    const seen = async () => (await linesAbout(parent.id)).map((l) => [l.staff_id, l.action, l.detail]);
    const answers = await Promise.all(Array.from({ length: 5 }, () => look(parent.id)));
    expect(statuses(answers)).toEqual([200, 200, 200, 200, 200]);
    expect(await seen()).toEqual([[mia.id, 'player.view', null]]);
    // the same player: the log keeps ids as texts, so capital letters would be somebody else there
    expect(await look(parent.id.toUpperCase())).toMatchObject({ status: 200, body: { playerId: parent.id } });
    expect(await world.db.query('SELECT target FROM audit WHERE lower(target) = $1', [parent.id])).toEqual([
      { target: parent.id },
    ]);
    await look(parent.id, boss);
    world.clock.advance(HOUR - 1);
    await look(parent.id);
    expect(await seen()).toHaveLength(2);
    world.clock.advance(1);
    await look(parent.id);
    expect((await seen()).map(([who]) => who)).toEqual([mia.id, boss.id, mia.id]);
    expect((await log(world, boss))[0]).toMatchObject({
      actor: mia.email,
      action: 'player.view',
      target: parent.id,
    });
  });

  it('is not the only thing that is written down: leafing through the lists is, too, and has an end', async () => {
    const strict = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    const [eva, owner] = [await colleague(strict, 'support'), await colleague(strict, 'owner')];
    const { phone } = eva;
    const parent = await strict.parent();
    const lines = async () =>
      (await log(strict, owner))
        .filter((l) => l.actor === eva.email && l.action.startsWith('list.'))
        .map((l) => [l.action, l.target, l.detail]);
    // our own pages ask for one player or one family, once for every line that they show
    for (const query of [parent.id, parent.id.toUpperCase()])
      await phone.ok('GET /admin/api/players', { query: { query } });
    expect(await lines()).toEqual([]);

    await phone.ok('GET /admin/api/players');
    await phone.ok('GET /admin/api/players', { query: { query: parent.email } });
    await phone.ok('GET /admin/api/orders');
    for (let i = 0; i < 3; i++) await phone.ok('GET /admin/api/risk');
    // one line an hour for each list, and never what was typed
    expect((await lines()).sort()).toEqual([
      ['list.orders', 'orders', undefined],
      ['list.players', 'players', undefined],
      ['list.risk', 'risk', undefined],
    ]);

    // both lists share 150 pages an hour, however slowly somebody turns them
    for (let i = 3; i < 150; i++) {
      if (i % 50 === 0) strict.clock.advance(60_000);
      await phone.ok(i % 2 ? 'GET /admin/api/players' : 'GET /admin/api/orders');
    }
    for (const route of ['GET /admin/api/players', 'GET /admin/api/orders'] as const)
      expect(await phone.call(route)).toMatchObject({ status: 429, error: 'slowDown' });
    // whoever is helping somebody goes on
    expect((await phone.ok('GET /admin/api/players', { query: { query: parent.id } })).rows).toHaveLength(1);
    expect((await phone.call('GET /admin/api/risk')).status).toBe(200);
    strict.clock.advance(HOUR);
    expect((await phone.call('GET /admin/api/players')).status).toBe(200);
    expect(await lines()).toHaveLength(4);
    await strict.close();
  });

  it('is in the log once, also when the second look comes before the first one is written down', async () => {
    const parent = await world.parent();
    const { audit } = world.services;
    const write = audit.write.bind(audit);
    let reached = (): void => {};
    const halfWay = new Promise<void>((resolve) => {
      reached = resolve;
    });
    vi.spyOn(audit, 'write').mockImplementationOnce(async (t, ...line) => {
      reached();
      await untilOthersWait(world.db, t);
      await write(t, ...line);
    });
    const first = look(parent.id);
    await halfWay;
    const answers = await Promise.all([first, look(parent.id)]);
    vi.restoreAllMocks();
    expect(statuses(answers)).toEqual([200, 200]);
    expect(await linesAbout(parent.id)).toHaveLength(1);
  });

  it('who does not exist leaves no line', async () => {
    const id = randomUUID();
    expect(await look(id)).toMatchObject({ status: 404, error: 'notFound' });
    expect(await linesAbout(id)).toEqual([]);
  });
});

describe('orders', () => {
  it('are found by what has become of them, newest first', async () => {
    const parent = await buyer(world);
    const open = (await order(parent, outfit(world).id)).body.orderId;
    world.clock.advance(1_000);
    const { id: paid } = await buy(world, parent, pack(world).id);
    const list = async (query: Record<string, string> = {}) =>
      (await mia.phone.ok('GET /admin/api/orders', { query })).rows;
    expect((await list()).slice(0, 2).map((o) => [o.id, o.status])).toEqual([
      [paid, 'granted'],
      [open, 'created'],
    ]);
    expect((await list({ status: 'granted' })).map((o) => o.status)).toEqual(
      (await list({ status: 'granted' })).map(() => 'granted'),
    );
    expect((await list({ status: 'created' }))[0]!.id).toBe(open);
    for (const status of ['', 'paid,granted', 'GRANTED', 'open'])
      expect(await mia.phone.call('GET /admin/api/orders', { query: { status } }), status).toMatchObject({
        status: 400,
        error: 'invalid',
      });
  });

  it('come in pages as well', async () => {
    const parent = await buyer(world);
    const { id } = await buy(world, parent, pack(world).id);
    await world.db.query(
      `INSERT INTO orders (id, family_id, player_id, ordered_by, offer_id, offer, price_cents, provider, status, created_at)
       SELECT gen_random_uuid(), family_id, player_id, ordered_by, offer_id, offer, price_cents, provider, 'failed', created_at - n / 7
       FROM orders, generate_series(1, 60) n WHERE id = $1`,
      [id],
    );
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await mia.phone.ok('GET /admin/api/orders', {
        query: { status: 'failed', ...(cursor ? { cursor } : {}) },
      });
      seen.push(...page.rows.map((o) => o.id));
      cursor = page.next;
    } while (cursor);
    expect(seen).toHaveLength(60);
    expect(new Set(seen).size).toBe(60);
  });

  it('are taken back once, with one line in the log', async () => {
    const parent = await buyer(world);
    const offer = outfit(world);
    const { id } = await buy(world, parent, offer.id);
    const worn = (offer.grants[0] as { id: string }).id;
    const owned = async () => (await parent.ok('GET /v1/player')).state.wardrobe.owned;
    expect(await owned()).toContain(worn);
    const answers = await Promise.all([refund(id), refund(id, 'Pressed twice'), refund(id.toUpperCase())]);
    for (const answer of answers) expect(answer).toMatchObject({ status: 200, body: { id, status: 'refunded' } });
    expect(await owned()).not.toContain(worn);
    expect(await linesAbout(id)).toEqual([
      {
        staff_id: mia.id,
        action: 'order.refund',
        detail: { reason: expect.stringMatching(/^(Bought|Pressed) twice$/) },
      },
    ]);
    // the order says that it was us, the log says why
    expect((await look(parent.id)).body.orders).toEqual([
      expect.objectContaining({ id, status: 'refunded', note: 'refunded by support' }),
    ]);
  });

  it('say why somebody has paid and got nothing', async () => {
    const parent = await buyer(world);
    const offer = outfit(world);
    // the first sheet was closed too early, so there is a second order, and both are paid in the end
    const [first, second] = [(await order(parent, offer.id)).body, (await order(parent, offer.id)).body];
    expect((await confirm(parent, second.orderId, world.store.pay(second))).status).toBe(200);
    expect((await confirm(parent, first.orderId, world.store.pay(first))).error).toBe('receiptUsed');

    const inVain = { id: first.orderId, status: 'paid', note: expect.stringContaining('Paid twice') };
    expect((await mia.phone.ok('GET /admin/api/orders', { query: { status: 'paid' } })).rows[0]).toMatchObject(inVain);
    const { orders } = (await look(parent.id)).body;
    expect(orders.find((o) => o.id === first.orderId)).toMatchObject(inVain);
    expect(orders.find((o) => o.id === second.orderId)).not.toHaveProperty('note');
    for (const mine of await parent.ok('GET /v1/shop/orders')) expect(mine).not.toHaveProperty('note');

    // the money of the first one goes back, and what the second one has brought stays
    expect((await refund(first.orderId.toUpperCase())).body).toMatchObject({
      status: 'refunded',
      note: 'refunded by support',
    });
    expect(await linesAbout(first.orderId)).toHaveLength(1);
    const worn = (offer.grants[0] as { id: string }).id;
    expect((await parent.ok('GET /v1/player')).state.wardrobe.owned).toContain(worn);
  });

  it('are taken back once when the store is as quick as the support team', async () => {
    const parent = await buyer(world);
    const offer = pack(world);
    const { id, receipt } = await buy(world, parent, offer.id);
    const item = offer.grants.find((g) => g.type === 'item')!;
    const notices = [{ kind: 'refund', transactionId: world.store.transactionOf(receipt) }];
    const fromTheStore = () =>
      world
        .phone()
        .send(
          'POST',
          '/v1/store/google/notifications',
          { notices },
          { headers: { authorization: 'Bearer from-the-store' } },
        );
    const answers = await Promise.all([fromTheStore(), refund(id), fromTheStore(), refund(id)]);
    expect(statuses(answers)).toEqual([200, 200, 200, 200]);
    expect(
      await world.db.query('SELECT delta FROM ledger WHERE reason = $1 AND currency = $2', [
        `refund:${id}`,
        `item:${item.id}`,
      ]),
    ).toEqual([{ delta: -item.qty }]);
    // whoever was quicker has written it down: a note of the store and a line of a colleague never stand together
    const [stored] = await world.db.query<{ note: string }>('SELECT note FROM orders WHERE id = $1', [id]);
    expect(await linesAbout(id)).toHaveLength(stored!.note === 'refunded by support' ? 1 : 0);
  });

  it('are refused when nobody has paid, and found also when the player has gone', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const open = (await order(parent, outfit(world).id)).body.orderId;
    expect(await refund(open)).toMatchObject({ status: 409, error: 'conflict' });
    expect(await refund(randomUUID())).toMatchObject({ status: 404, error: 'notFound' });
    expect(await linesAbout(open)).toEqual([]);

    const { id } = await buy(world, parent, outfit(world, 1).id, kid.id);
    await parent.ok('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: parent.password } });
    expect(await look(kid.id)).toMatchObject({ status: 404 });
    expect(await refund(id)).toMatchObject({ status: 200, body: { id, status: 'refunded', forPlayerId: '' } });
    expect(await linesAbout(id)).toHaveLength(1);
  });
});

describe('no answer of the console', () => {
  it('has a pet name, an address or the name of a family in it', async () => {
    const parent = await buyer(world);
    await parent.ok('PATCH /v1/family', { body: { name: 'The Quaggas' } });
    await petName(parent, 'Zebra123');
    const { id } = await buy(world, parent, pack(world).id);
    await signal(world.db, parent.id, 'forged', 'sys.grant', world.clock.now());
    const params = { id: parent.id };
    await mia.phone.ok('POST /admin/api/players/:id/grant', {
      params,
      body: { grants: [{ type: 'pot' }], reason: 'Lost a pot' },
    });
    const answers = [
      await look(parent.id),
      await mia.phone.call('GET /admin/api/players', { query: { query: parent.email } }),
      await mia.phone.call('GET /admin/api/players'),
      await mia.phone.call('GET /admin/api/grants'),
      await mia.phone.call('GET /admin/api/risk'),
      await mia.phone.call('GET /admin/api/orders'),
      await refund(id),
      await boss.phone.call('GET /admin/api/audit'),
    ];
    for (const { status, body } of answers) {
      expect(status).toBe(200);
      expect(JSON.stringify(body)).toMatch(new RegExp(`${parent.id}|${id}`));
      expect(JSON.stringify(body)).not.toMatch(new RegExp(`Zebra123|Quagga|${parent.email}`, 'i'));
    }
  });
});

describe('the family', () => {
  it('reads in its export what was done and why, but not by whom', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const { id } = await buy(world, parent, pack(world).id, kid.id);
    const params = { id: kid.id };
    await look(kid.id);
    const give = (grants: object[], reason: string) =>
      mia.phone.ok('POST /admin/api/players/:id/grant', { params, body: { grants: grants as never, reason } });
    await give([{ type: 'buttons', amount: 5 }], 'Lost five buttons');
    await give([{ type: 'pot' }], 'Lost a pot');
    await mia.phone.ok('POST /admin/api/risk/:id', { params, body: { decision: 'clear', note: 'Shared phone' } });
    await refund(id, 'Bought by mistake');
    const file = await parent.ok('GET /v1/account/export');
    const [mine, theirs] = (file as { players: Array<{ playerId: string; support: unknown }> }).players
      .sort((a) => (a.playerId === parent.id ? -1 : 1))
      .map((player) => player.support);
    const at = new Date(world.clock.now()).toISOString();
    expect(mine).toEqual({ waiting: [], done: [], looked: [] });
    expect(theirs).toEqual({
      waiting: [{ at, grants: [{ type: 'pot' }], reason: 'Lost a pot' }],
      done: [
        { at, action: 'player.grant', reason: 'Lost five buttons', status: 'granted' },
        { at, action: 'player.grant', reason: 'Lost a pot', status: 'pending' },
        { at, action: 'risk.clear', reason: 'Shared phone' },
        { at, action: 'order.refund', reason: 'Bought by mistake' },
      ],
      looked: [{ day: at.slice(0, 10), why: expect.stringContaining('to help') }],
    });
    expect(JSON.stringify(file)).not.toMatch(new RegExp(`${mia.id}|${mia.email}`));
  });

  it('reads on which days somebody of the team has looked, each of them once and without the hour', () =>
    office(async (small) => {
      const [ada, ben] = [await colleague(small, 'support'), await colleague(small, 'support')];
      const parent = await small.parent();
      const kid = await small.kid(parent);
      const open = ({ phone }: Colleague) => phone.ok('GET /admin/api/players/:id', { params: { id: kid.id } });
      for (const who of [ada, ben, ada]) {
        await open(who);
        small.clock.advance(HOUR);
      }
      // the last moment of a day, and the first one of the next: less than an hour, and still another day
      const midnight = Date.UTC(2027, 2, 14);
      small.clock.set(midnight - HOUR);
      await signInAgain(ada);
      for (const at of [midnight - 1, midnight, midnight + 1]) {
        small.clock.set(at);
        await open(ada);
      }
      expect(await small.db.query("SELECT 1 FROM audit WHERE action = 'player.view'")).toHaveLength(5);

      const { players } = (await parent.ok('GET /v1/account/export')) as {
        players: Array<{ playerId: string; support: { looked: unknown[] } }>;
      };
      const looked = (id: string) => players.find((player) => player.playerId === id)!.support.looked;
      const why = 'Our support team looked at this account, to help or to check something unusual';
      expect(looked(kid.id)).toEqual(['2027-03-10', '2027-03-13', '2027-03-14'].map((day) => ({ day, why })));
      expect(looked(parent.id)).toEqual([]);
    }));

  it('takes what waits along when it goes, and an old request goes by itself', () =>
    office(async (small) => {
      const ada = await colleague(small, 'support');
      const [gone, stays] = [await small.parent(), await small.parent()];
      for (const { id } of [gone, stays])
        await ada.phone.ok('POST /admin/api/players/:id/grant', {
          params: { id },
          body: { grants: [{ type: 'pot' }], reason: 'Lost a pot' },
        });
      const waiting = async () =>
        (await small.db.query<{ player_id: string }>('SELECT player_id FROM pending_grants')).map((g) => g.player_id);
      await gone.ok('DELETE /v1/account', { body: { password: gone.password } });
      small.clock.advance(GRACE_DAYS * DAY);
      await small.services.farewell.deleteDue();
      expect(await waiting()).toEqual([stays.id]);
      // the lines stay with an id that leads to nobody
      expect(await small.db.query('SELECT 1 FROM audit WHERE target = $1', [gone.id])).toHaveLength(1);

      small.clock.advance((90 - GRACE_DAYS) * DAY);
      expect(await removeOld(small.services.base)).toContain(' 0 large gifts that waited, ');
      expect(await waiting()).toEqual([stays.id]);
      small.clock.advance(1);
      expect(await removeOld(small.services.base)).toContain(' 1 large gifts that waited, ');
      expect(await waiting()).toEqual([]);
    }));
});
