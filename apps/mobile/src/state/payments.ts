/**
 * Family store from the tap to the delivery: order on our server, payment sheet of Apple or Google, receipt back to our
 * server. Payments that were interrupted anywhere on the way are finished later by themselves, never paid twice.
 */
import type { OfferId, OrderInfo } from '@game/core';
import type { NetService, PaidReceipt, StoreService } from '../contracts/services.ts';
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
  | { status: 'failed'; message: string };

export interface Payments {
  /** Prices as the store shows them, by offer id. An offer that is missing cannot be bought here. */
  prices(offers: OfferId[]): Promise<Record<OfferId, string>>;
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
  game(): Pick<GameStore, 'onServer'>;
  /** Orders belong to grown-ups. */
  mayBuy(): boolean;
  /** Is a grown-up holding the phone at this moment? */
  confirm(reason: string): Promise<boolean>;
  timers?: Timers;
}

const AGAIN_MS = 60_000;

export function createPayments({ net, store, game, mayBuy, confirm, timers }: PaymentDeps): Payments {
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
      await paid.finish();
      return { status: 'delivered', order };
    } catch (error) {
      if (!(error instanceof NetError)) throw error;
      if (error.code === 'receiptRefused' || error.code === 'receiptUsed' || error.code === 'notFound')
        return { status: 'failed', message: error.message };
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

  return {
    prices: (offers) => store().prices(offers),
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
      if (outcome.status !== 'paid') return outcome;
      const result = await deliver(order.orderId, outcome.paid);
      if (result.status === 'checking') later.within(AGAIN_MS / 6);
      return result;
    },
    settle,
  };
}
