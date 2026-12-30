/** After the payment: everything is delivered exactly once, whatever goes wrong on the way. */
import type { OfferDef } from '@game/core';
import { DAY, HOUR, MINUTE, storeProductId } from '@game/core';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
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

/** Somebody takes Google Play out of STORE_PROVIDERS for as long as this lasts. */
function withoutGoogle<T>(where: World, work: () => Promise<T>): Promise<T> {
  const stores = where.services.stores as Map<string, StoreVerifier>;
  const play = stores.get('google')!;
  stores.delete('google');
  return work().finally(() => stores.set('google', play));
}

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
    const grants = offer.grants.map((g) => (g === item ? { ...item, qty: item.qty + 1 } : g));
    await live.save({ ...live.config, offers: [{ ...offer, grants }] }, 'editor@example.com');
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
    // the only place that tells an operator why a family has paid and waits
    const [line] = world.log.filter((l) => l.includes('a receipt has to wait') && l.includes(body.orderId));
    expect(line).toContain('payment is pending');
    expect(line).not.toContain(receipt.purchaseToken);
    world.store.settle(receipt);
    world.store.broken = true;
    expect(await confirm(parent, body.orderId, receipt)).toMatchObject({ status: 503, error: 'receiptPending' });
    world.store.broken = false;
    expect((await confirm(parent, body.orderId, receipt)).status).toBe(200);
  });
});

describe('a receipt from a store that this server has switched off', () => {
  it('has to wait, and counts when the store is back', async () => {
    const parent = await buyer(world);
    const { body } = await order(parent, pack(world).id);
    const receipt = world.store.pay(body);
    // "refused" would tell a family that has just paid to write to us
    expect(await withoutGoogle(world, () => confirm(parent, body.orderId, receipt))).toMatchObject({
      status: 503,
      error: 'receiptPending',
      body: { retryAfter: 60 },
    });
    expect(await confirm(parent, body.orderId, receipt)).toMatchObject({
      status: 200,
      body: { order: { status: 'granted' } },
    });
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
    // the old receipt does not bring it back, and the support team still sees who gave the money back
    expect(await confirm(parent, id, receipt)).toMatchObject({ status: 200, body: { order: { status: 'refunded' } } });
    await confirm(parent, id, { ...receipt, purchaseToken: 'nobody knows it' });
    expect((await stateOf(parent)).bag[item.id] ?? 0).toBe(0);
    expect(await world.db.query('SELECT note FROM orders WHERE id = $1', [id])).toEqual([
      { note: 'refunded by the store' },
    ]);
  });

  it('about one of two payments leave what the other one has brought as well', async () => {
    const parent = await buyer(world);
    const offer = pass(world);
    const [look] = offer.grants.flatMap((g) => (g.type === 'cosmetic' ? [g.id] : []));
    const has = async () => {
      const { passDays, wardrobe } = await stateOf(parent);
      return [passDays, wardrobe.owned.includes(look!)];
    };
    const bills = [await buy(world, parent, offer.id), await buy(world, parent, offer.id)];
    expect(await has()).toEqual([60, true]);
    // whichever of the two it is, and it does not matter which one had brought the look
    const [first, second] = bills.map(({ receipt }) => world.store.transactionOf(receipt));
    await fromTheStore([{ kind: 'refund', transactionId: first! }]);
    expect(await has()).toEqual([30, true]);
    await fromTheStore([{ kind: 'refund', transactionId: second! }]);
    expect(await has()).toEqual([0, false]);
    expect(await compareLedger(world.db, parent.id, await stateOf(parent))).toEqual([]);
  });

  it('about the refund of a second payment leave what the first one has brought', async () => {
    const parent = await buyer(world);
    const offer = outfit(world);
    const { id } = await buy(world, parent, offer.id);
    await fromTheStore([{ kind: 'refund', transactionId: 'second-payment', orderId: id }]);
    expect(await statusOf(id)).toBe('granted');
    expect((await stateOf(parent)).wardrobe.owned).toContain((offer.grants[0] as { id: string }).id);
  });

  it('about a refund that the store has taken back deliver once more', async () => {
    const parent = await buyer(world);
    const offer = outfit(world);
    const { id, receipt } = await buy(world, parent, offer.id);
    const transactionId = world.store.transactionOf(receipt);
    const owns = async () => (await stateOf(parent)).wardrobe.owned.includes((offer.grants[0] as { id: string }).id);
    const bought: StoreNotice = { kind: 'purchase', transactionId, orderId: id, productId: storeProductId(offer.id) };
    await fromTheStore([{ kind: 'refund', transactionId }]);
    expect(await owns()).toBe(false);
    // stores repeat and mix up their messages: the one about the payment may come after the one about the refund
    await fromTheStore([bought, bought]);
    expect([await statusOf(id), await owns()]).toEqual(['refunded', false]);
    await fromTheStore([{ ...bought, again: true }]);
    expect([await statusOf(id), await owns()]).toEqual(['granted', true]);
    expect(await compareLedger(world.db, parent.id, await stateOf(parent))).toEqual([]);
  });
});

