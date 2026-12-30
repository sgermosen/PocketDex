/** After the payment: everything is delivered exactly once, whatever goes wrong on the way. */
import { DAY, HOUR, MINUTE, storeProductId } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { StoreNotice, StoreVerifier } from '../../src/adapters.ts';
import { compareLedger } from '../../src/services/ledger.ts';
import { createGoogleStore } from '../../src/store/google.ts';
import { FakeGoogle, PUSH, pushMessage, serviceAccount } from '../adapters/fake-google.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { buy, buyer, confirm, order, outfit, pack, pass, sellShortcuts } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
  await sellShortcuts(world, true);
});
afterAll(() => world?.close());

const stateOf = async (phone: Phone) => (await phone.ok('GET /v1/player')).state;
const booked = (phone: Phone, orderId: string, where = world) =>
  where.db.query<{ currency: string; delta: number }>(
    'SELECT currency, delta FROM ledger WHERE player_id = $1 AND reason = $2 ORDER BY currency',
    [phone.id, `store:${orderId}`],
  );
const statusOf = async (orderId: string, where = world) =>
  (await where.db.query<{ status: string }>('SELECT status FROM orders WHERE id = $1', [orderId]))[0]!.status;
const fromTheStore = (notices: StoreNotice[], authorization = 'Bearer from-the-store') =>
  world.phone().send('POST', '/v1/store/google/notifications', { notices }, { headers: { authorization } });

describe('a paid order', () => {
  it('is delivered, written into the ledger and reported to the store', async () => {
    const parent = await buyer(world);
    const offer = pack(world);
    const item = offer.grants.find((g) => g.type === 'item')!;
    const before = await stateOf(parent);
    const { id, receipt, answer } = await buy(world, parent, offer.id);
    expect(answer.body.order).toMatchObject({ id, status: 'granted', forPlayerId: parent.id });
    expect(answer.body.player?.state.bag[item.id]).toBe((before.bag[item.id] ?? 0) + item.qty);
    expect(await booked(parent, id)).toEqual(
      expect.arrayContaining([{ currency: `item:${item.id}`, delta: item.qty }]),
    );
    await world.settled();
    expect(world.store.finished).toContain(receipt.purchaseToken);
    expect(await compareLedger(world.db, parent.id, await stateOf(parent))).toEqual([]);
  });

  it('for a child reaches the phone of the child', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const offer = outfit(world);
    const { rev } = await kid.ok('GET /v1/player');
    const { answer } = await buy(world, parent, offer.id, kid.id);
    expect(answer.body).toEqual({ order: expect.objectContaining({ status: 'granted', forPlayerId: kid.id }) });
    const { body } = await kid.sync(rev, []);
    expect(body.state?.wardrobe.owned).toContain(offer.grants[0]!.type === 'cosmetic' ? offer.grants[0]!.id : '');
  });

  it('is granted once, however often the phone confirms it', async () => {
    const parent = await buyer(world);
    const { id, receipt } = await buy(world, parent, pack(world).id);
    const first = await stateOf(parent);
    for (let i = 0; i < 3; i++)
      expect(await confirm(parent, id, receipt)).toMatchObject({ status: 200, body: { order: { status: 'granted' } } });
    expect((await stateOf(parent)).bag).toEqual(first.bag);
  });

  it('is granted once when the same receipt arrives twenty times at the same moment', async () => {
    const parent = await buyer(world);
    const offer = pack(world);
    const before = await stateOf(parent);
    const { body } = await order(parent, offer.id);
    const receipt = world.store.pay(body);
    const answers = await Promise.all(Array.from({ length: 20 }, () => confirm(parent, body.orderId, receipt)));
    expect(answers.map((a) => a.status)).toEqual(Array(20).fill(200));
    const item = offer.grants.find((g) => g.type === 'item')!;
    expect((await stateOf(parent)).bag[item.id]).toBe((before.bag[item.id] ?? 0) + item.qty);
    expect(await booked(parent, body.orderId)).toHaveLength(offer.grants.length);
    expect(await compareLedger(world.db, parent.id, await stateOf(parent))).toEqual([]);
  });

  it('keeps the content that was sold, even if the offer changes before the payment', async () => {
    const parent = await buyer(world);
    const { live } = world.services;
    const offer = pack(world);
    const item = offer.grants.find((g) => g.type === 'item')!;
    const { body } = await order(parent, offer.id);
    await live.save(
      { ...live.config, offers: [{ ...offer, grants: [{ type: 'item', id: item.id, qty: 1 }] }] },
      'editor@example.com',
    );
    const { bag } = await stateOf(parent);
    await confirm(parent, body.orderId, world.store.pay(body));
    expect((await stateOf(parent)).bag[item.id]).toBe((bag[item.id] ?? 0) + item.qty);
    await live.save({ ...live.config, offers: [] }, 'editor@example.com');
  });

  it('is honoured late, after the order had expired', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, outfit(world).id);
    const receipt = world.store.pay(body);
    world.clock.advance(2 * DAY);
    await world.services.settlement.repair();
    expect(await statusOf(body.orderId)).toBe('expired');
    expect(await confirm(parent, body.orderId, receipt)).toMatchObject({
      status: 200,
      body: { order: { status: 'granted' } },
    });
  });
});

