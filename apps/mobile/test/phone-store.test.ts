/**
 * The door to App Store and Google Play. What matters is the money: the number of our order travels with every payment, nothing is finished
 * before our server has delivered, a payment that nobody waits for is told, and only a failure before the sheet opened may say "nothing was paid".
 */
import { content } from '@game/content';
import type { CreateOrderResponse } from '@game/core';
import { storeProductId } from '@game/core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const phone = vi.hoisted(() => ({
  os: 'ios',
  bought: undefined as ((purchase: object) => void) | undefined,
  refused: undefined as ((error: object) => void) | undefined,
  library: {
    initConnection: vi.fn(),
    fetchProducts: vi.fn(),
    requestPurchase: vi.fn(),
    finishTransaction: vi.fn(),
    getAvailablePurchases: vi.fn(),
    getPendingTransactionsIOS: vi.fn(),
  },
}));
vi.mock('react-native', () => ({
  Platform: {
    get OS() {
      return phone.os;
    },
  },
}));
vi.mock('expo-iap', () => ({
  ...phone.library,
  ErrorCode: { UserCancelled: 'user-cancelled', Pending: 'pending', DeferredPayment: 'deferred-payment' },
  isUserCancelledError: (error: { code?: string }) => error.code === 'user-cancelled',
  purchaseUpdatedListener: (hear: (purchase: object) => void) => {
    phone.bought = hear;
  },
  purchaseErrorListener: (hear: (error: object) => void) => {
    phone.refused = hear;
  },
}));

const [offer, other] = content.offers.filter(({ price }) => price.currency === 'real').map(({ id }) => id) as [
  string,
  string,
];
const ORDER: CreateOrderResponse = {
  orderId: '0b7c9a52-6f5e-4d0f-9a4e-0c8b1f1f7a11',
  productId: storeProductId(offer),
  provider: 'apple',
};
/** What the libraries of the phones hand over. Apple writes the number in capitals. */
const apple = (more: object = {}) => ({
  productId: ORDER.productId,
  appAccountToken: ORDER.orderId.toUpperCase(),
  purchaseState: 'purchased',
  purchaseToken: 'signed-by-apple',
  ...more,
});
const google = (more: object = {}) => ({
  productId: ORDER.productId,
  obfuscatedAccountIdAndroid: ORDER.orderId,
  purchaseState: 'purchased',
  purchaseToken: 'token-of-google',
  ...more,
});

/** Every phone begins without a connection. */
async function openStore(os: 'ios' | 'android') {
  phone.os = os;
  vi.resetModules();
  const { createPhoneStore } = await import('../src/services/phone/store.ts');
  return createPhoneStore();
}
/** Until the sheet for paying lies on the screen. */
const sheetIsOpen = (): Promise<void> => vi.waitFor(() => expect(phone.library.requestPurchase).toHaveBeenCalled());

beforeEach(() => {
  vi.resetAllMocks();
  phone.bought = undefined;
  phone.refused = undefined;
  phone.library.initConnection.mockResolvedValue(true);
  phone.library.fetchProducts.mockResolvedValue([
    { id: ORDER.productId, displayPrice: '4,99 €', price: 4.99, currency: 'EUR' },
  ]);
  // the sheet stays open until somebody decides
  phone.library.requestPurchase.mockReturnValue(new Promise(() => undefined));
  phone.library.finishTransaction.mockResolvedValue(undefined);
});

