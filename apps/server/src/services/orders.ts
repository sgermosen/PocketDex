/**
 * Family store, first half: may this grown-up buy this now? The server decides price, product and content from the id
 * of the offer; the phone never sends a price. What happens after the payment is in settlement.ts.
 */
import type {
  ConfirmOrderRequest,
  CreateOrderRequest,
  CreateOrderResponse,
  OfferDef,
  OrderInfo,
  PlayerState,
  StoreProvider,
} from '@game/core';
import { DAY, HOUR, storeProductId } from '@game/core';
import type { StoreVerdict, StoreVerifier } from '../adapters.ts';
import type { Queryable, Tx } from '../db/index.ts';
import { json } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import { monthStart, utcDay } from '../lib/clock.ts';
import { newId } from '../lib/ids.ts';
import type { Base } from './base.ts';
import type { Families } from './families.ts';
import type { LiveStore } from './live.ts';
import type { PlayerRow, Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';
import type { Settlement } from './settlement.ts';
import { signal } from './signals.ts';

export type OrderStatus = OrderInfo['status'];
export interface OrderRow {
  id: string;
  family_id: string | null;
  player_id: string | null;
  offer_id: string;
  offer: OfferDef;
  price_cents: number;
  provider: StoreProvider;
  status: OrderStatus;
  transaction_id: string | null;
  created_at: number;
  finished_at: number | null;
  waits_until: number | null;
}
export const ORDER_COLUMNS =
  'id, family_id, player_id, offer_id, offer, price_cents, provider, status, transaction_id, created_at, finished_at, waits_until';

export const orderInfo = (r: OrderRow): OrderInfo => ({
  id: r.id,
  offerId: r.offer_id,
  forPlayerId: r.player_id ?? '',
  price: { currency: 'real', cents: r.price_cents },
  status: r.status,
  createdAt: r.created_at,
  provider: r.provider,
});

/** An order that nobody paid stops counting after this time. A late receipt is still honoured. */
export const ORDER_OPEN_MS = HOUR;
/** Google gives up a payment in cash after three days, Apple a question to the family after one. */
const ORDER_WAITS_MS = 3 * DAY;
/** Bought today or ever, or about to be bought. */
const COUNTS = "(status IN ('paid', 'granted') OR (status = 'created' AND created_at > $OPEN))";

/** Nothing but looks, and all of them hang in this wardrobe already. */
const ownsAll = ({ wardrobe }: PlayerState, { grants }: OfferDef): boolean =>
  grants.every((g) => g.type === 'cosmetic' && wardrobe.owned.includes(g.id));

export class Orders {
  private readonly base: Base;
  private readonly live: LiveStore;
  private readonly players: Players;
  private readonly families: Families;
  private readonly settlement: Settlement;
  private readonly stores: ReadonlyMap<StoreProvider, StoreVerifier>;

  constructor(
    base: Base,
    live: LiveStore,
    players: Players,
    families: Families,
    settlement: Settlement,
    stores: ReadonlyMap<StoreProvider, StoreVerifier>,
  ) {
    this.base = base;
    this.live = live;
    this.players = players;
    this.families = families;
    this.settlement = settlement;
    this.stores = stores;
  }

  /** For every grown-up of the family the same: no phone may know less about money than another one. */
  async list(session: PlayerSession): Promise<OrderInfo[]> {
    const now = this.base.clock.now();
    const rows = await this.base.db.query<OrderRow>(
      `SELECT ${ORDER_COLUMNS} FROM orders WHERE family_id = $1 ORDER BY created_at DESC, id LIMIT 200`,
      [session.familyId],
    );
    return Promise.all(
      rows.map(async (row) => {
        const order = orderInfo(row);
        // the job calls it expired after an hour, and it can be paid all the same
        if ((order.status === 'created' || order.status === 'expired') && (row.waits_until ?? 0) > now)
          return { ...order, waits: true };
        // "on its way" would never come true
        return order.status === 'paid' && (await this.isInVain(order, row.offer))
          ? { ...order, needless: true }
          : order;
      }),
    );
  }

  // ---------------------------------------------------------------- step 1: the order

  async create(session: PlayerSession, request: CreateOrderRequest): Promise<CreateOrderResponse> {
    if (!this.stores.has(request.provider))
      throw refuse('offerUnavailable', 'This server does not sell through this store');
    const now = this.base.clock.now();
    return this.base.db.tx(async (t) => {
      const family = await this.families.lock(t, session.familyId);
      await this.families.needAwake(t, session.playerId);
      await this.families.needVerified(t, session.playerId);
      if (family.purchases !== 'on') throw refuse('purchasesOff');
      const target = await this.players.lockOne(t, request.forPlayerId);
      if (target.familyId !== session.familyId) throw refuse('notFound');
      // not 'suspended': the phone of whoever pays would think that its own player is the one
      if (target.suspended) throw refuse('offerUnavailable', 'This player is paused');
      const twice = !request.again && (await this.isOnItsWay(t, session, request, now));
      // asking again for the same thing replaces the order that was not paid
      await t.query(
        "UPDATE orders SET status = 'expired' WHERE family_id = $1 AND player_id = $2 AND offer_id = $3 AND status = 'created'",
        [session.familyId, target.id, request.offerId],
      );
      const { offer, cents } = await this.findOffer(t, request.offerId, target, now);
      const [spent] = await t.query<{ cents: number }>(
        `SELECT COALESCE(sum(price_cents), 0) AS cents FROM orders WHERE family_id = $1 AND created_at >= $2
         AND (${COUNTS.replace('$OPEN', '$3')} OR (status IN ('created', 'expired') AND waits_until > $4))`,
        [session.familyId, monthStart(now), now - ORDER_OPEN_MS, now],
      );
      if (spent!.cents + cents > family.monthlyCapCents) throw refuse('monthlyCap');
      if (twice) throw refuse('conflict', 'The same thing is on its way to this player already');
      const id = newId();
      await t.query(
        `INSERT INTO orders (id, family_id, player_id, ordered_by, offer_id, offer, price_cents, provider, status, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'created', $9)`,
        [id, session.familyId, target.id, session.playerId, offer.id, json(offer), cents, request.provider, now],
      );
      return { orderId: id, productId: storeProductId(offer.id), provider: request.provider };
    });
  }

  /**
   * Has somebody paid for the same already, or is about to? Two grown-ups can look at the same moment and both see nothing: only here, behind
   * the lock of the family, one of them comes second. An own order that is still open is the last try of the same person.
   */
  private async isOnItsWay(
    t: Tx,
    { familyId, playerId }: PlayerSession,
    { forPlayerId, offerId }: CreateOrderRequest,
    now: number,
  ): Promise<boolean> {
    const found = await t.query(
      `SELECT id FROM orders WHERE family_id = $1 AND player_id = $2 AND offer_id = $3 AND (status = 'paid'
         OR (status IN ('created', 'expired') AND waits_until > $4)
         OR (status = 'created' AND created_at > $5 AND ordered_by IS DISTINCT FROM $6)) LIMIT 1`,
      [familyId, forPlayerId, offerId, now, now - ORDER_OPEN_MS, playerId],
    );
    return found.length > 0;
  }

  /**
   * The payment sheet was closed, so the money of this order is free again. One statement decides: a payment that
   * arrives at the same moment wins, and a late receipt is still honoured.
   */
  async cancel(session: PlayerSession, orderId: string): Promise<void> {
    const { count } = await this.base.db.query(
      `UPDATE orders SET status = CASE status WHEN 'created' THEN 'expired' ELSE status END, waits_until = NULL
       WHERE id = $1 AND family_id = $2`,
      [orderId, session.familyId],
    );
    if (!count) throw refuse('notFound');
  }

  /** Cash, or the yes of somebody else. That takes days, and as long as it may still cost money it counts for the month. */
  async wait(session: PlayerSession, orderId: string): Promise<void> {
    const { count } = await this.base.db.query(
      'UPDATE orders SET waits_until = created_at + $3 WHERE id = $1 AND family_id = $2',
      [orderId, session.familyId, ORDER_WAITS_MS],
    );
    if (!count) throw refuse('notFound');
  }

  /**
   * The offer, when this player can have it right now. Throws 'offerUnavailable' otherwise. There is no question about
   * festivals here: the content check refuses everything that is sold for money and ends with one.
   */
  private async findOffer(
    t: Tx,
    offerId: string,
    target: PlayerRow,
    now: number,
  ): Promise<{ offer: OfferDef; cents: number }> {
    const { content, config } = this.live;
    const offer = content.offerById.get(offerId);
    if (offer?.price.currency !== 'real') throw refuse('offerUnavailable');
    const { state } = target;
    const { cents } = offer.price;
    if (offer.minLevel && state.level < offer.minLevel)
      throw refuse('offerUnavailable', `From keeper level ${offer.minLevel}`);
    if (offer.shortcut && !config.flags.sellShortcuts) throw refuse('offerUnavailable');
    if (ownsAll(state, offer)) throw refuse('offerUnavailable', 'Already owned');

    const [bought] = await t.query<{ today: number; ever: number }>(
      `SELECT count(*) AS ever, count(*) FILTER (WHERE created_at >= $4) AS today FROM orders
       WHERE player_id = $1 AND offer_id = $2 AND ${COUNTS.replace('$OPEN', '$3')}`,
      [target.id, offer.id, now - ORDER_OPEN_MS, Date.parse(`${utcDay(now)}T00:00:00Z`)],
    );
    if (offer.dailyCap !== undefined && bought!.today >= offer.dailyCap)
      throw refuse('offerUnavailable', 'Bought often enough today');
    // not the flag of the rules: it stays when the money went back, and then a look could never be bought again
    if (offer.lifetimeCap !== undefined && bought!.ever >= offer.lifetimeCap)
      throw refuse('offerUnavailable', 'Bought often enough');
    return { offer, cents };
  }

  // ---------------------------------------------------------------- step 3: the receipt

  /** May be repeated as often as the phone likes; the content is granted once. */
  async confirm(session: PlayerSession, orderId: string, { receipt }: ConfirmOrderRequest): Promise<OrderInfo> {
    const { db, clock, log } = this.base;
    const [order] = await db.query<OrderRow>(`SELECT ${ORDER_COLUMNS} FROM orders WHERE id = $1 AND family_id = $2`, [
      orderId,
      session.familyId,
    ]);
    if (!order) throw refuse('notFound');
    if (receipt.provider !== order.provider) throw refuse('receiptRefused', 'This order belongs to another store');
    const store = this.stores.get(order.provider);
    const settled = order.status === 'granted' || order.status === 'refunded';
    if (!store) {
      if (settled) return orderInfo(order);
      // somebody has taken it out of STORE_PROVIDERS for a while. The money is real, so the phone has to keep its receipt
      throw refuse('receiptPending', undefined, { retryAfter: 60 });
    }

    // asked also about an order that has arrived long ago: the phone finishes every purchase that we call delivered, and
    // a second payment for the same order has to stay open, so that Google gives that money back. Only the store can tell
    // the two apart, so while it is silent the phone has to wait here as well
    let verdict: StoreVerdict;
    try {
      verdict = await store.verify(receipt, {
        orderId: order.id,
        productId: storeProductId(order.offer_id),
        priceCents: order.price_cents,
      });
    } catch (error) {
      log.error({ err: error, provider: order.provider }, 'store is not reachable');
      throw refuse('receiptPending', undefined, { retryAfter: 15 });
    }
    if (!verdict.ok) {
      await this.note(db, order.id, verdict.reason);
      if (verdict.retry) {
        log.warn({ provider: order.provider, order: order.id, reason: verdict.reason }, 'a receipt has to wait');
        throw refuse('receiptPending', undefined, { retryAfter: 30 });
      }
      if (settled) return orderInfo(order);
      // the job may have called it expired long ago: the bank has said no in the end, so nobody waits for it any more
      await db.query(
        `UPDATE orders SET status = 'failed', waits_until = NULL
         WHERE id = $1 AND (status = 'created' OR (status = 'expired' AND waits_until > $2))`,
        [order.id, clock.now()],
      );
      // a declined payment is nobody's fault; a bill of somebody else is
      if (receipt.provider !== 'sandbox') await signal(db, session.playerId, 'receipt', verdict.reason, clock.now());
      throw refuse('receiptRefused', `The store does not confirm this receipt: ${verdict.reason}`);
    }
    const result = await this.settlement.paid(order.id, {
      transactionId: verdict.transactionId,
      environment: verdict.environment,
      receipt,
      by: session.playerId,
    });
    // whatever a mistake of ours holds up comes later by itself, but this never does. The phone says so and leaves the
    // payment open: Google gives its money back then, and for Apple a person has to look at it
    if (result.status === 'paid' && (await this.isInVain(result, order.offer)))
      throw refuse('receiptUsed', 'Paid for somebody who has it already, or who is not here any more');
    return result;
  }

  private async isInVain({ forPlayerId }: OrderInfo, offer: OfferDef): Promise<boolean> {
    return !forPlayerId || ownsAll((await this.players.read(this.base.db, forPlayerId)).state, offer);
  }

  /** A settled order keeps the note that says why its money went back. */
  private note(db: Queryable, orderId: string, text: string): Promise<unknown> {
    return db.query("UPDATE orders SET note = $2 WHERE id = $1 AND status NOT IN ('granted', 'refunded')", [
      orderId,
      text.slice(0, 200),
    ]);
  }
}