describe('the repair job', () => {
  /** A broken offer in the order stands for any mistake of ours: it is paid, and nothing arrives until it is mended. */
  async function undelivered(parent: Phone, offer: OfferDef) {
    const { body } = await order(parent, offer.id);
    const [row] = await world.db.query<{ offer: object }>('SELECT offer FROM orders WHERE id = $1', [body.orderId]);
    const write = (sold: object) =>
      world.db.query('UPDATE orders SET offer = $2 WHERE id = $1', [body.orderId, JSON.stringify(sold)]);
    await write({ ...row!.offer, grants: [{ type: 'item', id: 'no-such-thing', qty: 1 }] });
    const receipt = world.store.pay(body);
    expect(await confirm(parent, body.orderId, receipt)).toMatchObject({
      status: 200,
      body: { order: { status: 'paid' } },
    });
    return { id: body.orderId, receipt, mend: () => write(row!.offer) };
  }
  const notReported = () => Promise.reject(new Error('timeout'));

  it('tells the store about a delivery when it could not be reached before', async () => {
    const parent = await buyer(world);
    world.store.broken = false;
    const { body } = await order(parent, outfit(world).id);
    const receipt = world.store.pay(body);
    const { finish } = world.store;
    world.store.finish = notReported;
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
    const { id, mend } = await undelivered(parent, offer);
    expect(world.log.some((l) => l.includes('could not be delivered') && l.includes(id))).toBe(true);
    expect(await world.services.settlement.repair()).toContain(' 0 of 1 delivered later');
    await mend();
    expect(await world.services.settlement.repair()).toContain(' 1 of 1 delivered later');
    expect(await statusOf(id)).toBe('granted');
    expect((await stateOf(parent)).wardrobe.owned).toContain((offer.grants[0] as { id: string }).id);
  });

  it('says once and not every five minutes that an order cannot be delivered', async () => {
    const { id, mend } = await undelivered(await buyer(world), pack(world));
    for (let i = 0; i < 3; i++) await world.services.settlement.repair();
    const said = world.log.filter((line) => line.includes(id) && line.includes('could not be delivered'));
    expect(said).toHaveLength(1);
    await mend();
    expect(await world.services.settlement.repair()).toContain(' 1 of 1 delivered later');
  });

  it('delivers nothing whose money went back while it was at work', async () => {
    const parent = await buyer(world);
    const { id, receipt, mend } = await undelivered(parent, pack(world));
    await mend();
    const { settlement } = world.services;
    const paid = vi.spyOn(settlement, 'paid').mockImplementationOnce(async (...order) => {
      // the order stands on the list of the job already, and now the message of the store is quicker
      await fromTheStore([{ kind: 'refund', transactionId: world.store.transactionOf(receipt) }]);
      return settlement.paid(...order);
    });
    expect(await settlement.repair()).toContain(' 0 of 1 delivered later');
    paid.mockRestore();
    expect(await statusOf(id)).toBe('refunded');
    expect(await booked(parent, id)).toEqual([]);
  });

  it('goes on with the others when one order is broken, and is red', async () => {
    const [damaged, locked, lucky, happy] = [
      await buyer(world),
      await buyer(world),
      await buyer(world),
      await buyer(world),
    ];
    const { finish } = world.store;
    world.store.finish = notReported;
    // paid, but the row of the player cannot be read. Delivered, but no key opens the receipt any more
    const unreadable = await undelivered(damaged, outfit(world));
    await unreadable.mend();
    await world.db.query("UPDATE players SET guard = 'null' WHERE id = $1", [damaged.id]);
    const sealed = await buy(world, locked, outfit(world).id);
    await world.db.query("UPDATE orders SET receipt_enc = 'gone.a.b.c' WHERE id = $1", [sealed.id]);
    // and one of each with which nothing is wrong
    const paid = await undelivered(lucky, outfit(world));
    await paid.mend();
    const granted = await buy(world, happy, outfit(world).id);
    await world.settled();
    world.store.finish = finish;

    world.clock.advance(3 * MINUTE);
    const lines = world.log.length;
    await expect(world.services.settlement.repair()).rejects.toThrow('Paid but not delivered: 1, the log names them.');
    expect(await statusOf(paid.id)).toBe('granted');
    expect(world.store.finished).toContain(granted.receipt.purchaseToken);
    for (const { id } of [unreadable, sealed]) expect(world.log.slice(lines).join('')).toContain(id);
    await world.db.query('DELETE FROM orders WHERE id = ANY($1::UUID[])', [[unreadable.id, sealed.id]]);
  });

  it('finds the order that it can deliver among many that it never can', async () => {
    const damaged = await buyer(world);
    const lost = await undelivered(damaged, outfit(world));
    // nobody can read this player any more, and 150 others wait for the same player
    await world.db.query("UPDATE players SET guard = 'null' WHERE id = $1", [damaged.id]);
    await world.db.query(
      `INSERT INTO orders (id, player_id, offer_id, offer, price_cents, provider, status, transaction_id, created_at, paid_at)
       SELECT gen_random_uuid(), player_id, offer_id, offer, price_cents, provider, status, 'broken-' || n, created_at, paid_at
       FROM orders, generate_series(1, 150) AS n WHERE id = $1`,
      [lost.id],
    );
    const good = await undelivered(await buyer(world), outfit(world));
    await good.mend();
    // every run takes a hundred by chance. Thirty that all miss this one are rarer than a broken computer
    for (let run = 0; run < 30 && (await statusOf(good.id)) !== 'granted'; run++)
      await expect(world.services.settlement.repair()).rejects.toThrow('Paid but not delivered: ');
    expect(await statusOf(good.id)).toBe('granted');
    await world.db.query('DELETE FROM orders WHERE player_id = $1', [damaged.id]);
  });

  it('finds the delivery that it can report among many that it never can', async () => {
    const { finish } = world.store;
    world.store.finish = notReported;
    const lost = await buy(world, await buyer(world), outfit(world).id);
    // no key opens its receipt any more, and neither those of 150 others
    await world.db.query("UPDATE orders SET receipt_enc = 'gone.a.b.c' WHERE id = $1", [lost.id]);
    await world.db.query(
      `INSERT INTO orders (id, offer_id, offer, price_cents, provider, status, transaction_id, receipt_enc, created_at, granted_at)
       SELECT gen_random_uuid(), offer_id, offer, price_cents, provider, status, 'lost-' || n, receipt_enc, created_at, granted_at
       FROM orders, generate_series(1, 150) AS n WHERE id = $1`,
      [lost.id],
    );
    const { receipt } = await buy(world, await buyer(world), outfit(world).id);
    await world.settled();
    world.store.finish = finish;
    world.clock.advance(3 * MINUTE);
    for (let run = 0; run < 30 && !world.store.finished.includes(receipt.purchaseToken); run++)
      await world.services.settlement.repair();
    expect(world.store.finished).toContain(receipt.purchaseToken);
    await world.db.query("DELETE FROM orders WHERE receipt_enc = 'gone.a.b.c'");
  });

  it('gives a silent store a minute, because the other jobs wait behind this one', async () => {
    // the tests before have left deliveries open, and only chance knows how many
    world.clock.advance(3 * MINUTE);
    await world.services.settlement.repair();
    const { finish } = world.store;
    world.store.finish = notReported;
    for (let i = 0; i < 9; i++) await buy(world, await buyer(world), outfit(world).id);
    await world.settled();
    world.clock.advance(3 * MINUTE);
    world.store.finish = async () => {
      world.clock.advance(10_000);
      return notReported();
    };
    const began = world.clock.now();
    expect(await world.services.settlement.repair()).toContain(' 0 of 9 reported to the store');
    expect(world.clock.now() - began).toBe(MINUTE);
    world.store.finish = finish;
    expect(await world.services.settlement.repair()).toContain(' 9 of 9 reported to the store');
  });

  it('finds refunds whose message was lost', async () => {
    const parent = await buyer(world);
    const { id, receipt } = await buy(world, parent, outfit(world).id);
    world.store.refunds = [{ kind: 'refund', transactionId: world.store.transactionOf(receipt) }];
    await world.services.settlement.findRefunds();
    expect(await statusOf(id)).toBe('refunded');
    world.store.refunds = [];
  });

  it('books the other refunds when one of them breaks, and is red', async () => {
    const damaged = await buyer(world);
    const broken = await buy(world, damaged, outfit(world).id);
    const fine = await buy(world, await buyer(world), outfit(world).id);
    await world.settled();
    await world.db.query("UPDATE players SET guard = 'null' WHERE id = $1", [damaged.id]);
    world.store.refunds = [broken, fine].map(({ receipt }) => ({
      kind: 'refund',
      transactionId: world.store.transactionOf(receipt),
    }));
    const lines = world.log.length;
    await expect(world.services.settlement.findRefunds()).rejects.toThrow('Refunds not booked: 1, the log names them.');
    world.store.refunds = [];
    expect(await statusOf(fine.id)).toBe('refunded');
    expect(world.log.slice(lines).some((l) => l.includes('could not be booked') && l.includes(broken.id))).toBe(true);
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

describe('the bill of a purchase', () => {
  const bills = async (where: World) =>
    (await where.db.query<{ id: string }>('SELECT id FROM orders')).map(({ id }) => id);

  it.each([1, 30])('stays for as many years as the setting says, here %i', async (years) => {
    const shop = await startWorld({ env: { RECEIPT_YEARS: `${years}` } });
    try {
      const { id } = await buy(shop, await buyer(shop), pass(shop).id);
      shop.clock.advance(years * 365 * DAY);
      expect(await shop.services.settlement.forgetOld()).toBe('0 orders removed');
      expect(await bills(shop)).toEqual([id]);
      shop.clock.advance(years * DAY);
      expect(await shop.services.settlement.forgetOld()).toBe('1 orders removed');
      expect(await bills(shop)).toEqual([]);
    } finally {
      await shop.close();
    }
  });

  it('stays without the family that has left, and what nobody has paid goes with it', async () => {
    const parent = await buyer(world);
    const { id } = await buy(world, parent, pass(world).id);
    const unpaid = (await order(parent, outfit(world).id)).body.orderId;
    await world.services.settlement.forgetOld();
    expect(await bills(world)).toEqual(expect.arrayContaining([id, unpaid]));
    const familyId = (await parent.ok('GET /v1/me')).family.id;
    await world.db.tx((t) => world.services.farewell.eraseFamily(t, familyId));
    await world.services.settlement.forgetOld();
    const left = await bills(world);
    expect(left).toContain(id);
    expect(left).not.toContain(unpaid);
    const [bill] = await world.db.query('SELECT * FROM orders WHERE id = $1', [id]);
    // nothing leads from here to anybody
    expect(bill).toMatchObject({ family_id: null, player_id: null, ordered_by: null, receipt_enc: null, note: null });
  });
});

describe('a purchase in Google Play whose phone never comes back', () => {
  // everything is real except for Google: from its message to our word that the purchase was delivered
  const PACKAGE = 'org.example.walk';
  let google: FakeGoogle;
  let sea: World;
  beforeAll(async () => {
    google = new FakeGoogle();
    const play = createGoogleStore(
      { packageName: PACKAGE, serviceAccount, pubsub: PUSH },
      { fetch: google.fetch, now: () => google.now },
    );
    const silent = () => Promise.reject(new Error('connect ECONNREFUSED'));
    const apple: StoreVerifier = { provider: 'apple', verify: silent, refundsSince: silent };
    sea = await startWorld({ adapters: { stores: [apple, play] } });
    await sellShortcuts(sea, true);
  });
  afterAll(() => sea?.close());
  afterEach(() => {
    google.answer = (call) => google.play(call);
    const log = sea.log.join('');
    for (const purchaseToken of google.purchases.keys()) expect(log).not.toContain(purchaseToken);
  });

  const tell = (news: object) =>
    sea.phone().send('POST', '/v1/store/google/notifications', pushMessage(PACKAGE, news), {
      headers: { authorization: google.pushToken() },
    });
  const bought = (purchaseToken: string) =>
    tell({ oneTimeProductNotification: { version: '1.0', notificationType: 1, purchaseToken } });
  const refunded = (purchaseToken: string) => {
    const { orderId } = google.purchases.get(purchaseToken)!;
    return tell({ voidedPurchaseNotification: { purchaseToken, orderId, productType: 2, refundType: 1 } });
  };
  /** Google shows every purchase, but does not take our word. */
  const deaf: FakeGoogle['answer'] = (call) =>
    call.method === 'GET' ? google.play(call) : new Response('', { status: 503 });
  /** Somebody orders and pays, and we hear nothing of it. */
  async function paidInTheStore(offer: OfferDef) {
    const parent = await buyer(sea);
    const { body } = await order(parent, offer.id);
    return { parent, body, id: body.orderId, purchaseToken: google.pay(body) };
  }
  const billOf = async (orderId: string) =>
    (
      await sea.db.query<{ status: string; environment: string; finished_at: number | null; receipt_enc: string }>(
        'SELECT status, environment, refunded_at, finished_at, receipt_enc FROM orders WHERE id = $1',
        [orderId],
      )
    )[0]!;

  it("is delivered by Google's message alone, and Google hears about it", async () => {
    const offer = pack(sea);
    const item = offer.grants.find((g) => g.type === 'item')!;
    const { parent, id, purchaseToken } = await paidInTheStore(offer);
    const { bag } = await stateOf(parent);
    expect((await bought(purchaseToken)).status).toBe(200);
    expect((await stateOf(parent)).bag[item.id]).toBe((bag[item.id] ?? 0) + item.qty);
    await sea.settled();
    expect(google.isConsumed(purchaseToken)).toBe(true);
    const bill = await billOf(id);
    expect(bill).toMatchObject({ status: 'granted', environment: 'production', finished_at: sea.clock.now() });
    expect(bill.receipt_enc).not.toContain(purchaseToken);
  });

  it('is finished by the job when Google does not take our word at once', async () => {
    const { id, purchaseToken } = await paidInTheStore(outfit(sea));
    google.answer = deaf;
    expect((await bought(purchaseToken)).status).toBe(200);
    await sea.settled();
    expect(await billOf(id)).toMatchObject({ status: 'granted', finished_at: null });
    expect(google.isConsumed(purchaseToken)).toBe(false);

    google.answer = (call) => google.play(call);
    sea.clock.advance(3 * MINUTE);
    expect(await sea.services.settlement.repair()).toContain(' 1 of 1 reported to the store');
    expect(google.isConsumed(purchaseToken)).toBe(true);
    sea.clock.advance(3 * MINUTE);
    expect(await sea.services.settlement.repair()).toContain(' 0 of 0 reported to the store');
  });

  it('is not taken for finished while Google Play is switched off', async () => {
    const { parent, body, id, purchaseToken } = await paidInTheStore(outfit(sea));
    google.answer = deaf;
    await bought(purchaseToken);
    await sea.settled();

    google.answer = (call) => google.play(call);
    sea.clock.advance(3 * MINUTE);
    await withoutGoogle(sea, async () => {
      expect(await sea.services.settlement.repair()).toContain(' 0 of 1 reported to the store');
      // the phone is told that everything has arrived: it can finish the purchase itself
      const receipt = { provider: 'google', productId: body.productId, purchaseToken } as const;
      expect(await confirm(parent, id, receipt)).toMatchObject({ body: { order: { status: 'granted' } } });
    });
    expect((await billOf(id)).finished_at).toBeNull();
    expect(await sea.services.settlement.repair()).toContain(' 1 of 1 reported to the store');
    expect(google.isConsumed(purchaseToken)).toBe(true);
  });

  it('is delivered and finished once when the phone comes back in the same moment', async () => {
    const offer = pack(sea);
    const { parent, body, id, purchaseToken } = await paidInTheStore(offer);
    const receipt = { provider: 'google', productId: body.productId, purchaseToken } as const;
    const lines = sea.log.length;
    const answers = await Promise.all([bought(purchaseToken), confirm(parent, id, receipt), bought(purchaseToken)]);
    expect(answers.map((a) => a.status)).toEqual([200, 200, 200]);
    await sea.settled();
    expect(await booked(parent, id, sea)).toHaveLength(offer.grants.length);
    expect(google.isConsumed(purchaseToken)).toBe(true);
    // whoever was second at Google heard a no there, and that is no failure
    expect(sea.log.slice(lines).join('')).not.toContain('background work failed');
    expect(await confirm(parent, id, receipt)).toMatchObject({ status: 200, body: { order: { status: 'granted' } } });
  });

  it.each([
    ['was finished', (call) => google.play(call)],
    ['was never finished', deaf],
  ] satisfies Array<[string, FakeGoogle['answer']]>)(
    'stays refunded when a late message says again that it was bought: it %s',
    async (_, answer) => {
      const offer = pack(sea);
      const item = offer.grants.find((g) => g.type === 'item')!;
      const { parent, id, purchaseToken } = await paidInTheStore(offer);
      const had = async () => (await stateOf(parent)).bag[item.id] ?? 0;
      const before = await had();
      google.answer = answer;
      await bought(purchaseToken);
      await sea.settled();
      expect(await had()).toBe(before + item.qty);
      await refunded(purchaseToken);
      const { receipt_enc: _receipt, ...bill } = await billOf(id);
      expect(bill.status).toBe('refunded');
      const consumed = google.isConsumed(purchaseToken);

      // the worst case: Google repeats itself and does not know of its own refund yet
      google.answer = (call) => google.play(call);
      const answers = await Promise.all([bought(purchaseToken), bought(purchaseToken)]);
      expect(answers.map((a) => a.status)).toEqual([200, 200]);
      await sea.settled();
      expect(await billOf(id)).toMatchObject(bill);
      expect(await had()).toBe(before);
      expect(google.isConsumed(purchaseToken)).toBe(consumed);
    },
  );

  it('is not delivered when the money went back before we heard of it', async () => {
    const { id, purchaseToken } = await paidInTheStore(outfit(sea));
    google.purchases.get(purchaseToken)!.productLineItem[0]!.productOfferDetails.refundableQuantity = 0;
    expect((await refunded(purchaseToken)).status).toBe(200);
    expect((await bought(purchaseToken)).status).toBe(200);
    expect(await statusOf(id, sea)).toBe('created');
  });

  it('is taken once: a second payment for the same order is left to Google, which gives that money back', async () => {
    const offer = pack(sea);
    const { parent, body, id, purchaseToken } = await paidInTheStore(offer);
    const second = google.pay(body);
    expect((await bought(purchaseToken)).status).toBe(200);
    // anything but 200 would make Google repeat it for days
    expect((await bought(second)).status).toBe(200);
    await sea.settled();
    expect(await booked(parent, id, sea)).toHaveLength(offer.grants.length);
    expect([purchaseToken, second].map((token) => google.isConsumed(token))).toEqual([true, false]);
    expect(sea.log.some((l) => l.includes('second payment') && l.includes(id))).toBe(true);
    // a phone that hears "delivered" finishes the purchase, and then Google keeps the money
    const receipt = { provider: 'google', productId: body.productId, purchaseToken } as const;
    const secondReceipt = { ...receipt, purchaseToken: second };
    google.answer = () => Promise.reject(new TypeError('fetch failed'));
    expect(await confirm(parent, id, secondReceipt)).toMatchObject({ status: 503, error: 'receiptPending' });
    google.answer = (call) => google.play(call);
    expect(await confirm(parent, id, secondReceipt)).toMatchObject({ status: 409, error: 'receiptUsed' });
    expect(await confirm(parent, id, receipt)).toMatchObject({ status: 200, body: { order: { status: 'granted' } } });
  });

  it('brings no receipt back for a family that has left in the meantime', async () => {
    const { parent, id, purchaseToken } = await paidInTheStore(outfit(sea));
    const late = (await order(parent, pack(sea).id)).body;
    const lateToken = google.pay(late);
    google.answer = deaf;
    await bought(purchaseToken);
    await sea.settled();
    expect(await billOf(id)).toMatchObject({ finished_at: null, receipt_enc: expect.any(String) });
    const familyId = (await parent.ok('GET /v1/me')).family.id;
    await sea.db.tx((t) => sea.services.farewell.eraseFamily(t, familyId));

    google.answer = (call) => google.play(call);
    for (const token of [purchaseToken, lateToken]) expect((await bought(token)).status).toBe(200);
    await sea.settled();
    expect(await billOf(id)).toMatchObject({ status: 'granted', receipt_enc: null });
    expect(await billOf(late.orderId)).toMatchObject({ status: 'paid', receipt_enc: null });
    // what the family had got is finished. What nobody can get any more is not, so that Google gives the money back
    expect([purchaseToken, lateToken].map((token) => google.isConsumed(token))).toEqual([true, false]);
  });

  it('is found by the job when the message about its refund was lost, even while the other store is silent', async () => {
    const { id, purchaseToken } = await paidInTheStore(outfit(sea));
    await bought(purchaseToken);
    await sea.settled();
    const { orderId } = google.purchases.get(purchaseToken)!;
    google.answer = () => Response.json({ voidedPurchases: [{ purchaseToken, orderId }] });
    await expect(sea.services.settlement.findRefunds()).rejects.toThrow('Refunds not looked through: apple, the log');
    expect(await statusOf(id, sea)).toBe('refunded');
  });
});
