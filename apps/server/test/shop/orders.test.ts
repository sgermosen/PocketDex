/** Who may buy what: always decided by the server, never by the phone. */
import { randomUUID } from 'node:crypto';
import type { OrderInfo } from '@game/core';
import { BALANCE, DAY, HOUR, storeProductId } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { duringChange } from '../support/during.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { atOnce, familyOf } from '../trades/at-once.ts';
import { buy, buyer, confirm, order, outfit, pack, pass, realOffer, sellShortcuts } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
});
afterAll(() => world?.close());

describe('an order', () => {
  it('names the product of the store and nothing else', async () => {
    const parent = await buyer(world);
    const offer = outfit(world);
    const { status, body } = await order(parent, offer.id);
    expect(status).toBe(200);
    expect(body).toEqual({ orderId: expect.any(String), productId: storeProductId(offer.id), provider: 'google' });
    expect(await parent.ok('GET /v1/shop/orders')).toEqual([
      {
        id: body.orderId,
        offerId: offer.id,
        forPlayerId: parent.id,
        price: { currency: 'real', cents: offer.cents },
        status: 'created',
        createdAt: world.clock.now(),
        provider: 'google',
      },
    ]);
    // a price from the phone is not even read
    expect(
      await parent.send(
        'POST',
        '/v1/shop/orders',
        { offerId: offer.id, forPlayerId: parent.id, provider: 'google', cents: 1 },
        { needsProof: true },
      ),
    ).toMatchObject({ status: 400, error: 'invalid' });
  });

  it('needs a verified grown-up who has switched purchases on', async () => {
    const parent = await world.parent();
    const offer = outfit(world);
    expect(await order(parent, offer.id)).toMatchObject({ status: 403, error: 'emailUnverified' });
    await world.settled();
    await world.phone().ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', parent.email) } });
    expect(await order(parent, offer.id)).toMatchObject({ status: 403, error: 'purchasesOff' });
    await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: parent.id }, body: { purchases: 'on' } });
    expect((await order(parent, offer.id)).status).toBe(200);
  });

  it('is never made by a child, nor for a child of somebody else', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const offer = outfit(world);
    expect(await order(kid, offer.id)).toMatchObject({ status: 403, error: 'parentOnly' });
    expect(await kid.call('GET /v1/shop/orders')).toMatchObject({ status: 403, error: 'parentOnly' });
    expect((await order(parent, offer.id, kid.id)).status).toBe(200);
    const stranger = await buyer(world);
    expect(await order(stranger, offer.id, kid.id)).toMatchObject({ status: 404, error: 'notFound' });
    expect(await stranger.ok('GET /v1/shop/orders')).toEqual([]);
  });

  it('is not made any more by somebody who is paused in this very moment', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    let answer!: Awaited<ReturnType<typeof order>>;
    await duringChange(
      world.db,
      [
        `WITH held AS (SELECT p.id FROM families f JOIN players p ON p.family_id = f.id WHERE p.id = $1 FOR NO KEY UPDATE OF f)
         UPDATE players SET suspended = TRUE, paused_at = 1, paused_why = 'contact' WHERE id IN (SELECT id FROM held)`,
        [parent.id],
      ],
      async () => {
        // for the child, who is not paused: nothing else would stop it
        answer = await order(parent, outfit(world).id, kid.id);
      },
    );
    expect(answer).toMatchObject({ status: 403, error: 'suspended' });
    expect(await world.db.query('SELECT id FROM orders WHERE player_id = $1', [kid.id])).toEqual([]);
  });

  it('is only possible for things that are on sale for money right now', async () => {
    const parent = await buyer(world);
    const { live } = world.services;
    const unavailable = { status: 409, error: 'offerUnavailable' };
    const buttons = live.content.offers.find((o) => o.price.currency === 'buttons')!;
    for (const id of ['nothing', buttons.id, '__proto__']) expect(await order(parent, id)).toMatchObject(unavailable);
    // this server does not sell through this store
    expect(await order(parent, outfit(world).id, parent.id, 'apple')).toMatchObject(unavailable);

    const expert = { ...pass(world), id: 'expert-pass', minLevel: 20 };
    await live.save({ ...live.config, offers: [expert] }, 'editor@example.com');
    expect(await order(parent, expert.id)).toMatchObject(unavailable);
    await live.save({ ...live.config, offers: [] }, 'editor@example.com');
    expect(await order(parent, expert.id)).toMatchObject(unavailable);
  });

  it('for something that replaces walking is only possible when the operators sell such things', async () => {
    const parent = await buyer(world);
    const shortcut = realOffer(world, (o) => !!o.shortcut);
    await sellShortcuts(world, false);
    expect(await order(parent, shortcut.id)).toMatchObject({ status: 409, error: 'offerUnavailable' });
    await sellShortcuts(world, true);
    expect((await order(parent, shortcut.id)).status).toBe(200);
  });

  it('never has to hurry: nobody can publish an offer for money that ends with a festival', async () => {
    const { live } = world.services;
    const hurry = { ...pass(world), id: 'festival-pass', eventId: live.content.events[0]!.id };
    await expect(live.save({ ...live.config, offers: [hurry] }, 'editor@example.com')).rejects.toMatchObject({
      status: 400,
      code: 'invalid',
    });
    expect(live.content.offerById.has(hurry.id)).toBe(false);
  });

  it('respects the limits per day and for ever, also of orders that are still open', async () => {
    await sellShortcuts(world, true);
    const parent = await buyer(world);
    const daily = pack(world);
    expect((await buy(world, parent, daily.id)).answer.status).toBe(200);
    expect(await order(parent, daily.id)).toMatchObject({ status: 409, error: 'offerUnavailable' });
    world.clock.advance(DAY);
    expect((await order(parent, daily.id)).status).toBe(200);

    const once = outfit(world);
    expect((await buy(world, parent, once.id)).answer.status).toBe(200);
    world.clock.advance(3 * DAY);
    expect(await order(parent, once.id)).toMatchObject({ status: 409, error: 'offerUnavailable' });
    // another member of the family has an own wardrobe
    const kid = await world.kid(parent);
    expect((await order(parent, once.id, kid.id)).status).toBe(200);
  });

  it('asked for again replaces the one that nobody paid', async () => {
    const parent = await buyer(world);
    const offer = outfit(world);
    const first = await order(parent, offer.id);
    const second = await order(parent, offer.id);
    expect(second.status).toBe(200);
    const list = await parent.ok('GET /v1/shop/orders');
    expect(Object.fromEntries(list.map((o) => [o.id, o.status]))).toEqual({
      [first.body.orderId]: 'expired',
      [second.body.orderId]: 'created',
    });
  });
});

