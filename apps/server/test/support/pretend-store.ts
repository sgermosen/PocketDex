/** A store of the tests. It keeps bills like Google does and gives the same answer to the same receipt. */
import { randomUUID } from 'node:crypto';
import type { ConfirmOrderRequest, CreateOrderResponse } from '@game/core';
import type { ExpectedPurchase, StoreNotice, StoreReceipt, StoreVerdict, StoreVerifier } from '../../src/adapters.ts';

interface Bill {
  orderId: string;
  productId: string;
  transactionId: string;
  pending: boolean;
}
type GoogleReceipt = Extract<ConfirmOrderRequest['receipt'], { provider: 'google' }>;

export class PretendStore implements StoreVerifier {
  readonly provider = 'google';
  private readonly bills = new Map<string, Bill>();
  /** Purchase tokens that were acknowledged. */
  readonly finished: string[] = [];
  refunds: StoreNotice[] = [];
  broken = false;
  checks = 0;

  /** Somebody pays in the store. */
  pay(
    { orderId, productId }: Pick<CreateOrderResponse, 'orderId' | 'productId'>,
    { pending = false } = {},
  ): GoogleReceipt {
    const purchaseToken = randomUUID();
    this.bills.set(purchaseToken, { orderId, productId, transactionId: `GPA.${randomUUID()}`, pending });
    return { provider: 'google', productId, purchaseToken };
  }

  /** Number of the bill, which only the store and the server know. */
  transactionOf(receipt: GoogleReceipt): string {
    return this.bills.get(receipt.purchaseToken)!.transactionId;
  }

  settle(receipt: GoogleReceipt): void {
    this.bills.get(receipt.purchaseToken)!.pending = false;
  }

  async verify(receipt: StoreReceipt, expected: ExpectedPurchase): Promise<StoreVerdict> {
    this.checks++;
    if (this.broken) throw new Error('connect ECONNREFUSED');
    const bill = receipt.provider === 'google' ? this.bills.get(receipt.purchaseToken) : undefined;
    if (!bill) return { ok: false, reason: 'unknown receipt' };
    if (bill.pending) return { ok: false, reason: 'payment is pending', retry: true };
    if (bill.orderId !== expected.orderId) return { ok: false, reason: 'receipt of another order' };
    if (bill.productId !== expected.productId) return { ok: false, reason: 'receipt of another product' };
    return { ok: true, transactionId: bill.transactionId, environment: 'production', purchasedAt: 0 };
  }

  async finish(receipt: StoreReceipt): Promise<void> {
    if (this.broken) throw new Error('connect ECONNREFUSED');
    if (receipt.provider === 'google') this.finished.push(receipt.purchaseToken);
  }

  async notification({ headers, body }: { headers: Record<string, unknown>; body: unknown }): Promise<StoreNotice[]> {
    if (headers.authorization !== 'Bearer from-the-store') throw new Error('wrong sender');
    return (body as { notices: StoreNotice[] }).notices;
  }

  async refundsSince(): Promise<StoreNotice[]> {
    return this.refunds;
  }
}
