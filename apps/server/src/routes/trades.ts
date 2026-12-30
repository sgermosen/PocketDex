/** Trading a Brumigo. Every step is harmless when it arrives twice, and either side can leave at any moment. */
import { z } from 'zod';
import type { Limit } from '../http/route.ts';
import type { Area } from './index.ts';
import { uuid } from './schemas.ts';

/** PostgreSQL gives ids back in lower case, and here they are compared as texts. */
const id = uuid.toLowerCase();
const params = z.object({ id });
/** Of a Brumigo. */
const uid = z.string().min(1).max(40);
const limits: Limit[] = [{ by: 'family', max: 120, windowS: 3_600 }];

export const tradeRoutes: Area = ({ router, services: { exporter, trades } }) => {
  router.route('GET /v1/trades', { access: 'player', handler: ({ session }) => trades.list(session) });

  router.route('POST /v1/trades', {
    access: 'proof',
    body: z.strictObject({ to: id, giveUid: uid, wants: z.string().max(80).optional() }),
    limits,
    handler: ({ session, body }) => trades.create(session, body),
  });

  router.route('POST /v1/trades/:id/answer', {
    access: 'proof',
    params,
    body: z.strictObject({ giveUid: uid }),
    limits,
    handler: ({ session, params, body }) => trades.answer(session, params.id, body.giveUid),
  });

  router.route('POST /v1/trades/:id/confirm', {
    access: 'proof',
    params,
    body: z.strictObject({ getUid: uid }),
    limits,
    handler: ({ session, params, body }) => trades.confirm(session, params.id, body.getUid),
  });

  router.route('DELETE /v1/trades/:id', {
    access: 'player',
    fromOldApps: true,
    params,
    limits: [{ by: 'session', max: 120, windowS: 3_600 }],
    async handler({ session, params }) {
      await trades.cancel(session, params.id);
      return { ok: true };
    },
  });

  exporter.exporters.set('trades', (db, playerId) => trades.stored(db, playerId));
};
