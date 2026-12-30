import { beforeEach, describe, expect, it } from 'vitest';
import type { GoogleStoreOptions } from '../../src/store/google.ts';
import { createGoogleStore } from '../../src/store/google.ts';
import type { PlayPurchase } from './fake-google.ts';
import { FakeGoogle, PUSH, playPurchase, pushMessage, serviceAccount } from './fake-google.ts';

const PACKAGE = 'org.example.walk';
const APP = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${PACKAGE}`;
const ORDER = '0b9f3d0e-52a7-4a3e-8f7c-3f0f3b1c2d4e';
const PRODUCT = 'shop.stars.small';
const TOKEN = 'purchase/token+1';
const expected = { orderId: ORDER, productId: PRODUCT, priceCents: 499 };
const receipt = { provider: 'google', productId: PRODUCT, purchaseToken: TOKEN } as const;

let google: FakeGoogle;
beforeEach(() => {
  google = new FakeGoogle();
});
const store = (options: Partial<GoogleStoreOptions> = {}) =>
  createGoogleStore(
    { packageName: PACKAGE, serviceAccount, pubsub: PUSH, ...options },
    { fetch: google.fetch, now: () => google.now },
  );

const purchase = () => playPurchase({ orderId: ORDER, productId: PRODUCT });
const item = (p: PlayPurchase) => p.productLineItem[0]!;
/** Google knows this purchase, with changes. */
const known = (change: (p: PlayPurchase) => void = () => {}): void => {
  const p = purchase();
  change(p);
  google.answer = ({ method }) => (method === 'GET' ? Response.json(p) : Response.json({}));
};

describe('Google Play receipts', () => {
  it('are accepted when Google confirms exactly this order', async () => {
    known();
    expect(await store().verify(receipt, expected)).toEqual({
      ok: true,
      transactionId: 'GPA.3345-1234-5678-90123',
      environment: 'production',
      purchasedAt: Date.parse('2026-12-24T11:58:00.123Z'),
    });
    expect(google.calls).toEqual([
      { method: 'GET', url: `${APP}/purchases/productsv2/tokens/purchase%2Ftoken%2B1`, body: undefined },
    ]);
    expect(google.statements[0]!.scope).toBe('https://www.googleapis.com/auth/androidpublisher');
  });

  it('of testers are marked', async () => {
    known((p) => Object.assign(p, { testPurchaseContext: { fopType: 'TEST' } }));
    expect(await store().verify(receipt, expected)).toMatchObject({ ok: true, environment: 'sandbox' });
  });

  it('without an order number get a stable one that does not give the token away', async () => {
    known((p) => Object.assign(p, { orderId: undefined }));
    const [a, b] = [await store().verify(receipt, expected), await store().verify(receipt, expected)];
    expect(a).toEqual(b);
    expect(a.ok && a.transactionId).toMatch(/^token-[0-9a-f]{40}$/);
  });

  const refusals: Array<[what: string, reason: string, change: (p: PlayPurchase) => void]> = [
    ['another order', 'receipt belongs to another order', (p) => (p.obfuscatedExternalAccountId = 'somebody-else')],
    ['no order', 'receipt belongs to another order', (p) => (p.obfuscatedExternalAccountId = '')],
    ['another product', 'receipt is for another product', (p) => (item(p).productId = 'shop.stars.huge')],
    ['two products', 'receipt is for another product', (p) => p.productLineItem.push(item(p))],
    ['no product', 'receipt is for another product', (p) => p.productLineItem.pop()],
    ['three pieces', 'receipt has an unexpected quantity', (p) => (item(p).productOfferDetails.quantity = 3)],
    ['money that went back', 'purchase was refunded', (p) => (item(p).productOfferDetails.refundableQuantity = 0)],
    ['a cancelled payment', 'purchase was cancelled', (p) => (p.purchaseStateContext.purchaseState = 'CANCELLED')],
    [
      'an unknown state',
      'purchase is not paid',
      (p) => (p.purchaseStateContext.purchaseState = 'PURCHASE_STATE_UNSPECIFIED'),
    ],
  ];
  it.each(refusals)('are refused with %s', async (_, reason, change) => {
    known(change);
    expect(await store().verify(receipt, expected)).toEqual({ ok: false, reason });
  });

  it('are refused without asking when the phone names another product or store', async () => {
    known();
    const other = { ...receipt, productId: 'shop.stars.huge' };
    expect(await store().verify(other, expected)).toEqual({ ok: false, reason: 'receipt is for another product' });
    expect((await store().verify({ provider: 'sandbox', decision: 'approve' }, expected)).ok).toBe(false);
    expect(google.calls).toHaveLength(0);
  });

  it('are refused without asking when no address can carry them', async () => {
    known();
    const halfAnEmoji = { ...receipt, purchaseToken: 'purchase\ud83d' };
    expect(await store().verify(halfAnEmoji, expected)).toEqual({
      ok: false,
      reason: 'Google does not know this purchase',
    });
    expect(google.calls).toHaveLength(0);
  });

  it('are refused when Google does not know them', async () => {
    for (const status of [400, 404, 410]) {
      google.answer = () => Response.json({ error: { message: 'The purchase token is no longer valid.' } }, { status });
      expect(await store().verify(receipt, expected)).toEqual({
        ok: false,
        reason: 'Google does not know this purchase',
      });
    }
  });

  it('can wait: for a payment in cash, or for Google', async () => {
    known((p) => (p.purchaseStateContext.purchaseState = 'PENDING'));
    expect(await store().verify(receipt, expected)).toEqual({
      ok: false,
      reason: 'payment is not finished yet',
      retry: true,
    });
    for (const status of [403, 409, 429, 500, 503]) {
      google.answer = () => Response.json({ error: { message: 'no' } }, { status });
      expect(await store().verify(receipt, expected)).toMatchObject({ ok: false, retry: true });
    }
    google.answer = () => Promise.reject(new TypeError('fetch failed'));
    expect(await store().verify(receipt, expected)).toMatchObject({ ok: false, retry: true });
  });
});

describe('after the delivery', () => {
  const posts = () => google.calls.filter((c) => c.method === 'POST').map((c) => c.url.replace(APP, ''));

  it('a purchase is consumed, so that it can be bought again for a second child', async () => {
    known();
    await store().finish(receipt);
    expect(posts()).toEqual([`/purchases/products/${PRODUCT}/tokens/purchase%2Ftoken%2B1:consume`]);
  });

  it('things that Google Play remembers are only acknowledged', async () => {
    known();
    await store({ ownedProducts: [PRODUCT] }).finish(receipt);
    expect(posts()).toEqual([`/purchases/products/${PRODUCT}/tokens/purchase%2Ftoken%2B1:acknowledge`]);
  });

  it('repeating it does no harm', async () => {
    known((p) => (item(p).productOfferDetails.consumptionState = 'CONSUMPTION_STATE_CONSUMED'));
    await store().finish(receipt);
    known((p) => (p.acknowledgementState = 'ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED'));
    await store({ ownedProducts: [PRODUCT] }).finish(receipt);
    await store().finish({ provider: 'sandbox', decision: 'approve' });
    expect(posts()).toEqual([]);
  });

  it.each<[done: string, options: Partial<GoogleStoreOptions>]>([
    ['consumed', {}],
    ['acknowledged', { ownedProducts: [PRODUCT] }],
  ])('a purchase that the phone has %s in the same moment is no failure', async (_, options) => {
    google.purchases.set(TOKEN, purchase());
    google.answer = (call) => {
      // after our look at it, and just before we say the same
      if (call.method === 'POST') google.play(call);
      return google.play(call);
    };
    await store(options).finish(receipt);
    expect(google.calls.map((c) => c.method)).toEqual(['GET', 'POST', 'GET']);
  });

  it('a failure is an error, so that the server tries again', async () => {
    const p = purchase();
    google.answer = ({ method }) =>
      method === 'GET' ? Response.json(p) : Response.json({ error: { message: 'conflict' } }, { status: 409 });
    await expect(store().finish(receipt)).rejects.toThrow('conflict');
    google.answer = () => Response.json({}, { status: 404 });
    await expect(store().finish(receipt)).rejects.toThrow('does not know');
  });
});

describe('Google Play notifications', () => {
  const message = (content: object) => pushMessage(PACKAGE, content);
  const send = (content: object, authorization = google.pushToken(), shop = store()) =>
    shop.notification({ headers: { authorization }, body: message(content) });
  const paid = {
    oneTimeProductNotification: { version: '1.0', notificationType: 1, purchaseToken: TOKEN, sku: PRODUCT },
  };
  const voided = {
    voidedPurchaseNotification: { purchaseToken: TOKEN, orderId: 'GPA.1', productType: 2, refundType: 1 },
  };

  it('tell about payments, which are looked up, and bring what is needed to finish them', async () => {
    known((p) => (p.obfuscatedExternalAccountId = ORDER.toUpperCase()));
    expect(await send(paid)).toEqual([
      {
        kind: 'purchase',
        transactionId: 'GPA.3345-1234-5678-90123',
        orderId: ORDER,
        productId: PRODUCT,
        environment: 'production',
        receipt,
      },
    ]);
    known((p) => Object.assign(p, { testPurchaseContext: { fopType: 'TEST' } }));
    expect(await send(paid)).toMatchObject([{ environment: 'sandbox' }]);
  });

  it.each<[what: string, change: (p: PlayPurchase) => void]>([
    ['a payment that is not finished', (p) => (p.purchaseStateContext.purchaseState = 'PENDING')],
    ['a cancelled payment', (p) => (p.purchaseStateContext.purchaseState = 'CANCELLED')],
    ['money that went back in the meantime', (p) => (item(p).productOfferDetails.refundableQuantity = 0)],
    ['three pieces', (p) => (item(p).productOfferDetails.quantity = 3)],
    ['two products', (p) => p.productLineItem.push(item(p))],
    ['no product', (p) => p.productLineItem.pop()],
    ['no order of ours', (p) => (p.obfuscatedExternalAccountId = '')],
  ])('grant nothing for %s, like a receipt from the phone', async (_, change) => {
    known(change);
    expect(await send(paid)).toEqual([]);
  });

  it('are an error while Google does not say what was paid, so that Google repeats them', async () => {
    google.answer = () => Response.json({}, { status: 404 });
    expect(await send(paid)).toEqual([]);
    google.answer = () => Promise.reject(new TypeError('fetch failed'));
    await expect(send(paid)).rejects.toThrow('Cannot reach androidpublisher.googleapis.com');
  });

  it('tell about refunds', async () => {
    expect(await send(voided)).toEqual([{ kind: 'refund', transactionId: 'GPA.1' }]);
    expect(
      await send({ voidedPurchaseNotification: { ...voided.voidedPurchaseNotification, productType: 1 } }),
    ).toEqual([]);
  });

  it('about anything else change nothing', async () => {
    const cancelled = { oneTimeProductNotification: { ...paid.oneTimeProductNotification, notificationType: 2 } };
    for (const content of [{ testNotification: { version: '1.0' } }, cancelled, {}])
      expect(await send(content)).toEqual([]);
    expect(google.calls).toHaveLength(0);
  });

  it('are refused for another app or without content', async () => {
    await expect(send({ ...voided, packageName: 'org.other' })).rejects.toThrow('another app');
    const headers = { authorization: google.pushToken() };
    for (const body of [null, {}, { message: {} }, { message: { data: 'e30x' } }]) {
      await expect(store().notification({ headers, body })).rejects.toThrow();
    }
  });

  const strangers: Array<[reason: string, header: () => string | undefined]> = [
    ['message carries no token', () => undefined],
    ['message carries no token', () => 'Basic dXNlcjpwYXNz'],
    ['token was not issued by Google', () => google.pushToken({ iss: 'https://accounts.example' })],
    ['token is for another audience', () => google.pushToken({ aud: 'https://play.example/other' })],
    ['token has ended', () => google.pushToken({ exp: google.now / 1000 - 120 })],
    ['token is from the future', () => google.pushToken({ iat: google.now / 1000 + 600 })],
    ['token belongs to another account', () => google.pushToken({ email: 'stranger@example.iam.gserviceaccount.com' })],
    ['token belongs to another account', () => google.pushToken({ email_verified: false })],
    ['token uses an unexpected algorithm', () => google.pushToken({}, { alg: 'none' })],
    ['token has a wrong signature', () => google.pushToken({}, { by: 'a key of a stranger' })],
    ['token is signed with an unknown key', () => google.pushToken({}, { kid: 'key-9' })],
  ];
  it.each(strangers)('are refused when the %s', async (reason, header) => {
    const headers = { authorization: header() };
    await expect(store().notification({ headers, body: message(voided) })).rejects.toThrow(reason);
  });

  it('are refused as long as nothing is configured', async () => {
    const { pubsub: _, ...options } = { packageName: PACKAGE, serviceAccount, pubsub: PUSH };
    const shop = createGoogleStore(options, { fetch: google.fetch });
    await expect(shop.notification({ headers: {}, body: message(voided) })).rejects.toThrow('GOOGLE_PUBSUB_');
  });

  it("use Google's keys as long as Google allows", async () => {
    const shop = store();
    for (let i = 0; i < 3; i++) await send(voided, google.pushToken(), shop);
    expect(google.keysLoaded).toBe(1);
    google.now += 20_001_000;
    await send(voided, google.pushToken(), shop);
    expect(google.keysLoaded).toBe(2);
  });

  it('may be signed with a new key, but strangers cannot make us ask all the time', async () => {
    const shop = store();
    await send(voided, google.pushToken(), shop);
    google.now += 120_000;
    google.pushKeys.set('key-2', google.pushKeys.get('key-1')!);
    expect(await send(voided, google.pushToken({}, { kid: 'key-2' }), shop)).toHaveLength(1);
    expect(google.keysLoaded).toBe(2);
    for (let i = 0; i < 5; i++) {
      await expect(send(voided, google.pushToken({}, { kid: `made-up-${i}` }), shop)).rejects.toThrow('unknown key');
    }
    expect(google.keysLoaded).toBe(2);
  });

  it('still arrive while the key server is down', async () => {
    const shop = store();
    await send(voided, google.pushToken(), shop);
    google.now += 20_001_000;
    google.keysAnswer = () => new Response('', { status: 503 });
    expect(await send(voided, google.pushToken(), shop)).toHaveLength(1);
    await expect(send(voided, google.pushToken(), store())).rejects.toThrow('cannot be loaded');
  });
});

describe('the list of refunds', () => {
  it('is read to the last page', async () => {
    const pages: Record<string, object> = {
      first: {
        voidedPurchases: [{ orderId: 'GPA.1', purchaseToken: 'a' }],
        tokenPagination: { nextPageToken: 'second' },
      },
      second: { voidedPurchases: [{ purchaseToken: 'b' }, {}] },
    };
    google.answer = ({ url }) => Response.json(pages[new URL(url).searchParams.get('token') ?? 'first']);
    const notices = await store().refundsSince(google.now - 3 * 86_400_000);
    expect(notices).toEqual([
      { kind: 'refund', transactionId: 'GPA.1' },
      { kind: 'refund', transactionId: expect.stringMatching(/^token-/) },
    ]);
    const query = new URL(google.calls[0]!.url).searchParams;
    expect(google.calls[0]!.url).toContain(`${APP}/purchases/voidedpurchases?`);
    expect(Number(query.get('startTime'))).toBe(google.now - 3 * 86_400_000);
  });

  it('never asks for more than Google keeps', async () => {
    google.answer = () => Response.json({});
    expect(await store().refundsSince(0)).toEqual([]);
    const start = Number(new URL(google.calls[0]!.url).searchParams.get('startTime'));
    expect(google.now - start).toBeLessThan(30 * 86_400_000);
    expect(google.now - start).toBeGreaterThan(29 * 86_400_000);
  });

  it('is an error when Google does not answer, not an empty list', async () => {
    google.answer = () => Response.json({ error: { message: 'bad time' } }, { status: 400 });
    await expect(store().refundsSince(0)).rejects.toThrow('bad time');
  });
});
