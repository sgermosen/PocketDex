import { createHash, X509Certificate } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AppleStoreOptions, AppleStoreTools } from '../../src/store/apple.ts';
import { createAppleStore } from '../../src/store/apple.ts';
import { APPLE_ROOTS } from '../../src/store/apple-roots.ts';
import { issue } from './certificates.ts';
import {
  APP_ID,
  authority,
  BUNDLE,
  expired,
  FakeAppStoreApi,
  jws,
  notification,
  otherPurpose,
  root,
  rootPem,
  STATUS_SERVICE,
  signer,
  statusAnswer,
  transaction,
} from './fake-app-store.ts';

const ORDER = '0b9f3d0e-52a7-4a3e-8f7c-3f0f3b1c2d4e';
const PRODUCT = 'shop.stars.small';
const expected = { orderId: ORDER, productId: PRODUCT, priceCents: 499 };

const store = (options: Partial<AppleStoreOptions> = {}, tools: AppleStoreTools = {}) =>
  createAppleStore(
    { bundleId: BUNDLE, appId: APP_ID, storeEnvironments: ['production', 'sandbox'], ...options },
    { roots: [rootPem], onlineChecks: false, ...tools },
  );
const receipt = (change = {}, by?: Parameters<typeof jws>[1]) =>
  ({ provider: 'apple', jws: jws(transaction(ORDER, PRODUCT, change), by) }) as const;

