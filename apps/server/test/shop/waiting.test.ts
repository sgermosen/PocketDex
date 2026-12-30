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

it('is nothing that somebody else can say about the order of a family', async () => {
  const [parent, stranger] = [await buyer(world), await buyer(world)];
  const { body } = await order(parent, pass(world).id);
  expect(await waits(stranger, body.orderId)).toMatchObject({ status: 404, error: 'notFound' });
  const kid = await world.kid(parent);
  expect(await waits(kid, body.orderId)).toMatchObject({ status: 403, error: 'parentOnly' });
});