describe('a receipt', () => {
  it('of another order is refused', async () => {
    const parent = await buyer(world);
    const cheap = await order(parent, outfit(world).id);
    const expensive = await order(parent, pass(world).id);
    const receipt = world.store.pay(cheap.body);
    expect(await confirm(parent, expensive.body.orderId, receipt)).toMatchObject({
      status: 422,
      error: 'receiptRefused',
    });
    expect((await confirm(parent, cheap.body.orderId, receipt)).status).toBe(200);
    expect((await stateOf(parent)).passDays).toBe(0);
    expect(await world.db.query('SELECT rule, detail FROM signals WHERE player_id = $1', [parent.id])).toEqual([
      { rule: 'receipt', detail: 'receipt of another order' },
    ]);
  });

  it('counts for one order only, even if the store does not know our orders', async () => {
    const parent = await buyer(world);
    const [first, second] = [await order(parent, outfit(world).id), await order(parent, pass(world).id)];
    const { settlement } = world.services;
    await settlement.paid(first.body.orderId, { transactionId: 'bill-1' });
    await expect(
      settlement.paid(second.body.orderId, { transactionId: 'bill-1', by: parent.id }),
    ).rejects.toMatchObject({ code: 'receiptUsed', status: 409 });
    await expect(settlement.paid(first.body.orderId, { transactionId: 'bill-2' })).rejects.toMatchObject({
      code: 'receiptUsed',
    });
    expect(await statusOf(second.body.orderId)).toBe('created');
  });

  it('that somebody made up, or that is for the order of another family, changes nothing', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, outfit(world).id);
    expect(
      await confirm(parent, body.orderId, { provider: 'google', productId: 'x', purchaseToken: 'made-up' }),
    ).toMatchObject({ status: 422, error: 'receiptRefused' });
    expect(await confirm(parent, body.orderId, { provider: 'sandbox', decision: 'approve' })).toMatchObject({
      status: 422,
      error: 'receiptRefused',
    });
    expect(await confirm(parent, body.orderId, { provider: 'apple', jws: 'x' })).toMatchObject({
      status: 422,
      error: 'receiptRefused',
    });
    const stranger = await buyer(world);
    expect(await confirm(stranger, body.orderId, world.store.pay(body))).toMatchObject({
      status: 404,
      error: 'notFound',
    });
    expect(await booked(parent, body.orderId)).toEqual([]);
  });

  it('that is still pending, or that nobody can check right now, may be sent again', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, outfit(world).id);
    const receipt = world.store.pay(body, { pending: true });
    const pending = await confirm(parent, body.orderId, receipt);
    expect(pending).toMatchObject({ status: 503, error: 'receiptPending', body: { retryAfter: 30 } });
    expect(pending.headers['retry-after']).toBe('30');
    world.store.settle(receipt);
    world.store.broken = true;
    expect(await confirm(parent, body.orderId, receipt)).toMatchObject({ status: 503, error: 'receiptPending' });
    world.store.broken = false;
    expect((await confirm(parent, body.orderId, receipt)).status).toBe(200);
  });
});