describe('the monthly limit', () => {
  it('counts what was paid and what is about to be paid in this month', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const offer = pass(world);
    const limit = offer.cents * 2 + 1;
    await parent.ok('PUT /v1/family/players/:id/safety', {
      params: { id: parent.id },
      body: { monthlyCapCents: limit },
    });
    // the first of a month, so that nothing in this test crosses its end
    world.clock.set(Date.UTC(2027, 5, 1, 9));
    expect((await buy(world, parent, offer.id)).answer.status).toBe(200);
    expect((await order(parent, offer.id, kid.id)).status).toBe(200);
    expect(await order(parent, offer.id)).toMatchObject({ status: 403, error: 'monthlyCap' });
    // the open order is forgotten after an hour
    world.clock.advance(HOUR);
    expect((await buy(world, parent, offer.id)).answer.status).toBe(200);
    expect(await order(parent, offer.id)).toMatchObject({ status: 403, error: 'monthlyCap' });
    world.clock.set(Date.UTC(2027, 6, 1));
    expect((await order(parent, offer.id)).status).toBe(200);
  });

  it('holds when many orders arrive at once', async () => {
    const parent = await buyer(world);
    const offers = world.services.live.content.offers.filter(
      (o) => o.price.currency === 'real' && !o.minLevel && !o.eventId,
    );
    const cap = 1000;
    const answers = await Promise.all([...offers, ...offers].map((o) => order(parent, o.id)));
    const [row] = await world.db.query<{ cents: number }>(
      "SELECT sum(price_cents) AS cents FROM orders WHERE ordered_by = $1 AND status = 'created'",
      [parent.id],
    );
    expect(answers.some((a) => a.error === 'monthlyCap')).toBe(true);
    expect(row!.cents).toBeLessThanOrEqual(cap);
  });

  it('belongs to the whole family, also when an order for each of them arrives at once', async () => {
    const parent = await buyer(world);
    const family = [parent, await world.kid(parent), await world.kid(parent), await world.kid(parent)];
    const offer = pass(world);
    const possible = Math.floor(BALANCE.limits.monthlyCapCents / offer.cents);
    expect(possible).toBeLessThan(family.length);
    // an order that forgot to lock the family would wait at this door as well, but only after it has counted the others
    const answers = await atOnce(
      world,
      0,
      familyOf(parent),
      family.map((member) => () => order(parent, offer.id, member.id)),
    );
    expect(answers.filter((a) => a.status === 200)).toHaveLength(possible);
    expect(answers.flatMap((a) => a.error ?? [])).toEqual(Array(family.length - possible).fill('monthlyCap'));
  });

  it('gives money back to the month after a refund', async () => {
    const parent = await buyer(world);
    const offer = pass(world);
    await parent.ok('PUT /v1/family/players/:id/safety', {
      params: { id: parent.id },
      body: { monthlyCapCents: offer.cents },
    });
    const { id } = await buy(world, parent, offer.id);
    expect(await order(parent, offer.id)).toMatchObject({ error: 'monthlyCap' });
    await world.services.settlement.refund(id, 'asked by the family');
    expect((await order(parent, offer.id)).status).toBe(200);
  });
});

