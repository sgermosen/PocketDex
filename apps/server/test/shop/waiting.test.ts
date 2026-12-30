/** Cash, or the yes of somebody else, takes days. The limit of the month knows about it all the time. */
import { DAY, HOUR, MINUTE } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { atOnce, familyOf } from '../trades/at-once.ts';
import { buy, buyer, confirm, order, orderAgain, outfit, pass } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const waits = (phone: Phone, id: string) => phone.call('POST /v1/shop/orders/:id/waits', { params: { id } });

it('counts for the limit until the store gives it up, and not for an hour like one that nobody touched', async () => {
  const parent = await buyer(world);
  const offer = pass(world);
  await parent.ok('PUT /v1/family/players/:id/safety', {
    params: { id: parent.id },
    body: { monthlyCapCents: offer.cents },
  });
  const { body } = await order(parent, offer.id);
  const cash = world.store.pay(body, { pending: true });
  expect((await waits(parent, body.orderId)).status).toBe(200);
  world.clock.advance(2 * DAY);
  await world.services.settlement.repair();
  expect(await order(parent, offer.id)).toMatchObject({ status: 403, error: 'monthlyCap' });
  // telling it again makes it no longer
  expect((await waits(parent, body.orderId)).status).toBe(200);
  world.store.settle(cash);
  expect((await confirm(parent, body.orderId, cash)).body.order.status).toBe('granted');
  expect(await order(parent, offer.id)).toMatchObject({ status: 403, error: 'monthlyCap' });
});

it('gives the limit back after three days without a payment', async () => {
  const parent = await buyer(world);
  const offer = pass(world);
  await parent.ok('PUT /v1/family/players/:id/safety', {
    params: { id: parent.id },
    body: { monthlyCapCents: offer.cents },
  });
  const { body } = await order(parent, offer.id);
  await waits(parent, body.orderId);
  world.clock.advance(3 * DAY + HOUR);
  expect((await order(parent, offer.id)).status).toBe(200);
});

it('gives the limit back at once when the family has changed its mind', async () => {
  const parent = await buyer(world);
  const offer = pass(world);
  await parent.ok('PUT /v1/family/players/:id/safety', {
    params: { id: parent.id },
    body: { monthlyCapCents: offer.cents },
  });
  const { body } = await order(parent, offer.id);
  await waits(parent, body.orderId);
  await parent.ok('DELETE /v1/shop/orders/:id', { params: { id: body.orderId } });
  expect((await order(parent, offer.id)).status).toBe(200);
});

it('is seen by every grown-up of the family for as long as it may still cost money, and by nobody else', async () => {
  const mum = await buyer(world);
  const { code } = await mum.ok('POST /v1/family/invite', { body: { password: mum.password } });
  const dad = await world.parent({ familyCode: code });
  const kid = await world.kid(mum);
  const stranger = await buyer(world);
  const offer = pass(world);
  const seen = async (phone: Phone) =>
    (await phone.ok('GET /v1/shop/orders')).map(({ id, waits: yes, status }) => [id, yes, status]);

  const { body } = await order(mum, offer.id, kid.id);
  // the sheet of the store is open: nobody knows yet how she pays
  expect(await seen(dad)).toEqual([[body.orderId, undefined, 'created']]);
  await waits(mum, body.orderId);
  expect(await seen(dad)).toEqual([[body.orderId, true, 'created']]);

  world.clock.advance(2 * DAY);
  await world.services.settlement.repair();
  expect(await seen(dad)).toEqual([[body.orderId, true, 'expired']]);
  expect(await seen(mum)).toEqual(await seen(dad));
  expect(await seen(stranger)).toEqual([]);
  expect(await kid.call('GET /v1/shop/orders')).toMatchObject({ status: 403, error: 'parentOnly' });

  world.clock.advance(DAY);
  expect(await seen(dad)).toEqual([[body.orderId, undefined, 'expired']]);
});

it('is over for the whole family as soon as one of them gives up, or the money arrives', async () => {
  const mum = await buyer(world);
  const { code } = await mum.ok('POST /v1/family/invite', { body: { password: mum.password } });
  const dad = await world.parent({ familyCode: code });
  const offer = pass(world);
  const seen = async () => (await dad.ok('GET /v1/shop/orders')).map(({ waits: yes, status }) => [yes, status]);

  const { body: first } = await order(mum, offer.id);
  await waits(mum, first.orderId);
  await mum.ok('DELETE /v1/shop/orders/:id', { params: { id: first.orderId } });
  expect(await seen()).toEqual([[undefined, 'expired']]);

  world.clock.advance(HOUR);
  const { body: second } = await order(mum, offer.id);
  const cash = world.store.pay(second, { pending: true });
  await waits(mum, second.orderId);
  // he orders the same all the same. The first one can still be paid, so it has not ended with that
  world.clock.advance(HOUR);
  const { body: third } = await orderAgain(dad, offer.id, mum.id);
  expect(await seen()).toEqual([
    [undefined, 'created'],
    [true, 'expired'],
    [undefined, 'expired'],
  ]);
  await dad.ok('DELETE /v1/shop/orders/:id', { params: { id: third.orderId } });
  world.store.settle(cash);
  await confirm(mum, second.orderId, cash);
  expect(await seen()).toEqual([
    [undefined, 'expired'],
    [undefined, 'granted'],
    [undefined, 'expired'],
  ]);
});

/** Two grown-ups who may both buy, and their child. */
async function family() {
  const mum = await buyer(world);
  const dad = await world.parent({ familyCode: await mum.invite() });
  await world.settled();
  await world.phone().ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', dad.email) } });
  return { mum, dad, kid: await world.kid(mum) };
}
const conflict = { status: 409, error: 'conflict' };