describe('messages from the store', () => {
  it('need the signature of the store', async () => {
    expect(await fromTheStore([], 'Bearer somebody-else')).toMatchObject({ status: 400, error: 'invalid' });
    expect(await world.phone().send('POST', '/v1/store/apple/notifications', { signedPayload: 'x' })).toMatchObject({
      status: 404,
    });
    expect((await fromTheStore([{ kind: 'refund', transactionId: 'unknown' }])).status).toBe(200);
  });

  it('about a payment are enough to deliver it, also when the phone was too slow', async () => {
    const parent = await buyer(world);
    const offer = pack(world);
    const { body } = await order(parent, offer.id);
    const receipt = world.store.pay(body);
    const notice: StoreNotice = {
      kind: 'purchase',
      transactionId: world.store.transactionOf(receipt),
      productId: storeProductId(offer.id),
      orderId: body.orderId,
    };
    expect((await fromTheStore([{ ...notice, productId: 'something.else' }])).status).toBe(200);
    expect(await statusOf(body.orderId)).toBe('created');
    // the store repeats itself, and the phone arrives in the middle
    await Promise.all([fromTheStore([notice]), confirm(parent, body.orderId, receipt), fromTheStore([notice, notice])]);
    const item = offer.grants.find((g) => g.type === 'item')!;
    expect(await booked(parent, body.orderId)).toEqual(
      expect.arrayContaining([{ currency: `item:${item.id}`, delta: item.qty }]),
    );
    expect((await confirm(parent, body.orderId, receipt)).status).toBe(200);
    await world.settled();
    expect(world.store.finished).toContain(receipt.purchaseToken);
  });

  it('about a refund take back what is left, once', async () => {
    const parent = await buyer(world);
    const offer = pack(world);
    const { id, receipt } = await buy(world, parent, offer.id);
    const item = offer.grants.find((g) => g.type === 'item')!;
    // one of them has been used in the meantime
    await world.db.query('UPDATE players SET state = jsonb_set(state, $2, $3) WHERE id = $1', [
      parent.id,
      ['bag', item.id],
      String(item.qty - 1),
    ]);
    const notice: StoreNotice = { kind: 'refund', transactionId: world.store.transactionOf(receipt) };
    await Promise.all([fromTheStore([notice]), fromTheStore([notice])]);
    const state = await stateOf(parent);
    expect(state.bag[item.id] ?? 0).toBe(0);
    expect(await statusOf(id)).toBe('refunded');
    const [taken] = await world.db.query<{ delta: number }>(
      'SELECT delta FROM ledger WHERE player_id = $1 AND reason = $2 AND currency = $3',
      [parent.id, `refund:${id}`, `item:${item.id}`],
    );
    expect(taken!.delta).toBe(-(item.qty - 1));
    // the old receipt does not bring it back
    expect(await confirm(parent, id, receipt)).toMatchObject({ status: 200, body: { order: { status: 'refunded' } } });
    expect((await stateOf(parent)).bag[item.id] ?? 0).toBe(0);
  });
});

describe('the repair job', () => {
  it('tells the store about a delivery when it could not be reached before', async () => {
    const parent = await buyer(world);
    world.store.broken = false;
    const { body } = await order(parent, outfit(world).id);
    const receipt = world.store.pay(body);
    const { finish } = world.store;
    world.store.finish = async () => Promise.reject(new Error('timeout'));
    expect((await confirm(parent, body.orderId, receipt)).status).toBe(200);
    await world.settled();
    world.store.finish = finish;
    expect(world.store.finished).not.toContain(receipt.purchaseToken);
    world.clock.advance(3 * MINUTE);
    await world.services.settlement.repair();
    expect(world.store.finished).toContain(receipt.purchaseToken);
    const checks = world.store.finished.length;
    world.clock.advance(3 * MINUTE);
    await world.services.settlement.repair();
    expect(world.store.finished).toHaveLength(checks);
  });

  it('delivers later what could not be delivered at once', async () => {
    const parent = await buyer(world);
    const offer = outfit(world);
    const { body } = await order(parent, offer.id);
    const receipt = world.store.pay(body);
    // a broken offer in the order stands for any mistake of ours
    const [row] = await world.db.query<{ offer: object }>('SELECT offer FROM orders WHERE id = $1', [body.orderId]);
    const sold = row!.offer;
    await world.db.query('UPDATE orders SET offer = $2 WHERE id = $1', [
      body.orderId,
      JSON.stringify({ ...sold, grants: [{ type: 'item', id: 'no-such-thing', qty: 1 }] }),
    ]);
    expect(await confirm(parent, body.orderId, receipt)).toMatchObject({
      status: 200,
      body: { order: { status: 'paid' } },
    });
    expect(world.log.some((l) => l.includes('could not be delivered') && l.includes(body.orderId))).toBe(true);
    await world.db.query('UPDATE orders SET offer = $2 WHERE id = $1', [body.orderId, JSON.stringify(sold)]);
    await world.services.settlement.repair();
    expect(await statusOf(body.orderId)).toBe('granted');
    expect((await stateOf(parent)).wardrobe.owned).toContain((offer.grants[0] as { id: string }).id);
  });

  it('finds refunds whose message was lost', async () => {
    const parent = await buyer(world);
    const { id, receipt } = await buy(world, parent, outfit(world).id);
    world.store.refunds = [{ kind: 'refund', transactionId: world.store.transactionOf(receipt) }];
    await world.services.settlement.findRefunds();
    expect(await statusOf(id)).toBe('refunded');
    world.store.refunds = [];
  });

  it('keeps unpaid orders for an hour', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, outfit(world).id);
    world.clock.advance(HOUR - 1);
    await world.services.settlement.repair();
    expect(await statusOf(body.orderId)).toBe('created');
    world.clock.advance(1);
    await world.services.settlement.repair();
    expect(await statusOf(body.orderId)).toBe('expired');
  });
});