describe('an order whose payment sheet was closed', () => {
  const cancel = (phone: Phone, id: string) => phone.call('DELETE /v1/shop/orders/:id', { params: { id } });
  const statusOf = async (phone: Phone, id: string): Promise<OrderInfo['status'] | undefined> =>
    (await phone.ok('GET /v1/shop/orders')).find((o) => o.id === id)?.status;
  const done = { status: 200, body: { ok: true } };

  it('gives its money back to the month at once', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const offer = pass(world);
    await parent.ok('PUT /v1/family/players/:id/safety', {
      params: { id: parent.id },
      body: { monthlyCapCents: offer.cents },
    });
    const { body } = await order(parent, offer.id);
    expect(await order(parent, offer.id, kid.id)).toMatchObject({ error: 'monthlyCap' });
    expect(await cancel(parent, body.orderId)).toMatchObject(done);
    expect(await statusOf(parent, body.orderId)).toBe('expired');
    expect((await order(parent, offer.id, kid.id)).status).toBe(200);
    // twice is not worse than once
    expect(await cancel(parent, body.orderId)).toMatchObject(done);
  });

  it('is delivered all the same when the store sends a receipt later', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, outfit(world).id);
    const receipt = world.store.pay(body);
    expect(await cancel(parent, body.orderId)).toMatchObject(done);
    expect(await confirm(parent, body.orderId, receipt)).toMatchObject({
      status: 200,
      body: { order: { status: 'granted' }, player: {} },
    });
    expect(await order(parent, outfit(world).id)).toMatchObject({ error: 'offerUnavailable' });
  });

  it('stays what it is once the store has decided', async () => {
    const parent = await buyer(world);
    const { id } = await buy(world, parent, outfit(world).id);
    expect(await statusOf(parent, id)).toBe('granted');
    expect(await cancel(parent, id)).toMatchObject(done);
    expect(await statusOf(parent, id)).toBe('granted');
    for (const status of ['paid', 'failed', 'refunded'] as const) {
      await world.db.query('UPDATE orders SET status = $2 WHERE id = $1', [id, status]);
      expect(await cancel(parent, id)).toMatchObject(done);
      expect(await statusOf(parent, id)).toBe(status);
    }
  });

  it('loses against a payment that arrives in the same moment', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, outfit(world).id);
    const payment = "UPDATE orders SET status = 'paid', transaction_id = 'same-moment' WHERE id = $1";
    await duringChange(world.db, [payment, [body.orderId]], async () =>
      expect(await cancel(parent, body.orderId)).toMatchObject(done),
    );
    expect(await statusOf(parent, body.orderId)).toBe('paid');
  });

  it('is an affair of the grown-ups in this family', async () => {
    const parent = await buyer(world);
    const kid = await world.kid(parent);
    const { body } = await order(parent, outfit(world).id, kid.id);
    const unknown = { status: 404, error: 'notFound' };
    expect(await cancel(kid, body.orderId)).toMatchObject({ status: 403, error: 'parentOnly' });
    expect(await cancel(await buyer(world), body.orderId)).toMatchObject(unknown);
    expect(await cancel(parent, randomUUID())).toMatchObject(unknown);
    expect(await statusOf(parent, body.orderId)).toBe('created');
    const code = await parent.invite();
    expect(await cancel(await world.parent({ familyCode: code }), body.orderId)).toMatchObject(done);
    expect(await statusOf(parent, body.orderId)).toBe('expired');
  });
});

describe('the sandbox store of developers', () => {
  it('approves and declines', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, outfit(world).id, parent.id, 'sandbox');
    expect(await confirm(parent, body.orderId, { provider: 'sandbox', decision: 'decline' })).toMatchObject({
      status: 422,
      error: 'receiptRefused',
    });
    const again = await order(parent, outfit(world).id, parent.id, 'sandbox');
    expect(await confirm(parent, again.body.orderId, { provider: 'sandbox', decision: 'approve' })).toMatchObject({
      status: 200,
      body: { order: { status: 'granted' } },
    });
  });
});
