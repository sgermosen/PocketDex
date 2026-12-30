/** Family store. Only grown-ups, orders and receipts only with a proof of the genuine app, never a price from the phone. */

import type { IncomingHttpHeaders } from 'node:http';
import type { ConfirmOrderRequest, StoreProvider } from '@game/core';
import { z } from 'zod';
import type { StoreNotice } from '../adapters.ts';
import { refuse } from '../http/errors.ts';
import type { Area } from './index.ts';
import { uuid } from './schemas.ts';

const receipt = z.discriminatedUnion('provider', [
  z.strictObject({ provider: z.literal('apple'), jws: z.string().min(1).max(30_000) }),
  z.strictObject({
    provider: z.literal('google'),
    productId: z.string().min(1).max(200),
    purchaseToken: z.string().min(1).max(2_000),
  }),
  z.strictObject({ provider: z.literal('sandbox'), decision: z.enum(['approve', 'decline']) }),
]) satisfies z.ZodType<ConfirmOrderRequest['receipt']>;

export const shopRoutes: Area = ({ router, services }) => {
  const { base, orders, players, settlement, stores } = services;

  // a payment that has begun comes to its end with every app. Only a new one needs an app that is not too old
  router.route('GET /v1/shop/orders', {
    access: 'adult',
    fromOldApps: true,
    handler: ({ session }) => orders.list(session),
  });

  router.route('POST /v1/shop/orders', {
    access: 'adult',
    body: z.strictObject({
      offerId: z.string().max(80),
      forPlayerId: uuid,
      provider: z.enum(['apple', 'google', 'sandbox']),
      again: z.literal(true).optional(),
    }),
    limits: [{ by: 'family', max: 30, windowS: 3_600 }],
    handler: ({ session, body }) => orders.create(session, body),
  });

  router.route('DELETE /v1/shop/orders/:id', {
    access: 'adult',
    fromOldApps: true,
    limits: [{ by: 'family', max: 60, windowS: 3_600 }],
    async handler({ session, params }) {
      await orders.cancel(session, params.id);
      return { ok: true };
    },
  });

  router.route('POST /v1/shop/orders/:id/waits', {
    access: 'adult',
    fromOldApps: true,
    limits: [{ by: 'family', max: 60, windowS: 3_600 }],
    async handler({ session, params }) {
      await orders.wait(session, params.id);
      return { ok: true };
    },
  });

  router.route('POST /v1/shop/orders/:id/confirm', {
    access: 'adult',
    fromOldApps: true,
    body: z.strictObject({ receipt }),
    limits: [{ by: 'family', max: 120, windowS: 3_600 }],
    async handler({ session, params, body }) {
      const order = await orders.confirm(session, params.id, body);
      // the grown-up's own phone can show the content at once; other phones hear about it by a notice
      return order.forPlayerId === session.playerId
        ? { order, player: await players.load(session.playerId) }
        : { order };
    },
  });

  // ---------------------------------------------------------------- messages from Apple and Google

  /** Anything but 200 makes the store try again later, which is what we want when our side has a problem. */
  async function receive(provider: StoreProvider, headers: IncomingHttpHeaders, body: unknown): Promise<{ ok: true }> {
    const store = stores.get(provider);
    if (!store?.notification) throw refuse('notFound');
    let notices: StoreNotice[];
    try {
      notices = await store.notification({ headers, body });
    } catch (error) {
      base.log.warn({ provider, reason: (error as Error).message }, 'store notification refused');
      throw refuse('invalid', 'The sender of this message could not be confirmed');
    }
    for (const notice of notices) await settlement.notice(provider, notice);
    return { ok: true };
  }

  router.route('POST /v1/store/apple/notifications', {
    access: 'public',
    body: z.object({ signedPayload: z.string().max(200_000) }),
    bodyLimit: 256 * 1024,
    // nobody else without a session may send as much, and reading it takes time. A letter that is refused comes again
    limits: [{ by: 'network', max: 600, windowS: 60 }],
    handler: ({ body, request }) => receive('apple', request.headers, body),
  });

  router.route('POST /v1/store/google/notifications', {
    access: 'public',
    body: z.record(z.string(), z.unknown()),
    handler: ({ body, request }) => receive('google', request.headers, body),
  });
};
