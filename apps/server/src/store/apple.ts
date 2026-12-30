/**
 * App Store purchases. The phone sends the transaction as a text signed by Apple (JWS); the signature, the app, the
 * order id inside and the product decide. Refunds arrive as App Store Server Notifications, version 2.
 * https://developer.apple.com/documentation/appstoreserverapi/jwstransactiondecodedpayload
 */
import type { JWSTransactionDecodedPayload } from '@apple/app-store-server-library';
import {
  InAppOwnershipType,
  NotificationTypeV2,
  SignedDataVerifier,
  Type,
  VerificationException,
  VerificationStatus,
} from '@apple/app-store-server-library';
import type { ExpectedPurchase, StoreNotice, StoreVerdict, StoreVerifier } from '../adapters.ts';
import type { Fetch } from '../integrity/google-api.ts';
import type { AppleApiKey, StoreEnvironment } from './apple-api.ts';
import { createAppleApi, ENVIRONMENT } from './apple-api.ts';
import { APPLE_ROOTS } from './apple-roots.ts';
import type { Refused } from './verdicts.ts';
import { later, refuse, sameId } from './verdicts.ts';

export interface AppleStoreOptions {
  bundleId: string;
  /** Numeric id of the app in App Store Connect; needed for production. */
  appId?: number;
  /** Accepted environments. App Review buys in the sandbox, with the same app that families get. */
  storeEnvironments: StoreEnvironment[];
  /** Key of the App Store Server API. With it, a purchase is also looked up, which shows refunds since it was signed. */
  api?: AppleApiKey;
}

