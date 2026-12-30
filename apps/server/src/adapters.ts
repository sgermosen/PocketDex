/**
 * Doors to the outside world. The rest of the server only knows these interfaces; the implementations live in
 * src/integrity, src/store, src/atlas and src/mail and are put together in src/adapters-factory.ts.
 *
 *   src/integrity/index.ts  createIntegrityVerifier(config: ServerConfig): IntegrityVerifier
 *   src/store/index.ts      createStoreVerifiers(config: ServerConfig): StoreVerifier[]   (one per enabled provider)
 *   src/atlas/index.ts      createAtlasService(config: ServerConfig): AtlasService
 *   src/mail/index.ts       createMailer(config: ServerConfig): Mailer
 *
 * An adapter throws only when something is broken (network, configuration). "The answer is no" is a normal result.
 */
import type { IncomingHttpHeaders } from 'node:http';
import type {
  AtlasPack,
  AttestDeviceRequest,
  ConfirmOrderRequest,
  DevicePlatform,
  DeviceTrust,
  IntegrityProof,
  StoreProvider,
} from '@game/core';

// ---------------------------------------------------------------- genuine app on a genuine device

/** Key that a device registered with App Attest. publicKey is base64 of the DER encoded SPKI. */
export interface DeviceKey {
  keyId: string;
  publicKey: string;
  counter: number;
}

export interface KnownDevice extends Partial<DeviceKey> {
  platform: DevicePlatform;
}

export interface IntegrityVerifier {
  /** The challenge was already checked: known, fresh, unused and issued to this device. */
  register(input: AttestDeviceRequest & { deviceId: string }): Promise<{ trust: DeviceTrust; key?: DeviceKey }>;
  /**
   * requestHash = sha256(canonicalRequest(...)). A returned counter is stored by the caller, which refuses one that
   * did not grow. Dev proofs are base64url(HMAC-SHA256(config.integrity.devKey, requestHash)).
   */
  check(
    proof: IntegrityProof,
    requestHash: Buffer,
    device: KnownDevice,
  ): Promise<{ ok: boolean; reason?: string; counter?: number }>;
}

// ---------------------------------------------------------------- app stores

export type StoreReceipt = ConfirmOrderRequest['receipt'];

export interface ExpectedPurchase {
  /** Must be equal to appAccountToken / obfuscatedExternalAccountId in the receipt. */
  orderId: string;
  productId: string;
  priceCents: number;
}

export type StoreVerdict =
  | { ok: true; transactionId: string; environment: 'production' | 'sandbox'; purchasedAt: number }
  /** retry: nothing is wrong with the receipt, ask again later (store not reachable, payment pending). */
  | { ok: false; reason: string; retry?: boolean };

export interface StoreNotice {
  kind: 'refund' | 'purchase';
  transactionId: string;
  orderId?: string;
  /** Needed for 'purchase': without it the notice is not enough to grant anything. */
  productId?: string;
  environment?: 'production' | 'sandbox';
  /** A 'purchase' whose refund the store has taken back (Apple). Any other one is only a late or a repeated message. */
  again?: boolean;
  /** What finish() needs, when the message brings it along (Google): the phone may never come back with its own. */
  receipt?: StoreReceipt;
}

export interface StoreVerifier {
  provider: StoreProvider;
  verify(receipt: StoreReceipt, expected: ExpectedPurchase): Promise<StoreVerdict>;
  /**
   * Called after the content was granted, for example to acknowledge a Google purchase. May be repeated, also while the
   * phone or another call does the same: a purchase that somebody else has finished is no error.
   */
  finish?(receipt: StoreReceipt): Promise<void>;
  /** Server-to-server message. Throws when the sender cannot be verified; unknown message types give []. */
  notification?(request: { headers: IncomingHttpHeaders; body: unknown }): Promise<StoreNotice[]>;
  /** Refunds since a moment, for a daily job that repairs lost notifications. */
  refundsSince?(since: number): Promise<StoreNotice[]>;
}

// ---------------------------------------------------------------- maps and mail

export interface AtlasService {
  /** Region pack of one web-mercator tile at zoom 12. x and y are whole numbers from 0 to 4095. */
  pack(x: number, y: number): Promise<AtlasPack>;
}

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export interface Mailer {
  send(mail: Mail): Promise<void>;
}

export interface Adapters {
  integrity: IntegrityVerifier;
  stores: StoreVerifier[];
  atlas: AtlasService;
  mailer: Mailer;
}