describe('paying', () => {
  it.each([
    ['ios', apple(), { provider: 'apple', jws: 'signed-by-apple' }],
    ['android', google(), { provider: 'google', productId: ORDER.productId, purchaseToken: 'token-of-google' }],
  ] as const)('carries the number of our order and finishes nothing by itself, %s', async (os, purchase, receipt) => {
    const store = await openStore(os);
    const paying = store.buy(ORDER);
    await sheetIsOpen();
    const [{ request }] = phone.library.requestPurchase.mock.calls[0] as [{ request: Record<string, object> }];
    expect(request.apple).toEqual({
      sku: ORDER.productId,
      appAccountToken: ORDER.orderId,
      andDangerouslyFinishTransactionAutomatically: false,
    });
    expect(request.google).toEqual({ skus: [ORDER.productId], obfuscatedAccountId: ORDER.orderId });

    phone.bought?.(purchase);
    const result = await paying;
    expect(result).toMatchObject({ status: 'paid', paid: { receipt } });
    // our server has not delivered yet: until then the store has to remember this payment
    expect(phone.library.finishTransaction).not.toHaveBeenCalled();
    if (result.status === 'paid') await result.paid.finish();
    expect(phone.library.finishTransaction).toHaveBeenCalledExactlyOnceWith({ purchase, isConsumable: true });
  });

  it('counts an answer once that comes as an event and as a result', async () => {
    const store = await openStore('ios');
    const heard = vi.fn();
    store.onUnfinished(heard);
    let answer = (_: object[]): void => undefined;
    phone.library.requestPurchase.mockReturnValue(
      new Promise((done) => {
        answer = done;
      }),
    );
    const paying = store.buy(ORDER);
    await sheetIsOpen();
    phone.bought?.(apple());
    await expect(paying).resolves.toMatchObject({ status: 'paid' });
    answer([apple()]);
    // the second one is told like a payment from outside: the order is settled already, and settling twice delivers once
    await vi.waitFor(() => expect(heard).toHaveBeenCalledOnce());
  });

  it('waits when the bank or a parent still has to agree, and says it when the money has come', async () => {
    const store = await openStore('android');
    const heard = vi.fn();
    store.onUnfinished(heard);
    const paying = store.buy(ORDER);
    await sheetIsOpen();
    phone.bought?.(google({ purchaseState: 'pending' }));
    await expect(paying).resolves.toEqual({ status: 'pending' });
    expect(heard).not.toHaveBeenCalled();
    phone.bought?.(google());
    expect(heard).toHaveBeenCalledOnce();
  });

  it.each(['pending', 'deferred-payment'])('takes the refusal "%s" as a yes that is still to come', async (code) => {
    const store = await openStore('ios');
    const paying = store.buy(ORDER);
    await sheetIsOpen();
    phone.refused?.({ code });
    await expect(paying).resolves.toEqual({ status: 'pending' });
  });

  it('says nothing when somebody closes the sheet', async () => {
    const store = await openStore('ios');
    const paying = store.buy(ORDER);
    await sheetIsOpen();
    phone.refused?.({ code: 'user-cancelled' });
    await expect(paying).resolves.toEqual({ status: 'cancelled' });
  });

  it('does not take the payment of another order for this one', async () => {
    const store = await openStore('ios');
    const heard = vi.fn();
    store.onUnfinished(heard);
    let settled = false;
    const paying = store.buy(ORDER).finally(() => {
      settled = true;
    });
    await sheetIsOpen();
    phone.bought?.(apple({ appAccountToken: 'F2D0C1B4-0000-4000-8000-000000000001' }));
    expect(heard).toHaveBeenCalledOnce();
    // somebody who has bought without us: our server would know nothing about it
    phone.bought?.(apple({ appAccountToken: null }));
    await Promise.resolve();
    expect(settled).toBe(false);
    expect(heard).toHaveBeenCalledOnce();
    phone.bought?.(apple());
    await expect(paying).resolves.toMatchObject({ status: 'paid' });
  });
});

describe('when something fails', () => {
  it('knows that nothing was paid as long as the sheet was not open', async () => {
    const store = await openStore('ios');
    phone.library.initConnection.mockResolvedValueOnce(false);
    await expect(store.buy(ORDER)).resolves.toMatchObject({ status: 'failed', before: true });
    phone.library.initConnection.mockRejectedValueOnce(new Error('no store on this phone'));
    await expect(store.buy(ORDER)).resolves.toEqual({
      status: 'failed',
      before: true,
      message: 'no store on this phone',
    });
    phone.library.fetchProducts.mockResolvedValueOnce([]);
    await expect(store.buy(ORDER)).resolves.toMatchObject({ status: 'failed', before: true });
    phone.library.fetchProducts.mockRejectedValueOnce(new Error('no network'));
    await expect(store.buy(ORDER)).resolves.toEqual({ status: 'failed', before: true, message: 'no network' });
    expect(phone.library.requestPurchase).not.toHaveBeenCalled();
  });

  it('promises nothing any more once the sheet was open', async () => {
    const store = await openStore('android');
    const paying = store.buy(ORDER);
    await sheetIsOpen();
    phone.refused?.({ code: 'network-error', message: 'The line broke' });
    const result = await paying;
    expect(result).toEqual({ status: 'failed', message: 'The line broke' });
    phone.library.requestPurchase.mockReset().mockRejectedValueOnce({ code: 'service-error' });
    await expect(store.buy(ORDER)).resolves.toEqual({ status: 'failed', message: 'service-error' });
  });

  it('tries the connection again the next time', async () => {
    const store = await openStore('ios');
    phone.library.initConnection.mockRejectedValueOnce(new Error('asleep'));
    await expect(store.prices([offer])).rejects.toThrow('asleep');
    await expect(store.prices([offer])).resolves.toHaveProperty([offer]);
    await store.prices([offer]);
    expect(phone.library.initConnection).toHaveBeenCalledTimes(2);
  });
});

describe('what the store knows', () => {
  it('shows its own prices, and nothing for an offer that it does not have', async () => {
    const store = await openStore('ios');
    await expect(store.prices([offer, other])).resolves.toEqual({
      [offer]: { text: '4,99 €', amount: 4.99, currency: 'EUR' },
    });
    phone.library.fetchProducts.mockClear();
    await expect(store.prices([])).resolves.toEqual({});
    expect(phone.library.fetchProducts).not.toHaveBeenCalled();
  });

  it('finds every payment that was not finished, and only those that belong to an order of ours', async () => {
    const waiting = [
      apple(),
      apple({ appAccountToken: null }),
      apple({ purchaseState: 'pending' }),
      apple({ purchaseToken: null }),
    ];
    phone.library.getPendingTransactionsIOS.mockResolvedValue(waiting);
    const found = await (await openStore('ios')).unfinished();
    expect(found).toMatchObject([{ orderId: ORDER.orderId, receipt: { provider: 'apple', jws: 'signed-by-apple' } }]);

    phone.library.getAvailablePurchases.mockResolvedValue([google()]);
    const [left] = await (await openStore('android')).unfinished();
    expect(left).toMatchObject({ orderId: ORDER.orderId, receipt: { provider: 'google' } });
  });
});
