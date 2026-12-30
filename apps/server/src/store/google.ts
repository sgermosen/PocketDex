/**
 * Google Play purchases. The phone sends only a purchase token; everything that counts is read from Google
 * (Android Publisher API v3). Refunds arrive as real-time developer notifications and in the list of voided purchases.
 * https://developer.android.com/google/play/billing/security
 */
import { createHash } from 'node:crypto';
import type { StoreNotice, StoreReceipt, StoreVerdict, StoreVerifier } from '../adapters.ts';
import type { Fetch, ServiceAccount } from '../integrity/google-api.ts';
import { createGoogleApi, GoogleApiError, reasonOf } from '../integrity/google-api.ts';
import { createOidcVerifier } from './oidc.ts';
import { later, refuse, sameId } from './verdicts.ts';

export interface GoogleStoreOptions {
  packageName: string;
  serviceAccount: ServiceAccount;
  /** Push subscription for real-time notifications. Without it they are refused. */
  pubsub?: { audience: string; serviceAccount: string };
  /**
   * Products that stay "owned" in Google Play and can be bought only once per Google account: they are acknowledged.
   * Everything else is consumed, so that a grown-up can buy the same thing for a second child; our server remembers
   * who owns what.
   */
  ownedProducts?: readonly string[];
}

/** Replaced in tests. */
export interface GoogleStoreTools {
  fetch?: Fetch;
  now?: () => number;
}

export interface GoogleStore extends StoreVerifier {
  provider: 'google';
  finish: NonNullable<StoreVerifier['finish']>;
  notification: NonNullable<StoreVerifier['notification']>;
  /** Refunds and chargebacks since a moment, at most 30 days back. For a daily job, in case a notification was lost. */
  refundsSince(since: number): Promise<StoreNotice[]>;
}

/** The parts of ProductPurchaseV2 that matter here. */
interface Purchase {
  orderId?: string;
  obfuscatedExternalAccountId?: string;
  purchaseCompletionTime?: string;
  acknowledgementState?: string;
  purchaseStateContext?: { purchaseState?: string };
  testPurchaseContext?: unknown;
  productLineItem?: Array<{
    productId?: string;
    productOfferDetails?: { quantity?: number; refundableQuantity?: number; consumptionState?: string };
  }>;
}
interface Voided {
  purchaseToken?: string;
  orderId?: string;
}
interface DeveloperNotification {
  packageName?: string;
  oneTimeProductNotification?: { notificationType?: number; purchaseToken?: string };
  voidedPurchaseNotification?: Voided & { productType?: number };
}

const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
const DAY = 24 * 60 * 60_000;
/** Google keeps the list for 30 days and refuses an earlier start. */
const VOIDED_WINDOW_MS = 30 * DAY - 60 * 60_000;
const ONE_TIME_PURCHASED = 1;
const ONE_TIME_PRODUCT = 2;

/** Google's order number, which families see on their receipt. Purchases without one (promotions) get a stable stand-in. */
const transactionOf = (orderId: string | undefined, purchaseToken: string): string =>
  orderId || `token-${createHash('sha256').update(purchaseToken).digest('hex').slice(0, 40)}`;