describe('App Store receipts', () => {
  it('are accepted when Apple signed exactly this order', async () => {
    const purchaseDate = Date.now() - 90_000;
    expect(await store().verify(receipt({ purchaseDate }), expected)).toEqual({
      ok: true,
      transactionId: '2000000123456789',
      environment: 'production',
      purchasedAt: purchaseDate,
    });
    // Apple writes the order id in small letters, phones like capitals
    expect((await store().verify(receipt({ appAccountToken: ORDER.toUpperCase() }), expected)).ok).toBe(true);
  });

  it('of the sandbox are accepted where that is allowed, for App Review', async () => {
    const sandbox = receipt({ environment: 'Sandbox' });
    expect(await store().verify(sandbox, expected)).toMatchObject({ ok: true, environment: 'sandbox' });
    expect(await store({ storeEnvironments: ['production'] }).verify(sandbox, expected)).toEqual({
      ok: false,
      reason: 'receipt comes from another App Store environment',
    });
  });

  const refusals: Array<[what: string, reason: string, change: object]> = [
    ['another order', 'receipt belongs to another order', { appAccountToken: '11111111-2222-3333-4444-555555555555' }],
    ['no order', 'receipt belongs to another order', { appAccountToken: undefined }],
    ['another product', 'receipt is for another product', { productId: 'shop.stars.huge' }],
    ['another app', 'receipt belongs to another app', { bundleId: 'org.example.other' }],
    ['a subscription', 'receipt is not for a single purchase', { type: 'Auto-Renewable Subscription' }],
    ['a family member', 'item was not bought by this account', { inAppOwnershipType: 'FAMILY_SHARED' }],
    ['three pieces', 'receipt has an unexpected quantity', { quantity: 3 }],
    ['money that went back', 'purchase was refunded', { revocationDate: Date.now(), revocationReason: 0 }],
    ['no transaction id', 'receipt is not complete', { transactionId: undefined }],
    ['no date', 'receipt is not complete', { purchaseDate: undefined }],
    ['a purchase made in Xcode', 'receipt comes from another App Store environment', { environment: 'Xcode' }],
  ];
  it.each(refusals)('are refused with %s', async (_, reason, change) => {
    expect(await store().verify(receipt(change), expected)).toEqual({ ok: false, reason });
  });

  it('are refused when anybody else signed them', async () => {
    const life = { notBefore: Date.now() - 1000, notAfter: Date.now() + 1e9 };
    const extensions = [{ oid: '1.2.840.113635.100.6.11.1', value: Buffer.from([5, 0]) }];
    const stranger = issue({ ...life, name: 'Shop Signer', extensions });
    const good = receipt().jws;
    const [head, , tail] = good.split('.');
    const richer = Buffer.from(JSON.stringify(transaction(ORDER, 'shop.stars.huge'))).toString('base64url');
    const unsigned = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${good.split('.')[1]}.`;
    const forged = {
      'a changed text': `${head}.${richer}.${tail}`,
      'a stranger with the names of Apple': jws(transaction(ORDER, PRODUCT), {
        by: stranger,
        chain: [stranger, authority, root],
      }),
      'a stranger behind the certificate of Apple': jws(transaction(ORDER, PRODUCT), {
        by: stranger,
        chain: [signer, authority, root],
      }),
      'a certificate for something else': jws(transaction(ORDER, PRODUCT), { by: otherPurpose }),
      'a short chain': jws(transaction(ORDER, PRODUCT), { chain: [signer, authority] }),
      'no signature': unsigned,
      rubbish: 'rubbish',
      nothing: '',
    };
    for (const [what, text] of Object.entries(forged)) {
      const verdict = await store().verify({ provider: 'apple', jws: text }, expected);
      expect(verdict, what).toEqual({ ok: false, reason: 'receipt is not signed by Apple' });
    }
    // our own test chain means nothing to the real roots
    const real = createAppleStore({ bundleId: BUNDLE, appId: APP_ID, storeEnvironments: ['production'] });
    expect(await real.verify(receipt(), expected)).toEqual({ ok: false, reason: 'receipt is not signed by Apple' });
    expect((await store().verify({ provider: 'sandbox', decision: 'approve' }, expected)).ok).toBe(false);
  });

  it('need a complete configuration', () => {
    expect(() => store({ storeEnvironments: [] })).toThrow('APPLE_STORE_ENVS');
    expect(() => createAppleStore({ bundleId: BUNDLE, storeEnvironments: ['production'] })).toThrow('APPLE_APP_ID');
    createAppleStore({ bundleId: BUNDLE, storeEnvironments: ['sandbox'] });
  });
});

describe('the certificates behind a receipt', () => {
  afterEach(() => vi.unstubAllGlobals());
  /** The library of Apple asks the status service with the global fetch. */
  const service = (answer: (question: Buffer) => Response | Promise<Response>): string[] => {
    const asked: string[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      asked.push(url);
      return answer(init.body as Buffer);
    });
    return asked;
  };
  /** The authority answers for its signers, the root for the authority. */
  const honest = (status: 'good' | 'revoked') => {
    let turn = 0;
    return (question: Buffer): Response =>
      new Response(Uint8Array.from(statusAnswer(question, turn++ % 2 ? root : authority, status)));
  };
  const later = { ok: false, reason: 'Apple does not confirm its certificate right now', retry: true };

  it('are confirmed by Apple once, not for every purchase', async () => {
    const asked = service(honest('good'));
    const shop = store({}, { onlineChecks: true });
    expect((await shop.verify(receipt(), expected)).ok).toBe(true);
    expect(asked).toEqual([STATUS_SERVICE, STATUS_SERVICE]);
    expect((await shop.verify(receipt(), expected)).ok).toBe(true);
    expect(asked).toHaveLength(2);
  });

  it('may be unclear for a while: then the phone asks again later', async () => {
    const unclear = {
      'nobody answers': () => Promise.reject(new TypeError('fetch failed')),
      'the service has a problem': () => new Response('', { status: 503 }),
      'the service says: try later': () => new Response(Uint8Array.from([0x30, 0x03, 0x0a, 0x01, 0x03])),
      'the certificate was withdrawn': honest('revoked'),
    };
    for (const [what, answer] of Object.entries(unclear)) {
      service(answer);
      expect(await store({}, { onlineChecks: true }).verify(receipt(), expected), what).toEqual(later);
    }
    service(honest('good'));
    const old = receipt({ signedDate: Date.now() - 10 * 24 * 60 * 60_000 }, { by: expired });
    expect(await store({}, { onlineChecks: true }).verify(old, expected)).toEqual(later);
  });

  it('are not asked about forged receipts', async () => {
    const asked = service(honest('good'));
    const verdict = await store({}, { onlineChecks: true }).verify(
      { provider: 'apple', jws: `${receipt().jws}x` },
      expected,
    );
    expect(verdict).toEqual({ ok: false, reason: 'receipt is not signed by Apple' });
    expect(asked).toEqual([]);
  });
});

describe('looking purchases up at Apple', () => {
  const id = '2000000123456789';

  it('shows a refund that is newer than the receipt', async () => {
    const apple = new FakeAppStoreApi();
    const shop = store({ api: apple.key }, { fetch: apple.fetch });
    apple.transactions.set(`Production/${id}`, jws(transaction(ORDER, PRODUCT)));
    expect((await shop.verify(receipt(), expected)).ok).toBe(true);
    expect(apple.calls).toEqual([
      { method: 'GET', url: `https://api.storekit.apple.com/inApps/v1/transactions/${id}` },
    ]);
    apple.transactions.set(`Production/${id}`, jws(transaction(ORDER, PRODUCT, { revocationDate: Date.now() })));
    expect(await shop.verify(receipt(), expected)).toEqual({ ok: false, reason: 'purchase was refunded' });
  });

  it('never stands in the way of a paid order', async () => {
    const apple = new FakeAppStoreApi();
    const shop = store({ api: apple.key }, { fetch: apple.fetch });
    const problems = [
      () => new Response('', { status: 500 }),
      () => Response.json({ surprise: true }),
      () => Response.json({ signedTransactionInfo: 'rubbish' }),
      () => Promise.reject(new TypeError('fetch failed')),
    ];
    for (const answer of [undefined, ...problems]) {
      apple.answer = answer;
      expect((await shop.verify(receipt(), expected)).ok).toBe(true);
    }
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      apple.answer = () => new Promise(() => {});
      const verdict = shop.verify(receipt(), expected);
      await vi.waitFor(() => expect(vi.getTimerCount()).toBe(1));
      await vi.advanceTimersByTimeAsync(4_000);
      expect((await verdict).ok).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers questions of the support team', async () => {
    const apple = new FakeAppStoreApi();
    const shop = store({ api: apple.key }, { fetch: apple.fetch });
    expect(await shop.lookUp(id)).toBeNull();
    const revocationDate = Date.now();
    const found = transaction(ORDER.toUpperCase(), PRODUCT, { environment: 'Sandbox', revocationDate });
    apple.transactions.set(`Sandbox/${id}`, jws(found));
    expect(await shop.lookUp(id)).toEqual({
      transactionId: id,
      orderId: ORDER,
      productId: PRODUCT,
      environment: 'sandbox',
      purchasedAt: found.purchaseDate,
      revokedAt: revocationDate,
    });
    await expect(store().lookUp(id)).rejects.toThrow('APPLE_API_');
  });

  it('finds refunds whose message was lost, but not those that Apple took back', async () => {
    const apple = new FakeAppStoreApi();
    const since = Date.now() - 3 * 24 * 60 * 60_000;
    const refunded = (n: number) =>
      transaction(ORDER, PRODUCT, { transactionId: String(n), revocationDate: Date.now() });
    for (const n of [101, 102, 103]) {
      apple.history.push(notification('REFUND', jws(refunded(n))).signedPayload);
      apple.transactions.set(`Production/${n}`, jws(refunded(n)));
    }
    apple.transactions.set('Production/102', jws(transaction(ORDER, PRODUCT, { transactionId: '102' })));
    const shop = store({ api: apple.key }, { fetch: apple.fetch });
    expect((await shop.refundsSince!(since)).map((n) => [n.kind, n.transactionId])).toEqual([
      ['refund', '101'],
      ['refund', '103'],
    ]);
    expect(apple.calls[0]!.body).toMatchObject({ startDate: since, notificationType: 'REFUND' });
    expect(store().refundsSince).toBeUndefined();
  });
});

