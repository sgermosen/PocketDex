import type { CreateOrderResponse, OrderInfo } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PaidReceipt, StoreService } from '../src/contracts/services.ts';
import { NetError } from '../src/contracts/services.ts';
import type { Payments } from '../src/state/payments.ts';
import { createPayments } from '../src/state/payments.ts';
import { Phone } from './support/phone.ts';

const ORDER: CreateOrderResponse = { orderId: 'order-1', productId: 'keeper_pass_30', provider: 'google' };
const confirm = 'POST /v1/shop/orders/:id/confirm';
const giveBack = 'DELETE /v1/shop/orders/:id';

/** A store of a phone: remembers what was paid until the app says that it was delivered. */
class PretendStore implements StoreService {
  readonly provider = 'google' as const;
  readonly paid = new Map<string, PaidReceipt>();
  outcome: 'paid' | 'cancelled' | 'pending' | 'failed' = 'paid';
  prices = async (): Promise<Record<string, string>> => ({ 'keeper-pass-30': '4,99 €' });
  pay(orderId: string): PaidReceipt {
    const receipt: PaidReceipt = {
      receipt: { provider: 'google', productId: ORDER.productId, purchaseToken: `token-${orderId}` },
      finish: async () => void this.paid.delete(orderId),
    };
    this.paid.set(orderId, receipt);
    return receipt;
  }
  buy: StoreService['buy'] = async (order) => {
    if (this.outcome === 'paid') return { status: 'paid', paid: this.pay(order.orderId) };
    if (this.outcome === 'failed') return { status: 'failed', message: 'The store is closed' };
    return { status: this.outcome };
  };
  unfinished = async () => [...this.paid].map(([orderId, receipt]) => ({ orderId, ...receipt }));
  onUnfinished = () => () => undefined;
}

