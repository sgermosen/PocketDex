/**
 * Family store from the tap to the delivery: order on our server, payment sheet of Apple or Google, receipt back to our
 * server. Payments that were interrupted anywhere on the way are finished later by themselves, never paid twice.
 */
import type { CreateOrderResponse, OfferDef, OfferId, OrderInfo } from '@game/core';
import { DAY } from '@game/core';
import type { LocalStorage, NetService, PaidReceipt, StorePrice, StoreService } from '../contracts/services.ts';
import { NetError } from '../contracts/services.ts';
import type { GameStore } from '../contracts/state.ts';
import type { Timers } from '../services/shared/timing.ts';
import { createSoon } from './game/soon.ts';

export type PurchaseResult =
  /** Paid and delivered: the player already has it. */
  | { status: 'delivered'; order: OrderInfo }
  /** Closed without paying. Nothing to say about that. */
  | { status: 'cancelled' }
  /** Somebody else has to agree first (Ask to Buy, bank). It arrives by itself. */
  | { status: 'pending' }
  /** Paid, but our server could not check it yet. It arrives by itself. */
  | { status: 'checking' }
  /**
   * paid = the store has taken the money, and our server does not take the receipt: a person has to look at it.
   * needless = it was there already, or the player has left: the money goes back.
   */
  | { status: 'failed'; paid: boolean; needless?: true; message: string };

/** pending = somebody still has to agree, or to carry the money to a shop. paid = the store has it, and our server does not know yet. */
export type OnItsWay = 'pending' | 'paid';

export interface Payments {
  /** Prices as the store shows them, by offer id. An offer that is missing cannot be bought here. */
  prices(offers: OfferId[]): Promise<Record<OfferId, StorePrice>>;
  /**
   * About how much so many of our cents are in the money of this store, as a friendly number: "MX$200". For the limit of
   * the month and its sum, and never without the word "about". null = the store does not say.
   */
  about(cents: number): Promise<string | null>;
  /**
   * Asks for the grown-up again every time, also when the parent area is still open: a child who gets the phone back
   * must not be able to buy. reason = what the phone shows while it asks. Rejects with a NetError when the server does
   * not take the order: purchasesOff, monthlyCap, offerUnavailable, emailUnverified, outdated. While one purchase is going
   * on, a second one is 'cancelled' at once, whatever page it comes from.
   * again = whoever pays knows that the same thing is on its way already. Without it the server says 'conflict' then.
   */
  buy(offer: OfferId, forPlayerId: string, reason: string, again?: boolean): Promise<PurchaseResult>;
  /** Is the payment sheet of the store open? */
  paying(): boolean;
  /** Delivers what was paid earlier. Called at the start, when the network is back and when the store says so. */
  settle(): Promise<void>;
  /**
   * What this phone has begun and not seen the end of, by order id. The server forgets such an order after an hour, a bank
   * or a payment in cash may take days. Waits until an order that nobody wants any more is back.
   */
  onItsWay(): Promise<Readonly<Record<string, OnItsWay>>>;
}

export interface PaymentDeps {
  net(): NetService;
  local(): LocalStorage;
  now(): number;
  store(): StoreService;
  game(): Pick<GameStore, 'onServer' | 'content' | 'sync'>;
  /** Writes an amount in hundredths of this currency, in the language of the phone. */
  write(hundredths: number, currency: string): string;
  /** Orders belong to grown-ups. */
  mayBuy(): boolean;
  /** Is a grown-up holding the phone at this moment? */
  confirm(reason: string): Promise<boolean>;
  timers?: Timers;
}

const AGAIN_MS = 60_000;
const CENTS = 100;
const ON_ITS_WAY = 'payments.onItsWay';
/** Google gives up a payment in cash after three days, Apple a question to the family after one. */
const FORGET_MS = 3 * DAY;

interface Rate {
  perDollar: number;
  currency: string;
}
const forMoney = (offers: readonly OfferDef[]): OfferDef[] => offers.filter(({ price }) => price.currency === 'real');

/**
 * The cents of an offer are US dollars, and every store has its own prices for them. The middle one of all offers is
 * right even when one of them was rounded up a lot, and nobody has to look after a list of exchange rates.
 */
