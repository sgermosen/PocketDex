/**
 * Family store from the tap to the delivery: order on our server, payment sheet of Apple or Google, receipt back to our
 * server. Payments that were interrupted anywhere on the way are finished later by themselves, never paid twice.
 */
import type { OfferDef, OfferId, OrderInfo } from '@game/core';
import type { NetService, PaidReceipt, StorePrice, StoreService } from '../contracts/services.ts';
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
  /** paid = the store has taken the money, and our server does not take the receipt: a person has to look at it. */
  | { status: 'failed'; paid: boolean; message: string };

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
   * not take the order: purchasesOff, monthlyCap, offerUnavailable, emailUnverified.
   */
  buy(offer: OfferId, forPlayerId: string, reason: string): Promise<PurchaseResult>;
  /** Delivers what was paid earlier. Called at the start, when the network is back and when the store says so. */
  settle(): Promise<void>;
}

export interface PaymentDeps {
  net(): NetService;
  store(): StoreService;
  game(): Pick<GameStore, 'onServer' | 'content'>;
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

export function createPayments({ net, store, game, write, mayBuy, confirm, timers }: PaymentDeps): Payments {
  let running: Promise<void> | null = null;
  /** An order that nobody wants any more is on its way back to the server. */
  let givingBack: Promise<unknown> = Promise.resolve();
  const later = createSoon(settle, () => AGAIN_MS, timers);

  async function deliver(orderId: string, paid: PaidReceipt): Promise<PurchaseResult> {
    try {
      const { order } = await game().onServer(() =>
        net().call('POST /v1/shop/orders/:id/confirm', { params: { id: orderId }, body: { receipt: paid.receipt } }),
      );
      if (order.status !== 'granted' && order.status !== 'refunded') return { status: 'checking' };
      // only now: a payment that is not finished comes back by itself, and after three days Google returns the money
      // our server also tells Google, and is often faster: then there is nothing left to finish, and the phone hears a no.
      // A payment that is really still open comes back through unfinished()
      await paid.finish().catch(() => undefined);
      return { status: 'delivered', order };
    } catch (error) {
      if (!(error instanceof NetError)) throw error;
      if (error.code === 'receiptRefused' || error.code === 'receiptUsed' || error.code === 'notFound')
        return { status: 'failed', paid: true, message: error.message };
      return { status: 'checking' };
    }
  }

  async function settle(): Promise<void> {
    if (!mayBuy()) return;
    running ??= (async () => {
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
    async buy(offerId, forPlayerId, reason) {
      if (!(await confirm(reason))) return { status: 'cancelled' };
      // an open order counts for the limit of the month: the next one must not come first
      await givingBack;
      const order = await net().call('POST /v1/shop/orders', {
        body: { offerId, forPlayerId, provider: store().provider },
      });
      const outcome = await store().buy(order);
      // never after pending or failed: the money may still be on its way
      if (outcome.status === 'cancelled') {
        // nobody has to wait for this. If it gets lost, the order stops counting after an hour
        givingBack = net()
          .call('DELETE /v1/shop/orders/:id', { params: { id: order.orderId } })
          .catch(() => undefined);
      }
      if (outcome.status === 'failed') return { ...outcome, paid: false };
      if (outcome.status !== 'paid') return outcome;
      const result = await deliver(order.orderId, outcome.paid);
      if (result.status === 'checking') later.within(AGAIN_MS / 6);
      return result;
    },
    settle,
  };
}
