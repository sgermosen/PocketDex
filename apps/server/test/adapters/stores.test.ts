import { describe, expect, it } from 'vitest';
import { createSandboxStore, createStoreVerifiers } from '../../src/store/index.ts';
import { APP_ID, BUNDLE } from './fake-app-store.ts';
import { serviceAccount } from './fake-google.ts';

const expected = { orderId: '0B9F3D0E-52A7-4A3E-8F7C-3F0F3B1C2D4E', productId: 'shop.stars.small', priceCents: 499 };

describe('the pretend store', () => {
  const store = createSandboxStore({ now: () => 1234 });

  it('lets the tester decide', async () => {
    const approved = await store.verify({ provider: 'sandbox', decision: 'approve' }, expected);
    expect(approved).toEqual({
      ok: true,
      transactionId: 'sandbox-0b9f3d0e-52a7-4a3e-8f7c-3f0f3b1c2d4e',
      environment: 'sandbox',
      purchasedAt: 1234,
    });
    expect(await store.verify({ provider: 'sandbox', decision: 'approve' }, expected)).toEqual(approved);
    expect(await store.verify({ provider: 'sandbox', decision: 'decline' }, expected)).toEqual({
      ok: false,
      reason: 'payment was declined',
    });
  });

  it('knows nothing about receipts of real stores', async () => {
    expect((await store.verify({ provider: 'apple', jws: 'x' }, expected)).ok).toBe(false);
  });
});

describe('the stores of the server', () => {
  const apple = { bundleId: BUNDLE, appId: APP_ID, storeEnvironments: ['production' as const] };
  const google = { packageName: 'org.example.walk', serviceAccount };

  it('are exactly those that are switched on', () => {
    const all = createStoreVerifiers({ store: { providers: ['apple', 'google', 'sandbox'] }, apple, google });
    expect(all.map((s) => s.provider)).toEqual(['apple', 'google', 'sandbox']);
    expect(createStoreVerifiers({ store: { providers: ['google'] }, apple, google }).map((s) => s.provider)).toEqual([
      'google',
    ]);
  });

  it('stop the server when they are switched on without settings', () => {
    expect(() => createStoreVerifiers({ store: { providers: ['apple'] } })).toThrow('APPLE_*');
    expect(() => createStoreVerifiers({ store: { providers: ['google'] } })).toThrow('GOOGLE_*');
    const { serviceAccount: _, ...half } = google;
    expect(() => createStoreVerifiers({ store: { providers: ['google'] }, google: half })).toThrow('GOOGLE_*');
  });
});