describe('the family store', () => {
  let phone: Phone;
  let store: PretendStore;
  let payments: Payments;
  let grownUp: boolean;
  /** What the phone has asked the grown-up, and the answer. */
  let asked: string[];
  let sure: boolean;
  const granted = (status: OrderInfo['status'] = 'granted'): void => {
    phone.server.routes[confirm] = () => {
      if (status === 'granted')
        phone.server.change((s) => ({ ...s, wallet: { ...s.wallet, thread: s.wallet.thread + 100 } }));
      return { order: { id: ORDER.orderId, status }, player: phone.server.view() };
    };
  };

  beforeEach(async () => {
    phone = new Phone();
    await phone.signIn();
    store = new PretendStore();
    grownUp = true;
    asked = [];
    sure = true;
    phone.server.routes['POST /v1/shop/orders'] = () => ORDER;
    granted();
    payments = createPayments({
      net: () => phone.server.net,
      store: () => store,
      game: () => phone.store,
      mayBuy: () => grownUp,
      async confirm(reason) {
        asked.push(reason);
        return sure;
      },
      timers: phone.time,
    });
  });

  it('asks for the grown-up before every purchase, and orders nothing without a yes', async () => {
    sure = false;
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'cancelled' });
    expect(phone.server.count('POST /v1/shop/orders')).toBe(0);
    sure = true;
    await payments.buy('keeper-pass-30', 'player-1', 'Buying');
    await payments.buy('keeper-pass-30', 'player-1', 'Buying again');
    expect(asked).toEqual(['Buying', 'Buying', 'Buying again']);
  });

  it('orders, pays, delivers and only then closes the payment', async () => {
    const { thread } = phone.player.wallet;
    let openAtDelivery = false;
    phone.server.before = (route) => {
      if (route === confirm) openAtDelivery = store.paid.has(ORDER.orderId);
    };
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toMatchObject({ status: 'delivered' });
    expect(openAtDelivery).toBe(true);
    expect(store.paid.size).toBe(0);
    expect(phone.player.wallet.thread).toBe(thread + 100);
    expect(phone.server.requests.find((r) => r.route === 'POST /v1/shop/orders')!.body).toEqual({
      offerId: 'keeper-pass-30',
      forPlayerId: 'player-1',
      provider: 'google',
    });
  });

  it('says nothing when somebody changes their mind', async () => {
    store.outcome = 'cancelled';
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'cancelled' });
    expect(phone.server.count(confirm)).toBe(0);
  });

  it('gives the order back when somebody changes their mind', async () => {
    const back: unknown[] = [];
    phone.server.routes[giveBack] = ({ params }) => {
      back.push(params);
      return { ok: true };
    };
    store.outcome = 'cancelled';
    await payments.buy('keeper-pass-30', 'player-1', 'Buying');
    await phone.settled();
    expect(back).toEqual([{ id: ORDER.orderId }]);
    // the same tap without the yes of a grown-up: there is no order yet
    sure = false;
    await payments.buy('keeper-pass-30', 'player-1', 'Buying');
    await phone.settled();
    expect(back).toHaveLength(1);
  });

  it('lets nobody wait for that, only the next order: the limit of the month has to be free again', async () => {
    let open = 0;
    phone.server.routes['POST /v1/shop/orders'] = () => {
      if (open > 0) throw new NetError('monthlyCap', 'Enough for this month', 403);
      open++;
      return ORDER;
    };
    phone.server.routes[giveBack] = () => {
      open--;
      return { ok: true };
    };
    let arrive = (): void => undefined;
    const onItsWay = new Promise<void>((done) => (arrive = done));
    phone.server.before = (route) => (route === giveBack ? onItsWay : undefined);
    store.outcome = 'cancelled';
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'cancelled' });
    store.outcome = 'paid';
    const next = payments.buy('keeper-pass-30', 'player-1', 'Buying');
    await phone.settled();
    expect(phone.server.count('POST /v1/shop/orders')).toBe(1);
    arrive();
    expect(await next).toMatchObject({ status: 'delivered' });
  });

  it('does not mind when an order cannot be given back', async () => {
    phone.server.before = (route) => {
      if (route === giveBack) throw new NetError('offline', '');
    };
    store.outcome = 'cancelled';
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'cancelled' });
    store.outcome = 'paid';
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toMatchObject({ status: 'delivered' });
  });

  it.each(['pending', 'failed'] as const)(
    'never gives an order back that is %s: money may be on its way',
    async (outcome) => {
      store.outcome = outcome;
      expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toMatchObject({ status: outcome });
      await phone.settled();
      expect(phone.server.count(giveBack)).toBe(0);
    },
  );

  it('delivers later when the network breaks after paying', async () => {
    phone.server.before = (route) => {
      if (route === confirm) throw new NetError('offline', '');
    };
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'checking' });
    expect(store.paid.size).toBe(1);
    phone.server.before = () => undefined;
    await phone.time.pass(20_000);
    expect(store.paid.size).toBe(0);
    expect(phone.player.wallet.thread).toBe(140);
  });

  it('asks again while Apple or Google are still thinking', async () => {
    granted('pending' as OrderInfo['status']);
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'checking' });
    await phone.time.pass(5 * 60_000);
    expect(phone.server.count(confirm)).toBeGreaterThan(3);
    expect(phone.server.count(confirm)).toBeLessThan(10);
    granted();
    await phone.time.pass(70_000);
    expect(store.paid.size).toBe(0);
    const asked = phone.server.count(confirm);
    await phone.time.pass(10 * 60_000);
    expect(phone.server.count(confirm)).toBe(asked);
  });

  it('never closes a payment that the server refuses', async () => {
    phone.server.before = (route) => {
      if (route === confirm) throw new NetError('receiptRefused', 'This receipt is not valid', 422);
    };
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({
      status: 'failed',
      message: 'This receipt is not valid',
    });
    expect(store.paid.size).toBe(1);
  });

  it('does not open the payment sheet when the server says no', async () => {
    phone.server.routes['POST /v1/shop/orders'] = () => {
      throw new NetError('monthlyCap', 'Enough for this month', 409);
    };
    await expect(payments.buy('keeper-pass-30', 'player-1', 'Buying')).rejects.toMatchObject({ code: 'monthlyCap' });
    expect(store.paid.size).toBe(0);
  });

  it('finishes what an earlier start of the app has left open, but not on the phone of a child', async () => {
    store.pay('order-7');
    grownUp = false;
    await payments.settle();
    expect(phone.server.count(confirm)).toBe(0);
    grownUp = true;
    await Promise.all([payments.settle(), payments.settle()]);
    expect(phone.server.count(confirm)).toBe(1);
    expect(store.paid.size).toBe(0);
  });
});
