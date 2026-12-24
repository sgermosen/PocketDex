/** Apple's side of a purchase: signs transactions and notifications, answers questions about them and its certificates. */
import type { KeyObject } from 'node:crypto';
import { createHash, generateKeyPairSync, sign, verify } from 'node:crypto';
import { derChildren, readDer } from '../../src/integrity/der.ts';
import type { Identity } from './certificates.ts';
import { der, issue, octets, oid, pem, sequence, time } from './certificates.ts';

const DAY = 24 * 60 * 60_000;
export const BUNDLE = 'org.example.walk';
export const APP_ID = 6_700_000_001;
export const STATUS_SERVICE = 'http://ocsp.example/status';

const present = der(0x05);
/** "Authority information access": where to ask whether a certificate is still good. */
const statusAddress = {
  oid: '1.3.6.1.5.5.7.1.1',
  value: sequence(sequence(oid('1.3.6.1.5.5.7.48.1'), der(0x86, Buffer.from(STATUS_SERVICE)))),
};
const life = { notBefore: Date.now() - 400 * DAY, notAfter: Date.now() + 400 * DAY };

export const root = issue({ ...life, name: 'Shop Root', ca: true, curve: 'P-384' });
export const authority = issue({
  ...life,
  name: 'Shop Authority',
  ca: true,
  curve: 'P-384',
  issuer: root,
  extensions: [{ oid: '1.2.840.113635.100.6.2.1', value: present }, statusAddress],
});
const LEAF_MARK = { oid: '1.2.840.113635.100.6.11.1', value: present };
export const signer = issue({
  ...life,
  name: 'Shop Signer',
  issuer: authority,
  extensions: [LEAF_MARK, statusAddress],
});
/** Signed by the same authority, but made for something else. */
export const otherPurpose = issue({ ...life, name: 'Something Else', issuer: authority, extensions: [statusAddress] });
/** Was good until a week ago. */
export const expired = issue({
  ...life,
  notAfter: Date.now() - 7 * DAY,
  name: 'Old Signer',
  issuer: authority,
  extensions: [LEAF_MARK, statusAddress],
});
export const rootPem = pem(root.certificate);

const base64url = (value: unknown): string => Buffer.from(JSON.stringify(value)).toString('base64url');

export function jws(payload: object, { by = signer, chain = [by, authority, root] as Identity[] } = {}): string {
  const header = { alg: 'ES256', x5c: chain.map((c) => c.certificate.toString('base64')) };
  const text = `${base64url(header)}.${base64url(payload)}`;
  const signature = sign('sha256', Buffer.from(text), { key: by.privateKey, dsaEncoding: 'ieee-p1363' });
  return `${text}.${signature.toString('base64url')}`;
}

export const transaction = (orderId: string, productId: string, change: object = {}): Record<string, unknown> => ({
  transactionId: '2000000123456789',
  originalTransactionId: '2000000123456789',
  bundleId: BUNDLE,
  productId,
  purchaseDate: Date.now() - 60_000,
  originalPurchaseDate: Date.now() - 60_000,
  quantity: 1,
  type: 'Consumable',
  inAppOwnershipType: 'PURCHASED',
  signedDate: Date.now() - 30_000,
  environment: 'Production',
  appAccountToken: orderId,
  storefront: 'ESP',
  price: 4990,
  currency: 'EUR',
  ...change,
});

export function notification(type: string, inner: string | undefined, change: object = {}): { signedPayload: string } {
  const data = {
    appAppleId: APP_ID,
    bundleId: BUNDLE,
    bundleVersion: '1',
    environment: 'Production',
    ...(inner ? { signedTransactionInfo: inner } : {}),
    ...change,
  };
  const payload = { notificationType: type, notificationUUID: '7d9a', version: '2.0', signedDate: Date.now(), data };
  return { signedPayload: jws(payload) };
}

