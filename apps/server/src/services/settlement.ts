/**
 * Family store, second half: a payment is certain. Grants the content exactly once, takes it back after a refund, and
 * tells the store that everything was delivered. Rows are always locked in the order player, then order.
 */
import type { GameContent, OrderInfo, StoreProvider } from '@game/core';
import { DAY, HOUR, MINUTE, storeProductId } from '@game/core';
import type { StoreNotice, StoreReceipt, StoreVerifier } from '../adapters.ts';
import type { Tx } from '../db/index.ts';
import { isUniqueViolation } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import type { Background } from '../lib/background.ts';
import type { Base } from './base.ts';
import type { LiveStore } from './live.ts';
import type { OrderRow } from './orders.ts';
import { ORDER_COLUMNS, ORDER_OPEN_MS, orderInfo } from './orders.ts';
import type { PlayerRow, Players } from './players.ts';
import { signal } from './signals.ts';

export interface Payment {
  transactionId: string;
  environment?: 'production' | 'sandbox';
  /** Missing when a notification of the store was faster than the phone. */
  receipt?: StoreReceipt;
  /** Who sent the receipt. */
  by?: string;
}

const receiptContext = (orderId: string): string => `receipt:${orderId}`;

export class Settlement {
  private readonly base: Base;
  private readonly live: LiveStore;
  private readonly players: Players;
  private readonly background: Background;
  private readonly stores: ReadonlyMap<StoreProvider, StoreVerifier>;

  constructor(
    base: Base,
    live: LiveStore,
    players: Players,
    background: Background,
    stores: ReadonlyMap<StoreProvider, StoreVerifier>,
  ) {
    this.base = base;
    this.live = live;
    this.players = players;
    this.background = background;
    this.stores = stores;
  }

  /** The store has confirmed this payment for this order. Also right for orders that had expired or failed before. */
  async paid(orderId: string, payment: Payment): Promise<OrderInfo> {
    let order: OrderRow;
    try {
      order = await this.base.db.tx((t) => this.grant(t, orderId, payment));
    } catch (error) {
      if (!isUniqueViolation(error, 'orders_transaction')) throw error;
      if (payment.by)
        await signal(this.base.db, payment.by, 'receipt', 'receipt was used for another order', this.base.clock.now());
      throw refuse('receiptUsed');
    }
    const { receipt } = payment;
    if (receipt && order.status === 'granted' && order.finished_at === null)
      this.background.run(() => this.finish(order, receipt));
    return orderInfo(order);
  }

  private async grant(t: Tx, orderId: string, payment: Payment): Promise<OrderRow> {
    const { player, order } = await this.lock(t, orderId);
    const { transactionId, environment, receipt } = payment;
    const now = this.base.clock.now();
    if (order.transaction_id !== null && order.transaction_id !== transactionId)
      throw refuse('receiptUsed', 'This order was paid with another receipt');
    // a refund that the store took back arrives without a receipt; an old receipt must not undo a refund
    if (order.status === 'granted' || (order.status === 'refunded' && receipt)) {
      if (receipt && order.finished_at === null) await this.keepReceipt(t, order.id, receipt);
      return order;
    }
    const update = await t.query<{ id: string }>(
      `UPDATE orders SET status = 'paid', transaction_id = $2, environment = COALESCE($3, environment), paid_at = COALESCE(paid_at, $4), refunded_at = NULL
       WHERE id = $1 RETURNING id`,
      [order.id, transactionId, environment ?? null, now],
    );
    if (!update.length) throw refuse('notFound');
    if (receipt) await this.keepReceipt(t, order.id, receipt);
    const problem = player ? this.deliver(player, order) : 'the player does not exist any more';
    if (problem) {
      // the money is safe in the books; the job tries again and the support team sees the note
      this.base.log.error({ order: order.id, problem }, 'a paid order could not be delivered');
      await t.query('UPDATE orders SET note = $2 WHERE id = $1', [order.id, problem.slice(0, 200)]);
      return { ...order, status: 'paid', transaction_id: transactionId };
    }
    await this.players.save(t, player!, { tell: true });
    await t.query("UPDATE orders SET status = 'granted', granted_at = $2, note = NULL WHERE id = $1", [order.id, now]);
    return { ...order, status: 'granted', transaction_id: transactionId };
  }

  /** Runs the purchase with the offer as it was sold, whatever the shop looks like today. Returns a problem or null. */
  private deliver(player: PlayerRow, order: OrderRow): string | null {
    const sold = new Map([[order.offer.id, order.offer]]);
    const content: GameContent = { ...this.live.content, offerById: sold, allOffersById: sold };
    const result = this.players.apply(
      player,
      { type: 'sys.purchase', offer: order.offer.id, orderId: order.id },
      { content },
    );
    return result.ok ? null : `${result.error}: ${result.message}`;
  }