function rateOf(offers: readonly OfferDef[], prices: Record<OfferId, StorePrice>): Rate | null {
  const all = forMoney(offers)
    .flatMap(({ id, price }): Rate[] => {
      const here = prices[id];
      if (price.currency !== 'real' || price.cents <= 0 || !here || !(here.amount > 0)) return [];
      return [{ perDollar: (here.amount * CENTS) / price.cents, currency: here.currency }];
    })
    .sort((a, b) => a.perDollar - b.perDollar);
  return all[Math.floor(all.length / 2)] ?? null;
}

/** Nobody believes that a limit is "about 197.34": 200, and 41,200, and 19, but 1.8. */
function friendly(amount: number): number {
  const step = amount >= 100 ? 10 ** Math.max(1, Math.floor(Math.log10(amount)) - 2) : amount >= 10 ? 1 : 0.1;
  return Math.round(amount / step) * step;
}
/** "MX$200.00" → "MX$200": two digits behind the point would promise that somebody has counted exactly. */
const withoutZeros = (price: string): string => price.replace(/[.,]00(?!\d)/, '');

export function createPayments({
  net,
  local,
  now,
  store,
  game,
  write,
  mayBuy,
  confirm,
  timers,
}: PaymentDeps): Payments {
  let running: Promise<void> | null = null;
  /** An order that nobody wants any more is on its way back to the server. */
  let givingBack: Promise<unknown> = Promise.resolve();
  const later = createSoon(settle, () => AGAIN_MS, timers);
  let buying = false;
  /** The order whose sheet is open. One that never answers makes room for the next one. */
  let sheet: string | null = null;

  interface Note {
    is: OnItsWay;
    at: number;
    /** The server counts it for the limit of the month. */
    told?: true;
  }
  type Notes = Record<string, Note>;
  let writing: Promise<unknown> = Promise.resolve();
  /** One after the other, so that no note is lost between two purchases. */
  function note(orderId: string, change: (before?: Note) => Note | undefined): Promise<void> {
    const done = writing.then(async () => {
      const { [orderId]: before, ...others } = (await local().get<Notes>(ON_ITS_WAY)) ?? {};
      const after = change(before);
      if (after) await local().set(ON_ITS_WAY, { ...others, [orderId]: after });
      else if (before) await local().set(ON_ITS_WAY, others);
    });
    // a phone that is full loses the note, never the purchase
    writing = done.catch(() => undefined);
    return writing.then(() => undefined);
  }

  const as = (is: OnItsWay) => (): Note => ({ is, at: now() });
  const nothing = (): undefined => undefined;

  /** Cash, or the yes of somebody else, takes days. The server hears it as soon as there is a network: the other grown-ups see it only there. */
  async function tellWhatWaits(): Promise<void> {
    const notes =
      (await local()
        .get<Notes>(ON_ITS_WAY)
        .catch(() => null)) ?? {};
    for (const [id, { is, told }] of Object.entries(notes)) {
      if (is !== 'pending' || told) continue;
      try {
        await net().call('POST /v1/shop/orders/:id/waits', { params: { id } });
      } catch (error) {
        // an order from the family of before is nobody's news, and must not hide the ones behind it
        if (!(error instanceof NetError && error.code === 'notFound')) {
          later.within(AGAIN_MS);
          continue;
        }
      }
      await note(id, (before) => before && { ...before, told: true });
    }
  }

  async function deliver(orderId: string, paid: PaidReceipt): Promise<PurchaseResult> {
    const result = await handIn(orderId, paid);
    await note(orderId, result.status === 'checking' ? as('paid') : nothing);
    return result;
  }
  async function handIn(orderId: string, paid: PaidReceipt): Promise<PurchaseResult> {
    const confirm = () =>
      net().call('POST /v1/shop/orders/:id/confirm', { params: { id: orderId }, body: { receipt: paid.receipt } });
    try {
      const { order } = await game()
        .onServer(confirm)
        .catch((error: unknown) => {
          // an app that is too old for everything else may still hand in what was paid. What was bought is there after the update
          if (error instanceof NetError && error.code === 'outdated') return confirm();
          throw error;
        });
      if (order.status !== 'granted' && order.status !== 'refunded') return { status: 'checking' };
      // only now: a payment that is not finished comes back by itself, and after three days Google returns the money
      // our server also tells Google, and is often faster: then there is nothing left to finish, and the phone hears a no.
      // A payment that is really still open comes back through unfinished()
      await paid.finish().catch(() => undefined);
      return { status: 'delivered', order };
    } catch (error) {
      // the money is gone already: whatever broke here, the payment stays open and is tried again
      if (!(error instanceof NetError)) {
        console.warn('A payment could not be delivered yet', error);
        return { status: 'checking' };
      }
      if (error.code === 'receiptUsed') return { status: 'failed', paid: true, needless: true, message: error.message };
      if (error.code === 'receiptRefused' || error.code === 'notFound')
        return { status: 'failed', paid: true, message: error.message };
      return { status: 'checking' };
    }
  }

  async function settle(): Promise<void> {
    if (!mayBuy()) return;
    running ??= (async () => {
      await tellWhatWaits();
      let open = false;
      for (const { orderId, ...paid } of await store().unfinished())
        open = (await deliver(orderId, paid)).status === 'checking' || open;
      if (open) later.within(AGAIN_MS);
    })().finally(() => {
      running = null;
    });
    await running;
  }

  /** What one of our dollars is here. Learned from every list of prices, so that nobody waits while the limit is chosen. */
  let rate: Rate | null = null;
  async function prices(offers: OfferId[]): Promise<Record<OfferId, StorePrice>> {
    const found = await store().prices(offers);
    rate = rateOf(game().content.offers, found) ?? rate;
    return found;
  }

  return {
    prices,
    async about(cents) {
      if (!rate) await prices(forMoney(game().content.offers).map(({ id }) => id)).catch(() => undefined);
      if (!rate) return null;
      return withoutZeros(write(Math.round(friendly((cents / CENTS) * rate.perDollar) * 100), rate.currency));
    },
    async buy(offerId, forPlayerId, reason, again = false) {
      if (buying) return { status: 'cancelled' };
      buying = true;
      const order = await begin(offerId, forPlayerId, reason, again).finally(() => {
        // the sheet of the store covers everything from here on. Should it never answer, the next purchase takes its place
        buying = false;
      });
      return order ? pay(order) : { status: 'cancelled' };
    },
    paying: () => sheet !== null,
    settle,
    async onItsWay() {
      await givingBack;
      await writing;
      const notes =
        (await local()
          .get<Notes>(ON_ITS_WAY)
          .catch(() => null)) ?? {};
      const fresh = Object.entries(notes).filter(([, { at }]) => now() - at < FORGET_MS);
      for (const id of Object.keys(notes)) if (!fresh.some(([one]) => one === id)) void note(id, nothing);
      return Object.fromEntries(fresh.map(([id, { is }]) => [id, is]));
    },
  };

  /** null = no grown-up has agreed. */
  async function begin(
    offerId: OfferId,
    forPlayerId: string,
    reason: string,
    again: boolean,
  ): Promise<CreateOrderResponse | null> {
    // nobody pays for something that this app could not show
    if (game().sync === 'outdated') throw new NetError('outdated', 'This needs a newer app', 426);
    if (!(await confirm(reason))) return null;
    // an open order counts for the limit of the month: the next one must not come first
    await givingBack;
    return net().call('POST /v1/shop/orders', {
      body: { offerId, forPlayerId, provider: store().provider, ...(again ? { again } : {}) },
    });
  }
  async function pay(order: CreateOrderResponse): Promise<PurchaseResult> {
    sheet = order.orderId;
    const outcome = await store()
      .buy(order)
      .finally(() => {
        if (sheet === order.orderId) sheet = null;
      });
    // never after pending, nor when the sheet for paying was open: the money may still be on its way
    if (outcome.status === 'cancelled' || (outcome.status === 'failed' && outcome.before)) {
      // nobody has to wait for this. If it gets lost, the order stops counting after an hour
      givingBack = net()
        .call('DELETE /v1/shop/orders/:id', { params: { id: order.orderId } })
        .catch(() => undefined);
    }
    if (outcome.status === 'failed') return { status: 'failed', paid: false, message: outcome.message };
    if (outcome.status === 'pending') {
      await note(order.orderId, as('pending'));
      await tellWhatWaits();
    }
    if (outcome.status !== 'paid') return outcome;
    const result = await deliver(order.orderId, outcome.paid);
    if (result.status === 'checking') later.within(AGAIN_MS / 6);
    return result;
  }
}