/** Certificate status service (OCSP). It repeats the question's certificate id and says what the test wants to hear. */
export function statusAnswer(question: Buffer, by: Identity, status: 'good' | 'revoked'): Buffer {
  const [body] = derChildren(readDer(question));
  const [list] = derChildren(body!);
  const [request] = derChildren(list!);
  const [certificateId] = derChildren(request!);
  const id = der(certificateId!.tag, certificateId!.body);
  const keyHash = createHash('sha1')
    .update(by.publicKey.export({ type: 'spki', format: 'der' }).subarray(-97))
    .digest();
  const verdict = status === 'good' ? der(0x80) : der(0xa1, time(Date.now() - DAY));
  const data = sequence(
    der(0xa2, octets(keyHash)),
    time(Date.now()),
    sequence(sequence(id, verdict, time(Date.now() - 60_000), der(0xa0, time(Date.now() + DAY)))),
  );
  const signature = der(0x03, Buffer.from([0]), sign('sha384', data, by.privateKey));
  // Apple's service sends its certificate along, and Apple's library cannot read an answer without one
  const basic = sequence(data, sequence(oid('1.2.840.10045.4.3.3')), signature, der(0xa0, sequence(by.certificate)));
  return sequence(der(0x0a, Buffer.from([0])), der(0xa0, sequence(oid('1.3.6.1.5.5.7.48.1.1'), octets(basic))));
}

/** App Store Server API. Accepts only requests signed with our key. */
export class FakeAppStoreApi {
  readonly key: { issuerId: string; keyId: string; privateKey: string };
  private readonly publicKey: KeyObject;
  readonly calls: Array<{ method: string; url: string; body?: unknown }> = [];
  /** Signed transactions by id, as "Production/2000…" or "Sandbox/2000…". */
  readonly transactions = new Map<string, string>();
  readonly history: string[] = [];
  /** Replaces every answer. */
  answer: (() => Response | Promise<Response>) | undefined;

  constructor() {
    const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    this.publicKey = pair.publicKey;
    const privateKey = pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
    this.key = { issuerId: '57246542-96fe-1a63-e053-0824d011072a', keyId: '2X9R4HXF34', privateKey };
  }

  readonly fetch = async (address: string, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(address);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    this.calls.push({ method: init.method ?? 'GET', url: address, ...(body ? { body } : {}) });
    if (this.answer) return this.answer();
    if (!this.isOurKey(new Headers(init.headers).get('authorization'))) return new Response('', { status: 401 });
    const environment = url.host.includes('sandbox') ? 'Sandbox' : 'Production';
    const id = /^\/inApps\/v1\/transactions\/(\d+)$/.exec(url.pathname)?.[1];
    if (id) {
      const signedTransactionInfo = this.transactions.get(`${environment}/${id}`);
      if (signedTransactionInfo) return Response.json({ signedTransactionInfo });
      return Response.json({ errorCode: 4040010, errorMessage: 'Transaction id not found.' }, { status: 404 });
    }
    if (url.pathname === '/inApps/v1/notifications/history' && environment === 'Production') {
      // two at a time, to see that all pages are read
      const from = Number(url.searchParams.get('paginationToken') ?? 0);
      const page = this.history.slice(from, from + 2).map((signedPayload) => ({ signedPayload, sendAttempts: [] }));
      const hasMore = from + 2 < this.history.length;
      return Response.json({
        notificationHistory: page,
        hasMore,
        ...(hasMore ? { paginationToken: String(from + 2) } : {}),
      });
    }
    return Response.json({ notificationHistory: [], hasMore: false });
  };

  private isOurKey(authorization: string | null): boolean {
    const [header = '', claims = '', signature = ''] = (authorization ?? '').replace('Bearer ', '').split('.');
    const read = (part: string): Record<string, unknown> => JSON.parse(Buffer.from(part, 'base64url').toString());
    const key = { key: this.publicKey, dsaEncoding: 'ieee-p1363' } as const;
    return (
      verify('sha256', Buffer.from(`${header}.${claims}`), key, Buffer.from(signature, 'base64url')) &&
      read(header).kid === this.key.keyId &&
      read(claims).bid === BUNDLE &&
      read(claims).iss === this.key.issuerId &&
      read(claims).aud === 'appstoreconnect-v1'
    );
  }
}