  private async lock(t: Tx, orderId: string): Promise<{ player: PlayerRow | null; order: OrderRow }> {
    const [owner] = await t.query<{ player_id: string | null }>('SELECT player_id FROM orders WHERE id = $1', [
      orderId,
    ]);
    if (!owner) throw refuse('notFound');
    const player = owner.player_id
      ? ((await this.players.lock(t, [owner.player_id])).get(owner.player_id) ?? null)
      : null;
    const [order] = await t.query<OrderRow>(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1 FOR UPDATE`, [orderId]);
    return { player, order: order! };
  }

  private async keepReceipt(t: Tx, orderId: string, receipt: StoreReceipt): Promise<void> {
    await t.query('UPDATE orders SET receipt_enc = $2 WHERE id = $1', [
      orderId,
      this.base.vault.seal(JSON.stringify(receipt), receiptContext(orderId)),
    ]);
  }

  /** The money went back, so what is left of the content goes back too. Never below zero, never twice. */
  async refund(orderId: string, note: string): Promise<OrderInfo> {
    return this.base.db.tx(async (t) => {
      const { player, order } = await this.lock(t, orderId);
      if (order.status === 'refunded') return orderInfo(order);
      if (order.status !== 'granted' && order.status !== 'paid') throw refuse('conflict', 'This order was not paid');
      if (order.status === 'granted' && player) {
        this.players.give(player, { type: 'sys.revoke', grants: order.offer.grants, reason: `refund:${order.id}` });
        await this.players.save(t, player, { tell: true });
      }
      await t.query("UPDATE orders SET status = 'refunded', refunded_at = $2, note = $3 WHERE id = $1", [
        order.id,
        this.base.clock.now(),
        note.slice(0, 200),
      ]);
      return orderInfo({ ...order, status: 'refunded' });
    });
  }

  // ---------------------------------------------------------------- messages from the stores

  /** Unknown orders are only logged: the store repeats messages that are not answered with 200 for days. */
  async notice(provider: StoreProvider, notice: StoreNotice): Promise<void> {
    const { db, log } = this.base;
    const [order] = await db.query<OrderRow>(
      `SELECT ${ORDER_COLUMNS} FROM orders WHERE provider = $1 AND (transaction_id = $2 OR id::TEXT = $3) ORDER BY transaction_id = $2 DESC NULLS LAST LIMIT 1`,
      [provider, notice.transactionId, notice.orderId?.toLowerCase() ?? null],
    );
    if (!order) {
      log.warn({ provider, kind: notice.kind }, 'store notification for an unknown order');
      return;
    }
    if (notice.kind === 'refund') {
      if (order.status === 'granted' || order.status === 'paid') await this.refund(order.id, 'refunded by the store');
      return;
    }
    if (notice.productId !== storeProductId(order.offer_id)) {
      log.warn({ provider, order: order.id }, 'store notification for another product');
      return;
    }
    await this.paid(order.id, { transactionId: notice.transactionId });
  }

  // ---------------------------------------------------------------- delivery notes and jobs

  /** Without this, Google gives the money back after three days. */
  private async finish(order: OrderRow, receipt: StoreReceipt): Promise<void> {
    await this.stores.get(order.provider)?.finish?.(receipt);
    await this.base.db.query('UPDATE orders SET finished_at = $2 WHERE id = $1', [order.id, this.base.clock.now()]);
  }

  /** Orders without payment expire; paid ones without delivery and deliveries without a note to the store go on. */
  async repair(): Promise<string> {
    const { db, clock, vault, log } = this.base;
    const now = clock.now();
    const expired = await db.query(
      "UPDATE orders SET status = 'expired' WHERE status = 'created' AND created_at <= $1",
      [now - ORDER_OPEN_MS],
    );
    const waiting = await db.query<{ id: string; transaction_id: string }>(
      "SELECT id, transaction_id FROM orders WHERE status = 'paid' AND player_id IS NOT NULL AND paid_at > $1 LIMIT 100",
      [now - 30 * DAY],
    );
    for (const o of waiting) await this.paid(o.id, { transactionId: o.transaction_id });
    const open = await db.query<OrderRow & { receipt_enc: string }>(
      `SELECT ${ORDER_COLUMNS}, receipt_enc FROM orders
       WHERE status = 'granted' AND finished_at IS NULL AND receipt_enc IS NOT NULL AND granted_at BETWEEN $1 AND $2 LIMIT 100`,
      [now - 7 * DAY, now - 2 * MINUTE],
    );
    let failed = 0;
    for (const o of open) {
      await this.finish(o, JSON.parse(vault.open(o.receipt_enc, receiptContext(o.id))) as StoreReceipt).catch(
        (error: unknown) => {
          failed++;
          log.warn({ err: error, order: o.id }, 'the store was not told about a delivery');
        },
      );
    }
    return `${expired.count} expired, ${waiting.length} delivered later, ${open.length - failed} of ${open.length} reported to the store`;
  }

  /** Once a day: refunds whose notification was lost. */
  async findRefunds(): Promise<string> {
    let found = 0;
    for (const [provider, store] of this.stores) {
      const list = (await store.refundsSince?.(this.base.clock.now() - 3 * DAY - HOUR)) ?? [];
      for (const notice of list) await this.notice(provider, notice);
      found += list.length;
    }
    return `${found} refunds in the last days`;
  }

  /** Bills are kept for ten years, orders that were never paid only as long as their family. */
  async forgetOld(): Promise<string> {
    const { count } = await this.base.db.query(
      'DELETE FROM orders WHERE created_at < $1 OR (transaction_id IS NULL AND family_id IS NULL)',
      [this.base.clock.now() - 3_653 * DAY],
    );
    return `${count} orders removed`;
  }
}
