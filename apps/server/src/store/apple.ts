/**
 * App Store purchases. The phone sends the transaction as a text signed by Apple (JWS); the signature, the app, the
 * order id inside and the product decide. Refunds arrive as App Store Server Notifications, version 2.
 * https://developer.apple.com/documentation/appstoreserverapi/jwstransactiondecodedpayload
 */
import type { JWSTransactionDecodedPayload } from '@apple/app-store-server-library';
import {
  AppStoreServerAPIClient,
  Environment,
  InAppOwnershipType,
  NotificationTypeV2,
  SignedDataVerifier,
  Type,
  VerificationException,
  VerificationStatus,
} from '@apple/app-store-server-library';
import type { ExpectedPurchase, StoreNotice, StoreVerdict, StoreVerifier } from '../adapters.ts';
import { APPLE_ROOTS } from './apple-roots.ts';
import type { Refused } from './verdicts.ts';
import { later, refuse, sameId } from './verdicts.ts';

export type StoreEnvironment = 'production' | 'sandbox';

export interface AppleStoreOptions {
  bundleId: string;
  /** Numeric id of the app in App Store Connect; needed for production. */
  appId?: number;
  /** Accepted environments. App Review buys in the sandbox, with the same app that families get. */
  storeEnvironments: StoreEnvironment[];
  /** Key of the App Store Server API. With it, a purchase is also looked up, which shows refunds since it was signed. */
  api?: { issuerId: string; keyId: string; privateKey: string };
}

/** Replaced in tests. */
export interface AppleStoreTools {
  /** PEM texts of other trusted roots. */
  roots?: string[];
  /** Ask Apple whether its signing certificates were withdrawn, and use today's date for their validity. */
  onlineChecks?: boolean;
  /** Returns the transaction as signed by Apple now, or undefined when there is none. */
  lookUp?: (transactionId: string, environment: StoreEnvironment) => Promise<string | undefined>;
}

export interface AppleStore extends StoreVerifier {
  provider: 'apple';
  notification: NonNullable<StoreVerifier['notification']>;
  /** Current state of a transaction by its id, for support and repairs. Needs the App Store Server API key. */
  lookUp(transactionId: string): Promise<AppleTransaction | null>;
}

export interface AppleTransaction {
  transactionId: string;
  orderId?: string;
  productId: string;
  environment: StoreEnvironment;
  purchasedAt: number;
  revokedAt?: number;
}

const ENVIRONMENT = { production: Environment.PRODUCTION, sandbox: Environment.SANDBOX } as const;
const ONE_TIME: readonly unknown[] = [Type.CONSUMABLE, Type.NON_CONSUMABLE, Type.NON_RENEWING_SUBSCRIPTION];

/** Content must be taken back. */
const TAKE_BACK: readonly unknown[] = [NotificationTypeV2.REFUND, NotificationTypeV2.REVOKE];
/** Content must be there: a payment, or a refund that Apple took back. */
const GIVE: readonly unknown[] = [NotificationTypeV2.ONE_TIME_CHARGE, NotificationTypeV2.REFUND_REVERSED];

const derOf = (pem: string): Buffer => Buffer.from(pem.replace(/-----[A-Z ]+-----|\s/g, ''), 'base64');

/** The text was signed by Apple, but for another environment (sandbox data carries no app id). */
const TRY_NEXT: readonly VerificationStatus[] = [
  VerificationStatus.INVALID_ENVIRONMENT,
  VerificationStatus.INVALID_APP_IDENTIFIER,
];

