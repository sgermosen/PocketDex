/** Cash, or the yes of somebody else, takes days. The limit of the month knows about it all the time. */
import { DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { buyer, confirm, order, pass } from './support.ts';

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
  const { body: third } = await order(dad, offer.id, mum.id);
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

it('is nothing that somebody else can say about the order of a family', async () => {
  const [parent, stranger] = [await buyer(world), await buyer(world)];
  const { body } = await order(parent, pass(world).id);
  expect(await waits(stranger, body.orderId)).toMatchObject({ status: 404, error: 'notFound' });
  const kid = await world.kid(parent);
  expect(await waits(kid, body.orderId)).toMatchObject({ status: 403, error: 'parentOnly' });
});