export function createGoogleStore(options: GoogleStoreOptions, tools: GoogleStoreTools = {}): GoogleStore {
  const now = tools.now ?? Date.now;
  const shared = { ...(tools.fetch ? { fetch: tools.fetch } : {}), now };
  const api = createGoogleApi({ account: options.serviceAccount, scope: SCOPE, ...shared });
  const checkSender = options.pubsub ? createOidcVerifier({ ...options.pubsub, ...shared }) : undefined;
  const app = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(options.packageName)}`;

  /** null when Google does not know the token. */
  async function read(purchaseToken: string): Promise<Purchase | null> {
    // half of an emoji fits into no address. Only somebody who invents tokens sends that
    if (/\p{Surrogate}/u.test(purchaseToken)) return null;
    const url = `${app}/purchases/productsv2/tokens/${encodeURIComponent(purchaseToken)}`;
    const { status, body } = await api.call('GET', url);
    if (status === 200) return body as Purchase;
    if (status === 400 || status === 404 || status === 410) return null;
    throw new GoogleApiError(`Google Play answered ${status}: ${reasonOf(body)}`, status);
  }

  function judge(purchase: Purchase, purchaseToken: string, orderId: string, productId: string): StoreVerdict {
    const state = purchase.purchaseStateContext?.purchaseState;
    if (state === 'PENDING') return later('payment is not finished yet');
    if (state !== 'PURCHASED') return refuse(state === 'CANCELLED' ? 'purchase was cancelled' : 'purchase is not paid');
    if (!sameId(purchase.obfuscatedExternalAccountId, orderId)) return refuse('receipt belongs to another order');
    const items = purchase.productLineItem ?? [];
    const [item] = items;
    if (items.length !== 1 || item?.productId !== productId) return refuse('receipt is for another product');
    const { quantity, refundableQuantity } = item.productOfferDetails ?? {};
    if ((quantity ?? 1) !== 1) return refuse('receipt has an unexpected quantity');
    if (refundableQuantity === 0) return refuse('purchase was refunded');
    return {
      ok: true,
      transactionId: transactionOf(purchase.orderId, purchaseToken),
      environment: purchase.testPurchaseContext ? 'sandbox' : 'production',
      purchasedAt: Date.parse(purchase.purchaseCompletionTime ?? '') || now(),
    };
  }

  const refundOf = (voided: Voided): StoreNotice[] =>
    voided.purchaseToken || voided.orderId
      ? [{ kind: 'refund', transactionId: transactionOf(voided.orderId, voided.purchaseToken ?? '') }]
      : [];

  /** The message names only the token. What it stands for has to be as good as a receipt from the phone. */
  async function purchaseNotice(purchaseToken: string): Promise<StoreNotice[]> {
    const purchase = await read(purchaseToken);
    const orderId = purchase?.obfuscatedExternalAccountId?.toLowerCase();
    const productId = purchase?.productLineItem?.[0]?.productId;
    if (!purchase || !orderId || !productId) return [];
    const verdict = judge(purchase, purchaseToken, orderId, productId);
    if (!verdict.ok) return [];
    const { transactionId, environment } = verdict;
    const receipt: StoreReceipt = { provider: 'google', productId, purchaseToken };
    return [{ kind: 'purchase', transactionId, orderId, productId, environment, receipt }];
  }

  return {
    provider: 'google',

    async verify(receipt, expected) {
      if (receipt.provider !== 'google') return refuse('receipt comes from another store');
      if (receipt.productId !== expected.productId) return refuse('receipt is for another product');
      try {
        const purchase = await read(receipt.purchaseToken);
        if (!purchase) return refuse('Google does not know this purchase');
        return judge(purchase, receipt.purchaseToken, expected.orderId, expected.productId);
      } catch (error) {
        if (error instanceof GoogleApiError) return later(error.message);
        throw error;
      }
    },

    async finish(receipt: StoreReceipt) {
      if (receipt.provider !== 'google') return;
      const { productId, purchaseToken } = receipt;
      const owned = options.ownedProducts?.includes(productId) ?? false;
      const isFinished = async (): Promise<boolean> => {
        const purchase = await read(purchaseToken);
        const item = purchase?.productLineItem?.find((i) => i.productId === productId);
        if (!purchase || !item) throw new Error('Google does not know this purchase');
        return owned
          ? purchase.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'
          : item.productOfferDetails?.consumptionState === 'CONSUMPTION_STATE_CONSUMED';
      };
      if (await isFinished()) return;
      const path = `purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}`;
      const { status, body } = await api.call('POST', `${app}/${path}:${owned ? 'acknowledge' : 'consume'}`, {});
      // The phone does the same after the delivery, and Google's message can arrive beside its receipt. Whoever is second
      // hears an error that looks like any other, so ask what became of the purchase
      if (status >= 300 && !(await isFinished()))
        throw new GoogleApiError(`Google did not finish the purchase: ${reasonOf(body)}`, status);
    },

    async notification({ headers, body }) {
      if (!checkSender) throw new Error('Google Play notifications are not configured (GOOGLE_PUBSUB_*)');
      await checkSender(headers.authorization);
      const data = (body as { message?: { data?: unknown } } | null)?.message?.data;
      if (typeof data !== 'string') throw new Error('Google Play notification without data');
      const notice = JSON.parse(Buffer.from(data, 'base64').toString('utf8')) as DeveloperNotification;
      if (notice.packageName !== options.packageName) throw new Error('Google Play notification for another app');
      const { voidedPurchaseNotification: voided, oneTimeProductNotification: oneTime } = notice;
      if (voided) return voided.productType === ONE_TIME_PRODUCT ? refundOf(voided) : [];
      if (oneTime?.notificationType === ONE_TIME_PURCHASED && oneTime.purchaseToken) {
        return purchaseNotice(oneTime.purchaseToken);
      }
      return [];
    },

    async refundsSince(since) {
      const startTime = Math.max(since, now() - VOIDED_WINDOW_MS);
      const out: StoreNotice[] = [];
      let page: string | undefined;
      do {
        const query = new URLSearchParams({ startTime: String(Math.round(startTime)), maxResults: '1000', type: '0' });
        if (page) query.set('token', page);
        const { status, body } = await api.call('GET', `${app}/purchases/voidedpurchases?${query}`);
        if (status !== 200) throw new GoogleApiError(`Google Play answered ${status}: ${reasonOf(body)}`, status);
        const reply = body as { voidedPurchases?: Voided[]; tokenPagination?: { nextPageToken?: string } };
        out.push(...(reply.voidedPurchases ?? []).flatMap(refundOf));
        page = reply.tokenPagination?.nextPageToken;
      } while (page);
      return out;
    },
  };
}
