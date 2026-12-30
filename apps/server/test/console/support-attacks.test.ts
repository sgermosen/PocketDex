/** Somebody of the support team who wants more for the own family than is allowed, and phones that want to be heard by it. */
import type { Command, Grant } from '@game/core';
import { HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compareLedger } from '../../src/services/ledger.ts';
import { buyer, confirm, order, outfit } from '../shop/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague, use } from '../support/staff.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { signIn, statuses } from './support.ts';

const REASON = 'Lost on the way home';
const FORGED = { rule: 'forged', points: 40 };

let world: World;
let mia: Colleague;
/** The game of Mia, at home. */
let own: Phone;
/** Mia is signed in at a second computer as well. */
let elsewhere: Phone;
beforeAll(async () => {
  world = await startWorld();
  mia = await colleague(world, 'support');
  elsewhere = use(world.phone(), (await signIn(world.phone(), mia.email, mia.password, mia.code())).body);
  own = await buyer(world);
});
afterAll(() => world?.close());

const give = (grants: Grant[], desk = mia.phone, more: { nonce?: string; timestamp?: number } = {}) =>
  desk.call('POST /admin/api/players/:id/grant', { params: { id: own.id }, body: { grants, reason: REASON }, ...more });
const waiting = async () => (await mia.phone.ok('GET /admin/api/grants')).filter((g) => g.playerId === own.id);
const load = () => own.ok('GET /v1/player');

describe('somebody of the team who plays at home', () => {
  it('gets no creature alone: neither at once, nor as a seed, nor behind something small, nor with an own yes', async () => {
    const { content } = world.services.live;
    const speciesId = content.species[0]!.id;
    const seeds = content.items.filter(({ kind }) => kind === 'seed');
    expect(seeds.length).toBeGreaterThan(0);
    const ways: Grant[][] = [
      [{ type: 'creature', speciesId }],
      [{ type: 'meet', speciesId }],
      [{ type: 'seed', speciesId, meters: 1 }],
      [{ type: 'pot' }],
      ...seeds.map(({ id }): Grant[] => [{ type: 'item', id, qty: 1 }]),
      [
        { type: 'buttons', amount: 1 },
        { type: 'item', id: seeds[0]!.id, qty: 1 },
      ],
    ];
    const before = await load();
    const said = await Promise.all(
      ways.flatMap((grants) => [mia.phone, elsewhere].map(async (desk) => (await give(grants, desk)).body)),
    );
    expect(said).toEqual(said.map(() => ({ status: 'pending' })));

    const requests = await waiting();
    expect(requests).toHaveLength(2 * ways.length);
    const params = { id: requests[0]!.id };
    const yes = await Promise.all(
      [mia.phone, elsewhere, mia.phone].map((desk) =>
        desk.call('POST /admin/api/grants/:id', { params, body: { approve: true } }),
      ),
    );
    expect(statuses(yes)).toEqual([403, 403, 403]);
    expect(await waiting()).toEqual(requests);
    expect(await load()).toEqual(before);
  });

  it('gets a gift once, however often the same request is sent', async () => {
    const before = await load();
    const again = { nonce: 'ab'.repeat(16), timestamp: world.clock.now() };
    const answers = await Promise.all(
      Array.from({ length: 10 }, () => give([{ type: 'buttons', amount: 3 }], mia.phone, again)),
    );
    expect(statuses(answers)).toEqual([200, ...Array.from({ length: 9 }, () => 401)]);
    expect((await load()).state.wallet.buttons).toBe(before.state.wallet.buttons + 3);
    // the same signature does not carry more either
    const more = { body: { grants: [{ type: 'buttons' as const, amount: 300 }], reason: REASON } };
    expect(
      await mia.phone.call('POST /admin/api/players/:id/grant', {
        params: { id: own.id },
        ...more,
        signedBody: { grants: [{ type: 'buttons', amount: 3 }], reason: REASON },
      }),
    ).toMatchObject({ status: 401, error: 'signature' });
    expect((await load()).state.wallet.buttons).toBe(before.state.wallet.buttons + 3);
  });

  it('gets the money of an order back or the things, never both', async () => {
    const offer = outfit(world);
    const worn = (offer.grants[0] as { id: string }).id;
    const { body } = await order(own, offer.id);
    const receipt = world.store.pay(body);
    const transactionId = world.store.transactionOf(receipt);
    // paid, but the answer of the server got lost with its delivery
    await world.db.query("UPDATE orders SET status = 'paid', transaction_id = $2, paid_at = $3 WHERE id = $1", [
      body.orderId,
      transactionId,
      world.clock.now(),
    ]);
    const refund = (desk: Phone) =>
      desk.call('POST /admin/api/orders/:id/refund', { params: { id: body.orderId }, body: { reason: REASON } });
    expect(statuses(await Promise.all([refund(mia.phone), refund(elsewhere)]))).toEqual([200, 200]);

    // everything that brings an order to life otherwise: the phone, the store, and our own job
    const notices = [{ kind: 'purchase', transactionId, orderId: body.orderId, productId: body.productId }];
    const headers = { authorization: 'Bearer from-the-store' };
    await Promise.all([
      confirm(own, body.orderId, receipt),
      world.phone().send('POST', '/v1/store/google/notifications', { notices }, { headers }),
      world
        .phone()
        .send('POST', '/v1/store/google/notifications', { notices: [{ ...notices[0], receipt }] }, { headers }),
      world.services.settlement.repair(),
    ]);
    const { state } = await load();
    expect(state.wardrobe.owned).not.toContain(worn);
    expect(await world.db.query('SELECT status, note FROM orders WHERE id = $1', [body.orderId])).toEqual([
      { status: 'refunded', note: 'refunded by support' },
    ]);
    expect(await world.db.query('SELECT action FROM audit WHERE target = $1', [body.orderId])).toEqual([
      { action: 'order.refund' },
    ]);
    expect(await compareLedger(world.db, own.id, state)).toEqual([]);
  });
});

describe('a changed app', () => {
  it('cannot write to the team: what it calls a command stays outside', async () => {
    const parent = await world.parent();
    const signals = async () =>
      (await mia.phone.ok('GET /admin/api/risk'))
        .find(({ playerId }) => playerId === parent.id)
        ?.signals.map(({ rule, points, detail }) => ({ rule, points, detail }));
    const send = async (type: string) => {
      const { rev } = await parent.ok('GET /v1/player');
      const { body } = await parent.sync(rev, parent.queue([{ type } as unknown as Command]));
      expect(body.results.map((r) => r.error)).toEqual(['forbidden']);
    };
    await send('sys.call rose@example.com, 600 000 000');
    expect(await signals()).toEqual([{ ...FORGED, detail: 'sys.unknown' }]);
    // the same text also reaches neither the table nor the log of the server
    const stored = await world.db.query('SELECT * FROM signals');
    expect(JSON.stringify([stored, world.log])).not.toContain('rose@');

    // but which of our own commands it has tried is worth knowing
    world.clock.advance(25 * HOUR);
    await send('sys.grant');
    const [row] = await world.db.query('SELECT detail FROM signals WHERE player_id = $1 ORDER BY id DESC LIMIT 1', [
      parent.id,
    ]);
    expect(row).toEqual({ detail: 'sys.grant' });
  });
});
