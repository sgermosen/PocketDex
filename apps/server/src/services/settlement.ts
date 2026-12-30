/**
 * Family store, second half: a payment is certain. Grants the content exactly once, takes it back after a refund, and
 * tells the store that everything was delivered. Rows are always locked in the order player, then order.
 */
import type { GameContent, Grant, OfferDef, OrderInfo, StoreProvider } from '@game/core';
import { DAY, HOUR, MINUTE, storeProductId } from '@game/core';
import type { StoreNotice, StoreReceipt, StoreVerifier } from '../adapters.ts';
import type { Tx } from '../db/index.ts';
import { isUniqueViolation } from '../db/index.ts';
import { HttpError, refuse } from '../http/errors.ts';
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
  /** From the phone or from Google's message, for finish(). Apple's messages have none: there is nothing to finish. */
  receipt?: StoreReceipt;
  /** Who sent the receipt. */
  by?: string;
  /** The store has taken a refund back. Nothing else brings a refunded order to life again. */
  again?: boolean;
}

/** A silent store takes ten seconds or more for every order, and the other jobs of this server wait for this one. */
const PATIENCE_MS = MINUTE;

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
    const { transactionId, environment, receipt, again } = payment;
    const now = this.base.clock.now();
    if (order.transaction_id !== null && order.transaction_id !== transactionId)
      throw refuse('receiptUsed', 'This order was paid with another receipt');
    // the money went back: an old receipt of the phone, a late message or our own job must not deliver it once more
    if (order.status === 'granted' || (order.status === 'refunded' && !again)) {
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
      // The money is safe in the books and the support team sees the note. The job tries again every five minutes, for
      // days when somebody has paid twice, so only something new is worth a line
      const news = await t.query(
        'UPDATE orders SET note = $2 WHERE id = $1 AND note IS DISTINCT FROM $2 RETURNING id',
        [order.id, problem.slice(0, 200)],
      );
      if (news.length) this.base.log.error({ order: order.id, problem }, 'a paid order could not be delivered');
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

  /** A receipt names an account at the store. A late message must not bring it back for somebody who has left. */
  private async keepReceipt(t: Tx, orderId: string, receipt: StoreReceipt): Promise<void> {
    await t.query('UPDATE orders SET receipt_enc = $2 WHERE id = $1 AND ordered_by IS NOT NULL', [
      orderId,
      this.base.vault.seal(JSON.stringify(receipt), receiptContext(orderId)),
    ]);
  }

  /**
   * The money went back, so what is left of the content goes back too. Never below zero, never twice. `also` belongs to
   * the same transaction, and is left out when somebody else was quicker.
   */
  async refund(orderId: string, note: string, also?: (t: Tx) => Promise<void>): Promise<OrderInfo> {
    return this.base.db.tx(async (t) => {
      const { player, order } = await this.lock(t, orderId);
      if (order.status === 'refunded') return orderInfo(order);
      if (order.status !== 'granted' && order.status !== 'paid') throw refuse('conflict', 'This order was not paid');
      if (order.status === 'granted' && player) {
        const grants = await this.unpaidNow(t, order);
        this.players.give(player, { type: 'sys.revoke', grants, reason: `refund:${order.id}` });
        await this.players.save(t, player, { tell: true });
      }
      await t.query("UPDATE orders SET status = 'refunded', refunded_at = $2, note = $3 WHERE id = $1", [
        order.id,
        this.base.clock.now(),
        note.slice(0, 200),
      ]);
      await also?.(t);
      return orderInfo({ ...order, status: 'refunded' });
    });
  }

  /** Whoever has bought the pass twice by mistake keeps its lantern: another payment that stands has brought it as well. */
  private async unpaidNow(t: Tx, { id, player_id, offer }: OrderRow): Promise<Grant[]> {
    const others = await t.query<{ offer: OfferDef }>(
      "SELECT offer FROM orders WHERE player_id = $1 AND id <> $2 AND status = 'granted'",
      [player_id, id],
    );
    const paid = new Set(others.flatMap((o) => o.offer.grants).flatMap((g) => (g.type === 'cosmetic' ? g.id : [])));
    return offer.grants.filter((g) => g.type !== 'cosmetic' || !paid.has(g.id));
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
      if (order.status !== 'granted' && order.status !== 'paid') return;
      // whoever has paid twice for one order gets one of the two back, and keeps what the other one has brought
      if (order.transaction_id !== notice.transactionId) {
        log.warn({ provider, order: order.id }, 'the money of another payment for this order went back');
        return;
      }
      try {
        await this.refund(order.id, 'refunded by the store');
      } catch (error) {
        log.error({ err: error, provider, order: order.id }, 'a refund could not be booked');
        throw error;
      }
      return;
    }
    if (notice.productId !== storeProductId(order.offer_id)) {
      log.warn({ provider, order: order.id }, 'store notification for another product');
      return;
    }
    const { transactionId, environment, receipt, again } = notice;
    try {
      await this.paid(order.id, { transactionId, environment, receipt, again });
    } catch (error) {
      if (!(error instanceof HttpError && error.code === 'receiptUsed')) throw error;
      // nobody finishes this second payment, so Google gives the money back. Apple does not: a person has to look at it
      log.error({ provider, order: order.id }, 'store notification about a second payment for the same order');
    }
  }

  // ---------------------------------------------------------------- delivery notes and jobs

  /** Without this, Google gives the money back after three days, and the content is gone again. */
  private async finish(order: OrderRow, receipt: StoreReceipt): Promise<void> {
    const store = this.stores.get(order.provider);
    // somebody has taken it out of STORE_PROVIDERS for a while: the job tries again until it is back
    if (!store) throw new Error('This store is switched off');
    await store.finish?.(receipt);
    await this.base.db.query('UPDATE orders SET finished_at = $2 WHERE id = $1', [order.id, this.base.clock.now()]);
  }

  /**
   * Orders without payment expire; paid ones without delivery and deliveries without a note to the store go on. Each for
   * itself and shuffled: Google waits only three days, so neither one that is broken nor a hundred may hide the others.
   */
  async repair(): Promise<string> {
    const { db, clock, vault, log } = this.base;
    const now = clock.now();
    const expired = await db.query(
      "UPDATE orders SET status = 'expired' WHERE status = 'created' AND created_at <= $1",
      [now - ORDER_OPEN_MS],
    );
    const waiting = await db.query<{ id: string; transaction_id: string }>(
      "SELECT id, transaction_id FROM orders WHERE status = 'paid' AND player_id IS NOT NULL AND paid_at > $1 ORDER BY random() LIMIT 100",
      [now - 30 * DAY],
    );
    let delivered = 0;
    let broken = 0;
    for (const o of waiting) {
      try {
        const { status } = await this.paid(o.id, { transactionId: o.transaction_id });
        if (status === 'granted') delivered++;
      } catch (error) {
        broken++;
        log.error({ err: error, order: o.id }, 'a paid order could not be delivered');
      }
    }
    const open = await db.query<OrderRow & { receipt_enc: string }>(
      `SELECT ${ORDER_COLUMNS}, receipt_enc FROM orders
       WHERE status = 'granted' AND finished_at IS NULL AND receipt_enc IS NOT NULL AND granted_at BETWEEN $1 AND $2
       ORDER BY random() LIMIT 100`,
      [now - 7 * DAY, now - 2 * MINUTE],
    );
    let reported = 0;
    const began = clock.now();
    for (const o of open) {
      if (clock.now() - began >= PATIENCE_MS) break;
      try {
        await this.finish(o, JSON.parse(vault.open(o.receipt_enc, receiptContext(o.id))) as StoreReceipt);
        reported++;
      } catch (error) {
        log.warn({ err: error, order: o.id }, 'the store was not told about a delivery');
      }
    }
    const done = `${expired.count} expired, ${delivered} of ${waiting.length} delivered later, ${reported} of ${open.length} reported to the store`;
    if (broken) throw new Error(`Paid but not delivered: ${broken}, the log names them. ${done}`);
    return done;
  }

  /** Twice a day: refunds whose notification was lost. Neither a silent store nor a broken order may hide the others. */
  async findRefunds(): Promise<string> {
    const { clock, log } = this.base;
    let found = 0;
    let broken = 0;
    const missing: StoreProvider[] = [];
    for (const [provider, store] of this.stores) {
      let list: StoreNotice[] = [];
      try {
        list = (await store.refundsSince?.(clock.now() - 3 * DAY - HOUR)) ?? [];
      } catch (error) {
        missing.push(provider);
        log.error({ err: error, provider }, 'the refunds of a store were not looked through to the end');
      }
      found += list.length;
      // notice() has written down which order it was
      for (const notice of list) await this.notice(provider, notice).catch(() => broken++);
    }
    const done = `${found} refunds in the last days`;
    const trouble: string[] = [];
    if (missing.length) trouble.push(`Refunds not looked through: ${missing.join(', ')}, the log says why.`);
    if (broken) trouble.push(`Refunds not booked: ${broken}, the log names them.`);
    if (trouble.length) throw new Error([...trouble, done].join(' '));
    return done;
  }

  /** Bills are kept for as long as the tax law wants, orders that were never paid only as long as their family. */
  async forgetOld(): Promise<string> {
    const { count } = await this.base.db.query(
      'DELETE FROM orders WHERE created_at < $1 OR (transaction_id IS NULL AND family_id IS NULL)',
      [this.base.clock.now() - this.base.config.receiptYears * 365.25 * DAY],
    );
    return `${count} orders removed`;
  }
}