/** Replaced in tests. */
export interface AppleStoreTools {
  /** PEM texts of other trusted roots. */
  roots?: string[];
  /** Ask Apple whether it still stands behind the certificates that signed a receipt. */
  onlineChecks?: boolean;
  /** For the App Store Server API. */
  fetch?: Fetch;
  now?: () => number;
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

const ONE_TIME: readonly unknown[] = [Type.CONSUMABLE, Type.NON_CONSUMABLE, Type.NON_RENEWING_SUBSCRIPTION];
/** Content must be taken back. */
const TAKE_BACK: readonly unknown[] = [NotificationTypeV2.REFUND, NotificationTypeV2.REVOKE];
/** Content must be there: a payment, or a refund that Apple took back. */
const GIVE: readonly unknown[] = [NotificationTypeV2.ONE_TIME_CHARGE, NotificationTypeV2.REFUND_REVERSED];
/** The text was signed by Apple, but for another environment (sandbox data carries no app id). */
const TRY_NEXT: readonly VerificationStatus[] = [
  VerificationStatus.INVALID_ENVIRONMENT,
  VerificationStatus.INVALID_APP_IDENTIFIER,
];
/** A grown-up is waiting in front of the shop. */
const LOOK_UP_PATIENCE_MS = 4_000;

/** The signature is good, but Apple's certificate service does not (or not now) stand behind the certificate. */
class Unconfirmed extends Error {}

const derOf = (pem: string): Buffer => Buffer.from(pem.replace(/-----[A-Z ]+-----|\s/g, ''), 'base64');

export function createAppleStore(options: AppleStoreOptions, tools: AppleStoreTools = {}): AppleStore {
  const { bundleId, appId, storeEnvironments } = options;
  if (!storeEnvironments.length) throw new Error('No App Store environment is accepted (APPLE_STORE_ENVS)');
  if (storeEnvironments.includes('production') && !appId) {
    throw new Error('The numeric App Store id of the app is needed to check production purchases (APPLE_APP_ID)');
  }
  const roots = (tools.roots ?? APPLE_ROOTS.map((r) => r.pem)).map(derOf);
  const verifiers = (online: boolean) =>
    new Map(storeEnvironments.map((e) => [e, new SignedDataVerifier(roots, online, ENVIRONMENT[e], bundleId, appId)]));
  const signature = verifiers(false);
  const certificates = tools.onlineChecks === false ? undefined : verifiers(true);
  const shared = { ...(tools.fetch ? { fetch: tools.fetch } : {}), ...(tools.now ? { now: tools.now } : {}) };
  const api = options.api ? createAppleApi({ bundleId, key: options.api, ...shared }) : undefined;

  /** Tries the accepted environments one after the other; the signed text itself says which one is right. */
  async function decode<T>(
    read: (verifier: SignedDataVerifier) => Promise<T>,
  ): Promise<{ value: T; environment: StoreEnvironment }> {
    let last: unknown;
    for (const [environment, verifier] of signature) {
      try {
        const value = await read(verifier);
        // asked separately, so that a hiccup of Apple's certificate service never looks like a forged receipt
        const online = certificates?.get(environment);
        if (online) await read(online).catch((cause: unknown) => Promise.reject(new Unconfirmed('', { cause })));
        return { value, environment };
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

  /** The transaction as Apple knows it now. */
  async function current(id: string, environment: StoreEnvironment): Promise<JWSTransactionDecodedPayload | null> {
    const jws = await api?.transaction(id, environment);
    return jws ? ((await signature.get(environment)?.verifyAndDecodeTransaction(jws)) ?? null) : null;
  }

  async function read(signedPayload: string): Promise<StoreNotice[]> {
    const { value: message, environment } = await decode((v) => v.verifyAndDecodeNotification(signedPayload));
    const type = message.notificationType;
    const kind = TAKE_BACK.includes(type) ? 'refund' : GIVE.includes(type) ? 'purchase' : undefined;
    const inner = message.data?.signedTransactionInfo;
    if (!kind || !inner) return [];
    const t = await signature.get(environment)?.verifyAndDecodeTransaction(inner);
    if (!t?.transactionId || (kind === 'purchase' && t.revocationDate !== undefined)) return [];
    return [
      {
        kind,
        transactionId: t.transactionId,
        environment,
        ...(t.appAccountToken ? { orderId: t.appAccountToken.toLowerCase() } : {}),
        ...(t.productId ? { productId: t.productId } : {}),
        ...(type === NotificationTypeV2.REFUND_REVERSED ? { again: true } : {}),
      },
    ];
  }

  /**
   * Apple repeats a message for three days when we do not answer, and by then it may have taken that refund back. Only a
   * clear answer counts: the job `refunds` asks once more about everything else.
   */
  async function outdated({ kind, transactionId, environment }: StoreNotice): Promise<boolean> {
    if (kind !== 'refund' || !environment) return false;
    const now = await within(LOOK_UP_PATIENCE_MS, current(transactionId, environment));
    return !!now && now.revocationDate === undefined;
  }

  async function refundsSince(since: number): Promise<StoreNotice[]> {
    const refunds = new Map<string, StoreNotice>();
    for (const environment of storeEnvironments) {
      for (const signed of (await api?.refunds(since, environment)) ?? []) {
        for (const notice of await read(signed)) {
          // Apple may have taken the refund back since then; that must not cost the family its content again
          const now = await current(notice.transactionId, environment);
          if (now?.revocationDate !== undefined) refunds.set(notice.transactionId, notice);
        }
      }
    }
    return [...refunds.values()];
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
        const fresh = await within(LOOK_UP_PATIENCE_MS, current(transactionId, environment));
        if (fresh?.revocationDate !== undefined) return refuse('purchase was refunded');
        return { ok: true, transactionId, environment, purchasedAt: transaction.purchaseDate ?? 0 };
      } catch (error) {
        return explain(error);
      }
    },

    async notification({ body }): Promise<StoreNotice[]> {
      const signed = (body as { signedPayload?: unknown } | null)?.signedPayload;
      if (typeof signed !== 'string') throw new Error('App Store notification without signedPayload');
      try {
        const notices = await read(signed);
        const old = await Promise.all(notices.map(outdated));
        return notices.filter((_, i) => !old[i]);
      } catch (error) {
        throw new Error(`App Store notification refused: ${explain(error).reason}`, { cause: error });
      }
    },

    ...(api ? { refundsSince } : {}),

    async lookUp(transactionId) {
      if (!api) throw new Error('Looking up purchases needs the App Store Server API key (APPLE_API_*)');
      for (const environment of storeEnvironments) {
        const t = await current(transactionId, environment);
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

/** null when the work fails or takes too long. */
async function within<T>(ms: number, work: Promise<T>): Promise<T | null> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(resolve, ms, null);
  });
  return Promise.race([work.catch(() => null), late]).finally(() => clearTimeout(timer));
}

function explain(error: unknown): Refused {
  if (error instanceof Unconfirmed) return later('Apple does not confirm its certificate right now');
  if (error instanceof VerificationException) {
    switch (error.status) {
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
