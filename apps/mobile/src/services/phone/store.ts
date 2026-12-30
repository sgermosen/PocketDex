/**
 * App Store and Google Play. The order number of our server travels inside the payment, the signed receipt goes back to
 * the server, and only when the server has delivered is the payment finished. Until then the store keeps it, so a phone
 * that dies in between loses nothing: unfinished payments are settled at the next start.
 */
import type { CreateOrderResponse, OfferId } from '@game/core';
import { storeProductId } from '@game/core';
import type { Purchase } from 'expo-iap';
import {
  ErrorCode,
  fetchProducts,
  finishTransaction,
  getAvailablePurchases,
  getPendingTransactionsIOS,
  initConnection,
  isUserCancelledError,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
} from 'expo-iap';
import { Platform } from 'react-native';
import type { PaidReceipt, StorePrice, StoreService } from '../../contracts/services.ts';
import { createListeners } from '../shared/listeners.ts';

type Outcome = Awaited<ReturnType<StoreService['buy']>>;
type PaidOrder = PaidReceipt & { orderId: string };

const ios = Platform.OS === 'ios';
/** The bank or a parent still has to agree. The money arrives later, or never. */
const WAITS: ReadonlySet<string> = new Set([ErrorCode.Pending, ErrorCode.DeferredPayment]);

/** Apple writes the number in capitals. */
function orderOf(purchase: Purchase): string | null {
  const id =
    'appAccountToken' in purchase
      ? purchase.appAccountToken
      : 'obfuscatedAccountIdAndroid' in purchase
        ? purchase.obfuscatedAccountIdAndroid
        : null;
  return id ? id.toLowerCase() : null;
}
function paidOrder(purchase: Purchase): PaidOrder | null {
  const orderId = orderOf(purchase);
  if (!orderId || purchase.purchaseState !== 'purchased' || !purchase.purchaseToken) return null;
  return {
    orderId,
    receipt: ios
      ? { provider: 'apple', jws: purchase.purchaseToken }
      : { provider: 'google', productId: purchase.productId, purchaseToken: purchase.purchaseToken },
    // everything can be bought again: what a family owns is written down on the server, not in the store
    finish: () => finishTransaction({ purchase, isConsumable: true }).then(() => undefined),
  };
}

export function createPhoneStore(): StoreService {
  const arrivals = createListeners<[]>();
  let waiting: { orderId: string; settle(outcome: Outcome): void } | null = null;
  let connection: Promise<void> | null = null;

  function hear(purchase: Purchase): void {
    const paid = paidOrder(purchase);
    const mine = waiting !== null && orderOf(purchase) === waiting.orderId;
    if (mine && paid) waiting?.settle({ status: 'paid', paid });
    else if (mine && purchase.purchaseState === 'pending') waiting?.settle({ status: 'pending' });
    // a payment that was allowed later, or in another session
    else if (paid) arrivals.emit();
  }
  function fail(error: unknown): void {
    const { code, message } = error as { code?: string; message?: string };
    if (isUserCancelledError(error)) waiting?.settle({ status: 'cancelled' });
    else if (code && WAITS.has(code)) waiting?.settle({ status: 'pending' });
    else waiting?.settle({ status: 'failed', message: message ?? code ?? 'The store did not say why' });
  }
  function connect(): Promise<void> {
    connection ??= initConnection()
      .then((ok) => {
        if (!ok) throw new Error('The store of this phone is not available');
        purchaseUpdatedListener(hear);
        purchaseErrorListener(fail);
      })
      .catch((error) => {
        connection = null;
        throw error;
      });
    return connection;
  }

  function pay({ orderId, productId }: CreateOrderResponse): Promise<Outcome> {
    waiting?.settle({ status: 'cancelled' });
    return new Promise((resolve) => {
      const own = {
        orderId: orderId.toLowerCase(),
        settle(outcome: Outcome) {
          if (waiting === own) waiting = null;
          resolve(outcome);
        },
      };
      waiting = own;
      requestPurchase({
        request: {
          apple: { sku: productId, appAccountToken: orderId, andDangerouslyFinishTransactionAutomatically: false },
          google: { skus: [productId], obfuscatedAccountId: orderId },
        },
        type: 'in-app',
      })
        // the answer comes here, as an event, or both ways: the first one counts
        .then((result) => [result ?? []].flat().forEach(hear))
        .catch(fail);
    });
  }

  return {
    provider: ios ? 'apple' : 'google',
    async prices(offers) {
      if (!offers.length) return {};
      await connect();
      const offerOf = new Map<string, OfferId>(offers.map((id) => [storeProductId(id), id]));
      const products = (await fetchProducts({ skus: [...offerOf.keys()], type: 'in-app' })) ?? [];
      const prices: Record<OfferId, StorePrice> = {};
      for (const product of products) {
        const offer = offerOf.get(product.id);
        // without a number the offer can still be bought: only the limit has nothing to say about it
        if (offer && product.displayPrice)
          prices[offer] = { text: product.displayPrice, amount: product.price ?? 0, currency: product.currency };
      }
      return prices;
    },
    async buy(order) {
      try {
        await connect();
        const products = (await fetchProducts({ skus: [order.productId], type: 'in-app' })) ?? [];
        if (!products.length)
          return { status: 'failed', before: true, message: `The store does not know ${order.productId}` };
        return await pay(order);
      } catch (error) {
        // pay() never rejects: only what comes before the sheet ends here
        return { status: 'failed', before: true, message: error instanceof Error ? error.message : String(error) };
      }
    },
    async unfinished() {
      await connect();
      const purchases = ios ? await getPendingTransactionsIOS() : await getAvailablePurchases();
      return purchases.map(paidOrder).filter((p): p is PaidOrder => p !== null);
    },
    onUnfinished: (listener) => arrivals.add(listener),
  };
}
