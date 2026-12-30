/** Paid for nothing: twice for the same look, or for a child who is not here any more. Nobody may keep that money. */
import { DAY, HOUR, storeProductId } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { StoreNotice } from '../../src/adapters.ts';
import { compareLedger } from '../../src/services/ledger.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { buy, buyer, confirm, order, orderAgain, outfit, pass } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const stateOf = async (phone: Phone) => (await phone.ok('GET /v1/player')).state;
const orderOf = async (id: string) =>
  (await world.db.query<{ status: string; note: string }>('SELECT status, note FROM orders WHERE id = $1', [id]))[0]!;
const fromTheStore = (...notices: StoreNotice[]) =>
  world
    .phone()
    .send(
      'POST',
      '/v1/store/google/notifications',
      { notices },
      { headers: { authorization: 'Bearer from-the-store' } },
    );
const listed = async (phone: Phone, id: string) =>
  (await phone.ok('GET /v1/shop/orders')).find((order) => order.id === id)!;
const complaints = (id: string) => world.log.filter((l) => l.includes('could not be delivered') && l.includes(id));

/** Two grown-ups with a phone each, and a child. */
async function family() {
  const mum = await buyer(world);
  const dad = await world.parent({ familyCode: await mum.invite() });
  await world.settled();
  await world.phone().ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', dad.email) } });
  const kid = await world.kid(mum);
  const offer = outfit(world);
  const look = offer.grants.map((g) => (g.type === 'cosmetic' ? g.id : ''))[0]!;
  return { mum, dad, kid, offer, look };
}

describe('the same look, paid by two grown-ups', () => {
  it('is there once, and the second money can go back', async () => {
    const { mum, dad, kid, offer, look } = await family();
    const first = await order(mum, offer.id, kid.id);
    // her sheet is open. He hears of it, and pays all the same
    expect(await order(dad, offer.id, kid.id)).toMatchObject({ status: 409, error: 'conflict' });
    const second = await orderAgain(dad, offer.id, kid.id);
    const [hers, his] = [world.store.pay(first.body), world.store.pay(second.body)];
    const answers = await Promise.all([confirm(mum, first.body.orderId, hers), confirm(dad, second.body.orderId, his)]);
    expect(answers.map((a) => a.error ?? a.body.order.status).sort()).toEqual(['granted', 'receiptUsed']);
    const [there, twice] = answers[0]!.status === 200 ? [first, second] : [second, first];
    const [good, open] = twice === second ? [hers, his] : [his, hers];

    // Google returns what nobody has finished, and whoever looks after the families sees which order it is
    await world.settled();
    expect(world.store.finished).toContain(good.purchaseToken);
    expect(world.store.finished).not.toContain(open.purchaseToken);
    expect(await orderOf(twice.body.orderId)).toMatchObject({ status: 'paid', note: expect.stringMatching(/twice/) });
    expect(complaints(twice.body.orderId)).toHaveLength(1);
    // the drawer with the receipts does not promise that it still comes
    expect((await listed(mum, twice.body.orderId)).needless).toBe(true);
    expect(await listed(mum, there.body.orderId)).toMatchObject({ status: 'granted' });
    expect(await listed(mum, there.body.orderId)).not.toHaveProperty('needless');

    // and that costs nobody the look
    await fromTheStore({ kind: 'refund', transactionId: world.store.transactionOf(open) });
    expect((await orderOf(twice.body.orderId)).status).toBe('refunded');
    expect((await orderOf(there.body.orderId)).status).toBe('granted');
    expect(await listed(mum, twice.body.orderId)).not.toHaveProperty('needless');
    const state = await stateOf(kid);
    expect(state.wardrobe.owned).toContain(look);
    expect(await compareLedger(world.db, kid.id, state)).toEqual([]);
  });

  it('is also there once when the first one pays in cash, a day later', async () => {
    const { mum, dad, kid, offer } = await family();
    const { body } = await order(mum, offer.id, kid.id);
    const cash = world.store.pay(body, { pending: true });
    world.clock.advance(2 * HOUR);
    await world.services.settlement.repair();
    expect((await buy(world, dad, offer.id, kid.id)).answer.body.order.status).toBe('granted');
    world.clock.advance(DAY);
    world.store.settle(cash);
    // nobody has this phone in the hand, so the message of the store comes first
    const { orderId } = body;
    const transactionId = world.store.transactionOf(cash);
    await fromTheStore({
      kind: 'purchase',
      transactionId,
      orderId,
      productId: storeProductId(offer.id),
      receipt: cash,
    });
    expect(await confirm(mum, orderId, cash)).toMatchObject({ status: 409, error: 'receiptUsed' });
    await world.settled();
    await world.services.settlement.repair();
    expect(world.store.finished).not.toContain(cash.purchaseToken);
    expect((await orderOf(orderId)).status).toBe('paid');
  });

  it('can be bought again when the money of the first one went back', async () => {
    const { mum, kid, offer, look } = await family();
    const { receipt } = await buy(world, mum, offer.id, kid.id);
    expect(await order(mum, offer.id, kid.id)).toMatchObject({ status: 409, error: 'offerUnavailable' });
    await fromTheStore({ kind: 'refund', transactionId: world.store.transactionOf(receipt) });
    expect((await stateOf(kid)).wardrobe.owned).not.toContain(look);
    expect((await buy(world, mum, offer.id, kid.id)).answer.body.order.status).toBe('granted');
    expect((await stateOf(kid)).wardrobe.owned).toContain(look);
  });
});

describe('a payment for a child who is not here any more', () => {
  it('is not called "on its way", and stays open in the store', async () => {
    const { mum, kid } = await family();
    const { body } = await order(mum, pass(world).id, kid.id);
    const receipt = world.store.pay(body);
    await mum.ok('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: mum.password } });
    expect(await confirm(mum, body.orderId, receipt)).toMatchObject({ status: 409, error: 'receiptUsed' });
    await world.settled();
    expect(world.store.finished).not.toContain(receipt.purchaseToken);
    expect(await orderOf(body.orderId)).toMatchObject({ status: 'paid', note: 'the player does not exist any more' });
    expect(await listed(mum, body.orderId)).toMatchObject({ status: 'paid', needless: true });
  });
});