describe('the same thing for the same child, wanted by a second grown-up', () => {
  it('is sold only to somebody who knows about the first one', async () => {
    const { mum, dad, kid } = await family();
    const offer = pass(world);
    const { body: first } = await order(mum, offer.id, kid.id);
    // her sheet is open, and he has seen nothing of it
    expect(await order(dad, offer.id, kid.id)).toMatchObject(conflict);
    await waits(mum, first.orderId);
    world.clock.advance(2 * DAY);
    await world.services.settlement.repair();
    expect(await order(dad, offer.id, kid.id)).toMatchObject(conflict);
    expect(await order(mum, offer.id, kid.id)).toMatchObject(conflict);
    // a no changes nothing: hers can still be paid, and is the only one
    expect(await dad.ok('GET /v1/shop/orders')).toMatchObject([{ id: first.orderId, waits: true }]);
    // another child and another thing are no second time
    const brother = await world.kid(mum);
    for (const [thing, child] of [
      [outfit(world), kid],
      [offer, brother],
    ] as const) {
      const { status, body } = await order(dad, thing.id, child.id);
      expect(status).toBe(200);
      await dad.ok('DELETE /v1/shop/orders/:id', { params: { id: body.orderId } });
    }
    expect((await orderAgain(dad, offer.id, kid.id)).status).toBe(200);
  });

  it('is sold without a question once the first one is over, or has arrived', async () => {
    const { mum, dad, kid } = await family();
    const offer = pass(world);
    const { body: first } = await order(mum, offer.id, kid.id);
    await mum.ok('DELETE /v1/shop/orders/:id', { params: { id: first.orderId } });
    const { body: second } = await order(dad, offer.id, kid.id);
    await waits(dad, second.orderId);
    world.clock.advance(3 * DAY + HOUR);
    // and then the cash arrives all the same
    const { body: third } = await order(mum, offer.id, kid.id);
    await mum.ok('DELETE /v1/shop/orders/:id', { params: { id: third.orderId } });
    expect((await confirm(dad, second.orderId, world.store.pay(second))).body.order.status).toBe('granted');
    // a second pass adds its days to the first: nobody has to be warned
    expect((await buy(world, mum, offer.id, kid.id)).answer.body.order.status).toBe('granted');
  });

  it('is sold to one of the two when both touch the price in the very same moment', async () => {
    for (let round = 0; round < 4; round++) {
      const { mum, dad, kid } = await family();
      const offer = pass(world);
      const answers = await atOnce(world, round, familyOf(mum), [
        () => order(mum, offer.id, kid.id),
        () => order(dad, offer.id, kid.id),
      ]);
      expect(answers.map((a) => a.error ?? 'sold').sort()).toEqual(['conflict', 'sold']);
    }
  });
});

it('ends when the bank has said no after hours, and not only after three days', async () => {
  const { mum, dad } = await family();
  const { body } = await order(mum, pass(world).id, mum.id);
  const cash = world.store.pay(body, { pending: true });
  await waits(mum, body.orderId);
  world.clock.advance(5 * HOUR);
  await world.services.settlement.repair();
  // still thinking: nothing has ended
  expect(await confirm(mum, body.orderId, cash)).toMatchObject({ error: 'receiptPending' });
  expect(await dad.ok('GET /v1/shop/orders')).toMatchObject([{ status: 'expired', waits: true }]);
  const unknown = { provider: 'google', productId: body.productId, purchaseToken: 'never-paid' } as const;
  expect(await confirm(mum, body.orderId, unknown)).toMatchObject({ error: 'receiptRefused' });
  const [seen] = await dad.ok('GET /v1/shop/orders');
  expect(seen).toMatchObject({ status: 'failed' });
  expect(seen).not.toHaveProperty('waits');
  expect((await order(dad, pass(world).id, mum.id)).status).toBe(200);
});

it('belongs to the month in which it was chosen, also when the money comes in the next one', async () => {
  const { mum, dad, kid } = await family();
  const offer = pass(world);
  await mum.ok('PUT /v1/family/players/:id/safety', {
    params: { id: mum.id },
    body: { monthlyCapCents: offer.cents },
  });
  // ten minutes before the first midnight of the next month, in UTC as on every phone
  const now = new Date(world.clock.now());
  const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1);
  world.clock.advance(midnight - 10 * MINUTE - world.clock.now());
  const { body } = await order(mum, offer.id, kid.id);
  const cash = world.store.pay(body, { pending: true });
  await waits(mum, body.orderId);
  expect(await order(dad, offer.id, dad.id)).toMatchObject({ error: 'monthlyCap' });
  world.clock.advance(20 * MINUTE);
  expect((await buy(world, dad, offer.id, dad.id)).answer.body.order.status).toBe('granted');
  world.store.settle(cash);
  expect((await confirm(mum, body.orderId, cash)).body.order.status).toBe('granted');
  // the new month has room for one, and one was bought in it
  expect(await order(dad, offer.id, dad.id)).toMatchObject({ error: 'monthlyCap' });
  expect((await dad.ok('GET /v1/shop/orders')).map(({ createdAt }) => createdAt < midnight)).toEqual([false, true]);
});

it('is nothing that somebody else can say about the order of a family', async () => {
  const [parent, stranger] = [await buyer(world), await buyer(world)];
  const { body } = await order(parent, pass(world).id);
  expect(await waits(stranger, body.orderId)).toMatchObject({ status: 404, error: 'notFound' });
  const kid = await world.kid(parent);
  expect(await waits(kid, body.orderId)).toMatchObject({ status: 403, error: 'parentOnly' });
});
