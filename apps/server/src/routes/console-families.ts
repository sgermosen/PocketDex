/** Operations console, second part: one family has written to us. Who may do what stands in ADMIN_ACCESS. */
import { PAUSE_REASONS } from '@game/core';
import { z } from 'zod';
import type { Limit } from '../http/route.ts';
import { grantSchema } from '../services/grant-schema.ts';
import type { OrderStatus } from '../services/orders.ts';
import { CURSOR } from '../services/support-table.ts';
import type { Area } from './index.ts';
import { uuid } from './schemas.ts';

/** PostgreSQL gives ids back in lower case, and the audit log keeps them as texts. */
const params = z.object({ id: uuid.toLowerCase() });
const cursor = z.string().regex(CURSOR, 'is not the end of a page').optional();

/** What cannot be seen could hide something from the next person who reads it, or break the database. */
const readable = (typed: string): string => typed.replace(/[\s\p{Cc}\p{Cs}\p{Bidi_Control}]+/gu, ' ').trim();
/** Some of these hold an emoji together, so they stay in the text. But nothing except them is no reason. */
const withoutInvisible = (text: string): string =>
  text.replace(/[\p{C}\p{Default_Ignorable_Code_Point}\u2800]/gu, '').trim();
const tooLong = 'write at most 300 characters';
/** The audit log keeps it for 24 months, longer than an account that ends. The family reads it in its export. */
const reason = z
  .string()
  .max(2_000, tooLong)
  .transform(readable)
  .pipe(
    z
      .string()
      .max(300, tooLong)
      .refine((text) => withoutInvisible(text).length >= 5, 'write at least 5 characters')
      .refine((text) => !/\S@\S/.test(text), 'leave out email addresses, because the log is kept for a long time'),
  );

/** A status that core learns does not compile here until somebody can look for it. */
const status = z.enum({
  created: 'created',
  paid: 'paid',
  granted: 'granted',
  refunded: 'refunded',
  failed: 'failed',
  expired: 'expired',
} satisfies { [S in OrderStatus]: S });

/** It chooses the letter to the family. */
const why = z.enum(PAUSE_REASONS);
const pause = z.discriminatedUnion('suspended', [
  z.strictObject({ suspended: z.literal(true), reason, why }),
  z.strictObject({ suspended: z.literal(false), reason }),
]);

const perHour = (max: number): Limit[] => [{ by: 'session', max, windowS: 3_600 }];

export const consoleFamilyRoutes: Area = ({ router, services: { exporter, staff, support } }) => {
  const access = staff.guard;

  // ---------------------------------------------------------------- players

  router.route('GET /admin/api/players', {
    access,
    query: z.strictObject({ query: z.string().max(254).transform(readable).optional(), cursor }),
    limits: [{ by: 'session', max: 120, windowS: 60 }],
    handler: ({ session, query }) => support.find(session, query.query, query.cursor),
  });

  router.route('GET /admin/api/players/:id', {
    access,
    params,
    // a stolen session must not copy everybody
    limits: perHour(300),
    handler: ({ session, params }) => support.open(session, params.id),
  });

  router.route('POST /admin/api/players/:id/grant', {
    access,
    params,
    body: z.strictObject({ grants: z.array(grantSchema).min(1).max(20), reason }),
    limits: perHour(60),
    handler: ({ session, params, body }) => support.give(session, params.id, body),
  });

  router.route('POST /admin/api/players/:id/suspend', {
    access,
    params,
    body: pause,
    limits: perHour(60),
    handler: async ({ session, params, body }) => ({ ok: true, ...(await support.suspend(session, params.id, body)) }),
  });

  router.route('POST /admin/api/players/:id/suspend-family', {
    access,
    params,
    body: pause,
    limits: perHour(60),
    handler: async ({ session, params, body }) => ({
      ok: true,
      ...(await support.suspendFamily(session, params.id, body)),
    }),
  });

  // ---------------------------------------------------------------- what waits for a person

  router.route('GET /admin/api/grants', { access, handler: () => support.waiting() });

  router.route('POST /admin/api/grants/:id', {
    access,
    params,
    body: z.strictObject({ approve: z.boolean() }),
    async handler({ session, params, body }) {
      await support.decide(session, params.id, body.approve);
      return { ok: true };
    },
  });

  router.route('GET /admin/api/risk', { access, handler: ({ session }) => support.suspicions(session) });

  router.route('POST /admin/api/risk/:id', {
    access,
    params,
    body: z.discriminatedUnion('decision', [
      z.strictObject({ decision: z.literal('suspend'), note: reason, why }),
      z.strictObject({ decision: z.literal('clear'), note: reason }),
    ]),
    // it can pause somebody as well, so it is no way around the limit above
    limits: perHour(60),
    handler: async ({ session, params, body }) => ({ ok: true, ...(await support.settle(session, params.id, body)) }),
  });

  // ---------------------------------------------------------------- orders

  router.route('GET /admin/api/orders', {
    access,
    query: z.strictObject({ status: status.optional(), cursor }),
    handler: ({ session, query }) => support.orders(session, query.status, query.cursor),
  });

  router.route('POST /admin/api/orders/:id/refund', {
    access,
    params,
    body: z.strictObject({ reason }),
    limits: perHour(60),
    handler: ({ session, params, body }) => support.refund(session, params.id, body.reason),
  });

  exporter.exporters.set('support', (db, playerId) => support.stored(db, playerId));
};