describe('App Store notifications', () => {
  const send = (body: unknown, shop = store()) => shop.notification({ headers: {}, body });
  const inner = (change = {}) => jws(transaction(ORDER.toUpperCase(), PRODUCT, change));
  const notice = {
    transactionId: '2000000123456789',
    orderId: ORDER,
    productId: PRODUCT,
    environment: 'production',
  };

  it('take content back and give it again', async () => {
    const revoked = inner({ revocationDate: Date.now(), revocationReason: 1 });
    expect(await send(notification('REFUND', revoked))).toEqual([{ kind: 'refund', ...notice }]);
    expect(await send(notification('REVOKE', revoked))).toEqual([{ kind: 'refund', ...notice }]);
    // the only message that brings back what was refunded: the one about the payment may come late, or twice
    expect(await send(notification('REFUND_REVERSED', inner()))).toEqual([
      { kind: 'purchase', ...notice, again: true },
    ]);
    expect(await send(notification('ONE_TIME_CHARGE', inner()))).toEqual([{ kind: 'purchase', ...notice }]);
    // a late message about a payment that went back in the meantime
    expect(await send(notification('ONE_TIME_CHARGE', revoked))).toEqual([]);
  });

  it('about a refund that Apple has taken back in the meantime cost nobody anything', async () => {
    const apple = new FakeAppStoreApi();
    const shop = store({ api: apple.key }, { fetch: apple.fetch });
    const late = notification('REFUND', inner({ revocationDate: Date.now() }));
    const known = `Production/${notice.transactionId}`;
    apple.transactions.set(known, inner());
    expect(await send(late, shop)).toEqual([]);
    // it counts when Apple still says so, does not know it, or does not say anything
    apple.transactions.set(known, inner({ revocationDate: Date.now() }));
    expect(await send(late, shop)).toEqual([{ kind: 'refund', ...notice }]);
    apple.transactions.delete(known);
    expect(await send(late, shop)).toHaveLength(1);
    apple.answer = () => Promise.reject(new TypeError('fetch failed'));
    expect(await send(late, shop)).toHaveLength(1);
  });

  it('about anything else change nothing', async () => {
    for (const type of ['TEST', 'REFUND_DECLINED', 'CONSUMPTION_REQUEST', 'DID_RENEW', 'SOMETHING_NEW']) {
      expect(await send(notification(type, type === 'TEST' ? undefined : inner())), type).toEqual([]);
    }
  });

  it('may come from the sandbox, which has no app id', async () => {
    const body = notification('REFUND', inner({ environment: 'Sandbox', revocationDate: Date.now() }), {
      environment: 'Sandbox',
      appAppleId: undefined,
    });
    // what a tester buys is not counted as money, also when only a message tells us about it
    expect(await send(body)).toEqual([{ kind: 'refund', ...notice, environment: 'sandbox' }]);
    await expect(send(body, store({ storeEnvironments: ['production'] }))).rejects.toThrow('refused');
  });

  it('are refused when they are not for us or not from Apple', async () => {
    const refused = [
      {},
      null,
      { signedPayload: 7 },
      { signedPayload: 'rubbish' },
      { signedPayload: `${notification('REFUND', inner()).signedPayload}x` },
      notification('REFUND', inner(), { bundleId: 'org.example.other' }),
      notification('REFUND', inner(), { appAppleId: 1 }),
      notification('REFUND', `${inner()}x`),
      notification('REFUND', inner({ bundleId: 'org.example.other' })),
    ];
    for (const body of refused) await expect(send(body)).rejects.toThrow('App Store notification');
  });
});

describe('the pinned App Store roots', () => {
  it.each(APPLE_ROOTS)('$name is the certificate of Apple, unchanged', ({ name, sha256, pem }) => {
    const certificate = new X509Certificate(pem);
    expect(createHash('sha256').update(certificate.raw).digest('hex')).toBe(sha256);
    expect(certificate.subject).toContain(`CN=${name}`);
    expect(certificate.subject).toContain('O=Apple Inc.');
    expect(certificate.ca && certificate.verify(certificate.publicKey)).toBe(true);
  });
});