export function createAppleStore(options: AppleStoreOptions, tools: AppleStoreTools = {}): AppleStore {
  if (!options.storeEnvironments.length) throw new Error('No App Store environment is accepted (APPLE_STORE_ENVS)');
  if (options.storeEnvironments.includes('production') && !options.appId) {
    throw new Error('The numeric App Store id of the app is needed to check production purchases (APPLE_APP_ID)');
  }
  const roots = (tools.roots ?? APPLE_ROOTS.map((r) => r.pem)).map(derOf);
  const verifiers = new Map(
    options.storeEnvironments.map((e) => [
      e,
      new SignedDataVerifier(roots, tools.onlineChecks ?? true, ENVIRONMENT[e], options.bundleId, options.appId),
    ]),
  );
  const lookUpSigned = tools.lookUp ?? (options.api ? createLookUp(options, options.api) : undefined);

  /** Tries the accepted environments one after the other; the signed text itself says which one is right. */
  async function decode<T>(
    read: (verifier: SignedDataVerifier) => Promise<T>,
  ): Promise<{ value: T; verifier: SignedDataVerifier; environment: StoreEnvironment }> {
    let last: unknown;
    for (const [environment, verifier] of verifiers) {
      try {
        return { value: await read(verifier), verifier, environment };
      } catch (error) {
        if (!(error instanceof VerificationException) || !TRY_NEXT.includes(error.status)) throw error;
        last = error;
      }
    }
    throw last;
  }

  /** What is wrong with a transaction whose signature is good, or null. */
  function problem(t: JWSTransactionDecodedPayload, expected: ExpectedPurchase): Refused | null {
    if (!sameId(t.appAccountToken, expected.orderId)) return refuse('receipt belongs to another order');
    if (t.productId !== expected.productId) return refuse('receipt is for another product');
    if (!ONE_TIME.includes(t.type)) return refuse('receipt is not for a single purchase');
    if (t.inAppOwnershipType !== InAppOwnershipType.PURCHASED) return refuse('item was not bought by this account');
    if ((t.quantity ?? 1) !== 1) return refuse('receipt has an unexpected quantity');
    if (t.revocationDate !== undefined) return refuse('purchase was refunded');
    if (!t.transactionId || !t.purchaseDate) return refuse('receipt is not complete');
    return null;
  }

  async function lookUpNow(id: string, environment: StoreEnvironment): Promise<JWSTransactionDecodedPayload | null> {
    const jws = await lookUpSigned?.(id, environment);
    const verifier = verifiers.get(environment);
    return jws && verifier ? verifier.verifyAndDecodeTransaction(jws) : null;
  }

  return {
    provider: 'apple',

    async verify(receipt, expected): Promise<StoreVerdict> {
      if (receipt.provider !== 'apple') return refuse('receipt comes from another store');
      try {
        const { value: transaction, environment } = await decode((v) => v.verifyAndDecodeTransaction(receipt.jws));
        const wrong = problem(transaction, expected);
        if (wrong) return wrong;
        const transactionId = transaction.transactionId ?? '';
        // the text from the phone may be older than a refund; a store that does not answer must not stop a paid order
        const fresh = await lookUpNow(transactionId, environment).catch(() => null);
        if (fresh?.revocationDate !== undefined) return refuse('purchase was refunded');
        const purchasedAt = transaction.purchaseDate ?? 0;
        return { ok: true, transactionId, environment, purchasedAt };
      } catch (error) {
        return explain(error);
      }
    },

    async notification({ body }): Promise<StoreNotice[]> {
      const signed = (body as { signedPayload?: unknown } | null)?.signedPayload;
      if (typeof signed !== 'string') throw new Error('App Store notification without signedPayload');
      const { value: message, verifier } = await decode((v) => v.verifyAndDecodeNotification(signed));
      const kind = TAKE_BACK.includes(message.notificationType)
        ? 'refund'
        : GIVE.includes(message.notificationType)
          ? 'purchase'
          : undefined;
      const inner = message.data?.signedTransactionInfo;
      if (!kind || !inner) return [];
      const t = await verifier.verifyAndDecodeTransaction(inner);
      if (!t.transactionId || (kind === 'purchase' && t.revocationDate !== undefined)) return [];
      return [
        {
          kind,
          transactionId: t.transactionId,
          ...(t.appAccountToken ? { orderId: t.appAccountToken.toLowerCase() } : {}),
          ...(t.productId ? { productId: t.productId } : {}),
        },
      ];
    },

    async lookUp(transactionId) {
      if (!lookUpSigned) throw new Error('Looking up purchases needs the App Store Server API key (APPLE_API_*)');
      for (const environment of options.storeEnvironments) {
        const t = await lookUpNow(transactionId, environment);
        if (!t?.transactionId || !t.productId) continue;
        return {
          transactionId: t.transactionId,
          ...(t.appAccountToken ? { orderId: t.appAccountToken.toLowerCase() } : {}),
          productId: t.productId,
          environment,
          purchasedAt: t.purchaseDate ?? 0,
          ...(t.revocationDate === undefined ? {} : { revokedAt: t.revocationDate }),
        };
      }
      return null;
    },
  };
}

function explain(error: unknown): Refused {
  if (error instanceof VerificationException) {
    switch (error.status) {
      case VerificationStatus.RETRYABLE_VERIFICATION_FAILURE:
        return later('Apple cannot be reached to check its certificates');
      case VerificationStatus.INVALID_APP_IDENTIFIER:
        return refuse('receipt belongs to another app');
      case VerificationStatus.INVALID_ENVIRONMENT:
        return refuse('receipt comes from another App Store environment');
      default:
        return refuse('receipt is not signed by Apple');
    }
  }
  return refuse('receipt cannot be read');
}

/** Transaction not found, or an id that this environment does not know. */
const UNKNOWN_TRANSACTION = [400, 404];

function createLookUp(options: AppleStoreOptions, api: NonNullable<AppleStoreOptions['api']>) {
  const clients = new Map(
    options.storeEnvironments.map((e) => [
      e,
      new AppStoreServerAPIClient(api.privateKey, api.keyId, api.issuerId, options.bundleId, ENVIRONMENT[e]),
    ]),
  );
  return async (transactionId: string, environment: StoreEnvironment): Promise<string | undefined> => {
    try {
      return (await clients.get(environment)?.getTransactionInfo(transactionId))?.signedTransactionInfo;
    } catch (error) {
      if (UNKNOWN_TRANSACTION.includes((error as { httpStatusCode?: number }).httpStatusCode ?? 0)) return undefined;
      throw error;
    }
  };
}
