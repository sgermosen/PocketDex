import type { CreateOrderResponse, OrderInfo } from '@game/core';
import { createTranslator } from '@game/i18n';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PaidReceipt, StorePrice, StoreService } from '../src/contracts/services.ts';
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
  /** Orders that our server has closed at Google before the phone could. */
  readonly alreadyClosed = new Set<string>();
  outcome: 'paid' | 'cancelled' | 'pending' | 'failed' = 'paid';
  /** It fails before anybody has seen the sheet for paying. */
  before = false;
  /** How often the sheet for paying was open. */
  sheets = 0;
  /** What the store charges, by offer id. */
  charges: Record<string, StorePrice> = {};
  asked = 0;
  open = true;
  prices = async (offers: string[]): Promise<Record<string, StorePrice>> => {
    this.asked++;
    if (!this.open) throw new Error('The store of this phone is not available');
    return Object.fromEntries(Object.entries(this.charges).filter(([id]) => offers.includes(id)));
  };
  pay(orderId: string): PaidReceipt {
    const receipt: PaidReceipt = {
      receipt: { provider: 'google', productId: ORDER.productId, purchaseToken: `token-${orderId}` },
      finish: async () => {
        if (this.alreadyClosed.has(orderId)) throw new Error('item-not-owned');
        this.paid.delete(orderId);
      },
    };
    this.paid.set(orderId, receipt);
    return receipt;
  }
  buy: StoreService['buy'] = async (order) => {
    this.sheets++;
    if (this.outcome === 'paid') return { status: 'paid', paid: this.pay(order.orderId) };
    if (this.outcome === 'failed') return { status: 'failed', message: 'The store is closed', before: this.before };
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
  let language: string;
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
    language = 'en-US';
    phone.server.routes['POST /v1/shop/orders'] = () => ORDER;
    granted();
    payments = createPayments({
      net: () => phone.server.net,
      local: () => phone.local,
      now: () => phone.time.now,
      store: () => store,
      game: () => phone.store,
      write: (hundredths, currency) => createTranslator(language).price(hundredths, currency),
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

  it('says to the server that somebody wants a second one, and only then', async () => {
    await payments.buy('keeper-pass-30', 'player-1', 'Buying', true);
    await payments.buy('keeper-pass-30', 'player-1', 'Buying', false);
    const sent = phone.server.requests.filter((r) => r.route === 'POST /v1/shop/orders').map((r) => r.body);
    expect(sent).toMatchObject([{ again: true }, {}]);
    expect(sent[1]).not.toHaveProperty('again');
  });

  it('is delivered all the same when our server was faster at closing the payment', async () => {
    store.alreadyClosed.add(ORDER.orderId);
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toMatchObject({ status: 'delivered' });
  });

  it('lets no payment wait behind one that is closed already', async () => {
    store.pay('order-0');
    store.pay(ORDER.orderId);
    store.alreadyClosed.add('order-0');
    await payments.settle();
    expect(phone.server.count(confirm)).toBe(2);
    expect(store.paid.has(ORDER.orderId)).toBe(false);
  });

  it('knows whether the sheet of the store is open, also when it breaks', async () => {
    const seen: boolean[] = [];
    const buy = store.buy;
    store.buy = async (order) => {
      seen.push(payments.paying());
      return buy(order);
    };
    expect(payments.paying()).toBe(false);
    await payments.buy('keeper-pass-30', 'player-1', 'Buying');
    seen.push(payments.paying());
    store.buy = async () => {
      throw new Error('The store of this phone is not available');
    };
    await expect(payments.buy('keeper-pass-30', 'player-1', 'Buying')).rejects.toThrow('not available');
    expect([...seen, payments.paying()]).toEqual([true, false, false]);
  });

  it('forgets a sheet that never answers as soon as the next one opens', async () => {
    let orders = 0;
    phone.server.routes['POST /v1/shop/orders'] = () => ({ ...ORDER, orderId: `order-${++orders}` });
    const buy = store.buy;
    store.buy = () => new Promise(() => undefined);
    void payments.buy('keeper-pass-30', 'player-1', 'Buying');
    await phone.settled();
    expect(payments.paying()).toBe(true);
    store.buy = buy;
    await payments.buy('keeper-pass-30', 'player-1', 'Buying');
    expect(payments.paying()).toBe(false);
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
      paid: true,
      message: 'This receipt is not valid',
    });
    expect(store.paid.size).toBe(1);
  });

  it('tells a payment that was not needed from one that nobody confirms, and never closes it either', async () => {
    phone.server.before = (route) => {
      if (route === confirm) throw new NetError('receiptUsed', 'It is there already', 409);
    };
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({
      status: 'failed',
      paid: true,
      needless: true,
      message: 'It is there already',
    });
    // Google gives the money back only while nobody has finished the payment
    expect(store.paid.size).toBe(1);
    expect(await payments.onItsWay()).toEqual({});
  });

  it('says that nothing was paid when the store itself could not do it', async () => {
    store.outcome = 'failed';
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toMatchObject({ status: 'failed', paid: false });
    expect(phone.server.count(confirm)).toBe(0);
  });

  it('gives an order back when the store failed before anybody could pay', async () => {
    store.outcome = 'failed';
    store.before = true;
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({
      status: 'failed',
      paid: false,
      message: 'The store is closed',
    });
    await phone.settled();
    expect(phone.server.count(giveBack)).toBe(1);
    expect(await payments.onItsWay()).toEqual({});
  });

  it('asks once and opens one sheet, however many fingers want the same', async () => {
    let yes = (_: boolean): void => undefined;
    const slow = createPayments({
      net: () => phone.server.net,
      local: () => phone.local,
      now: () => phone.time.now,
      store: () => store,
      game: () => phone.store,
      write: String,
      mayBuy: () => true,
      confirm: (reason) => {
        asked.push(reason);
        return new Promise((done) => {
          yes = done;
        });
      },
      timers: phone.time,
    });
    const first = slow.buy('keeper-pass-30', 'player-1', 'Buying');
    // the page was closed, opened again and touched again before anybody has answered
    expect(await slow.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'cancelled' });
    yes(true);
    expect(await first).toMatchObject({ status: 'delivered' });
    expect(asked).toHaveLength(1);
    expect(store.sheets).toBe(1);
    expect(phone.server.count('POST /v1/shop/orders')).toBe(1);
    // and the next one is asked like the first
    const next = slow.buy('keeper-pass-30', 'player-1', 'Buying again');
    yes(false);
    expect(await next).toEqual({ status: 'cancelled' });
    expect(asked).toHaveLength(2);
  });

  it('never says that a paid thing cost nothing, whatever breaks on the way', async () => {
    phone.server.before = (route) => {
      if (route === confirm) throw new TypeError('A mistake of ours');
    };
    expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'checking' });
    expect(store.paid.size).toBe(1);
  });

  describe('what is on its way', () => {
    it('is remembered for days while a bank or a payment in cash takes its time, also after the app was closed', async () => {
      store.outcome = 'pending';
      await payments.buy('keeper-pass-30', 'player-1', 'Buying');
      expect(await payments.onItsWay()).toEqual({ [ORDER.orderId]: 'pending' });
      const later = createPayments({
        net: () => phone.server.net,
        local: () => phone.local,
        now: () => phone.time.now,
        store: () => store,
        game: () => phone.store,
        write: String,
        mayBuy: () => true,
        confirm: async () => true,
        timers: phone.time,
      });
      await phone.time.pass(2 * 86_400_000);
      expect(await later.onItsWay()).toEqual({ [ORDER.orderId]: 'pending' });
      // paid at the counter
      store.pay(ORDER.orderId);
      await later.settle();
      expect(await later.onItsWay()).toEqual({});
    });

    it('counts for the limit of the month on the server, which hears it once, and later when there is no network', async () => {
      const waits = 'POST /v1/shop/orders/:id/waits';
      phone.server.routes[waits] = () => ({ ok: true });
      phone.server.before = (route) => {
        if (route === waits) throw new NetError('offline', '');
      };
      store.outcome = 'pending';
      expect(await payments.buy('keeper-pass-30', 'player-1', 'Buying')).toEqual({ status: 'pending' });
      phone.server.before = () => undefined;
      const tried = phone.server.count(waits);
      await payments.settle();
      await payments.settle();
      expect(phone.server.count(waits)).toBe(tried + 1);
      expect(await payments.onItsWay()).toEqual({ [ORDER.orderId]: 'pending' });
    });

    it('is told again after a minute when the server was not listening, and one that it does not know hides no other', async () => {
      const waits = 'POST /v1/shop/orders/:id/waits';
      let orders = 0;
      phone.server.routes['POST /v1/shop/orders'] = () => ({ ...ORDER, orderId: `order-${++orders}` });
      let awake = false;
      const told: unknown[] = [];
      phone.server.routes[waits] = ({ params }) => {
        if (!awake) throw new NetError('internal', '', 500);
        // the first one belongs to the family of before
        if ((params as { id: string }).id === 'order-1') throw new NetError('notFound', '', 404);
        told.push(params);
        return { ok: true };
      };
      store.outcome = 'pending';
      await payments.buy('keeper-pass-30', 'player-1', 'Buying');
      await payments.buy('family-outfit-bee', 'player-1', 'Buying');
      expect(told).toEqual([]);
      awake = true;
      await phone.time.pass(70_000);
      expect(told).toEqual([{ id: 'order-2' }]);
      const tried = phone.server.count(waits);
      await phone.time.pass(10 * 60_000);
      expect(phone.server.count(waits)).toBe(tried);
    });

    it('is forgotten when nobody has paid for three days', async () => {
      store.outcome = 'pending';
      await payments.buy('keeper-pass-30', 'player-1', 'Buying');
      await phone.time.pass(3 * 86_400_000);
      expect(await payments.onItsWay()).toEqual({});
      await phone.settled();
      expect([...phone.local.items.entries()].find(([key]) => key.startsWith('payments'))?.[1]).toBe('{}');
    });

    it('says paid as long as our server could not look at the receipt', async () => {
      phone.server.before = (route) => {
        if (route === confirm) throw new NetError('offline', '');
      };
      await payments.buy('keeper-pass-30', 'player-1', 'Buying');
      expect(await payments.onItsWay()).toEqual({ [ORDER.orderId]: 'paid' });
      phone.server.before = () => undefined;
      await payments.settle();
      expect(await payments.onItsWay()).toEqual({});
    });

    it('waits for an order that is just being given back', async () => {
      let arrive = (): void => undefined;
      const slow = new Promise<void>((done) => (arrive = done));
      phone.server.before = (route) => (route === giveBack ? slow : undefined);
      store.outcome = 'cancelled';
      await payments.buy('keeper-pass-30', 'player-1', 'Buying');
      let answered = false;
      const answer = payments.onItsWay().then(() => {
        answered = true;
      });
      await phone.settled();
      expect(answered).toBe(false);
      arrive();
      await answer;
      expect(answered).toBe(true);
    });
  });

  describe('about so much, in the money of this store', () => {
    /** Seven offers of ours in dollars, and what they cost here. */
    const charge = (currency: string, amounts: Record<string, number>): void => {
      store.charges = Object.fromEntries(
        Object.entries(amounts).map(([id, amount]) => [id, { text: `${amount} ${currency}`, amount, currency }]),
      );
    };
    const PESOS = {
      'family-outfit-dragon': 59,
      'family-outfit-bee': 59,
      'family-lantern-toast': 39,
      'family-pack-cloud': 39,
      'keeper-pass-30': 99,
      'cloud-rides-5': 39,
      'supporter-pack': 199,
    };

    it('is a friendly number in pesos, in both languages', async () => {
      charge('MXN', PESOS);
      expect(await payments.about(1000)).toBe('MX$200');
      expect(await payments.about(3000)).toBe('MX$590');
      expect(await payments.about(299)).toBe('MX$59');
      language = 'es-MX';
      expect(await payments.about(1000)).toBe('$200');
    });

    it('is the same number in euros when a euro costs a dollar here', async () => {
      charge('EUR', { 'family-outfit-bee': 2.99, 'keeper-pass-30': 4.99, 'supporter-pack': 9.99 });
      expect(await payments.about(1000)).toBe('€10');
      expect(await payments.about(199)).toBe('€2');
      expect(await payments.about(0)).toBe('€0');
      language = 'es-ES';
      expect(await payments.about(1000)).toBe('10\u00a0€');
    });

    it('is not led astray by one odd price', async () => {
      charge('MXN', { ...PESOS, 'cloud-rides-5': 1999 });
      expect(await payments.about(1000)).toBe('MX$200');
    });

    it('stays short where one coffee costs thousands', async () => {
      charge('COP', { 'family-outfit-bee': 12_900, 'keeper-pass-30': 21_900, 'supporter-pack': 42_900 });
      expect(await payments.about(1000)).toBe('COP\u00a043,100');
      charge('JPY', { 'family-outfit-bee': 450, 'keeper-pass-30': 750, 'supporter-pack': 1500 });
      await payments.prices(Object.keys(PESOS));
      expect(await payments.about(1000)).toBe('¥1,500');
    });

    it('asks the store once, and learns from every list of prices', async () => {
      charge('MXN', PESOS);
      await payments.prices(Object.keys(PESOS));
      await payments.about(1000);
      await payments.about(1100);
      expect(store.asked).toBe(1);
    });

    it('says nothing while the store says nothing, and tries again the next time', async () => {
      store.open = false;
      expect(await payments.about(1000)).toBeNull();
      store.open = true;
      expect(await payments.about(1000)).toBeNull();
      charge('MXN', PESOS);
      expect(await payments.about(1000)).toBe('MX$200');
    });
  });

  it('does not open the payment sheet when the server says no', async () => {
    phone.server.routes['POST /v1/shop/orders'] = () => {
      throw new NetError('monthlyCap', 'Enough for this month', 409);
    };
    await expect(payments.buy('keeper-pass-30', 'player-1', 'Buying')).rejects.toMatchObject({ code: 'monthlyCap' });
    expect(store.paid.size).toBe(0);
  });

  it('hands in what was paid also from an app that is too old for everything else, once', async () => {
    const { thread } = phone.player.wallet;
    store.pay(ORDER.orderId);
    phone.server.outdated = {};
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    await phone.time.pass(2_000);
    expect(phone.store.sync).toBe('outdated');
    await payments.settle();
    await phone.time.pass(10 * 60_000);
    expect(phone.server.count(confirm)).toBe(1);
    expect(store.paid.size).toBe(0);
    // what was bought waits in the account for the newer app
    phone.server.outdated = null;
    await phone.restart();
    await phone.time.pass(1);
    expect(phone.player.wallet.thread).toBe(thread + 100);
    expect(phone.player.flags.onboarded).toBe(1);
  });

  it('sells nothing that this app could not show', async () => {
    phone.server.outdated = {};
    phone.game.ask();
    await phone.time.pass(1);
    await expect(payments.buy('keeper-pass-30', 'player-1', 'Buying')).rejects.toMatchObject({ code: 'outdated' });
    expect([asked, store.sheets, phone.server.count('POST /v1/shop/orders')]).toEqual([[], 0, 0]);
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
