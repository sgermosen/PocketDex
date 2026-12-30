/** Operations console, third part: the running game. What is switched on, how everybody is doing, what stands still. */
import { z } from 'zod';
import { liveSchema } from '../services/live-schema.ts';
import type { Area } from './index.ts';
import { healthOf } from './public.ts';

/** More than a year to compare with, and no question that takes longer the more somebody asks for. */
const MOST_DAYS = 400;
const days = z
  .string()
  .refine((text) => /^[1-9]\d{0,2}$/.test(text) && Number(text) <= MOST_DAYS, `is a number from 1 to ${MOST_DAYS}`);

export const consoleGameRoutes: Area = ({ router, services }) => {
  const { assets, audit, base, jobs, live, numbers, staff } = services;
  const access = staff.guard;

  // ---------------------------------------------------------------- the live settings

  router.route('GET /admin/api/live', { access, handler: () => live.config });

  router.route('PUT /admin/api/live', {
    access,
    body: liveSchema,
    limits: [{ by: 'session', max: 30, windowS: 3_600 }],
    handler: ({ session, body }) =>
      // everybody can read the settings, so the name of the colleague stays in the table and in the log
      live.save(body, session.staffId, (t, version) =>
        audit.write(t, { staff: session.staffId }, 'live.publish', 'live', { version }),
      ),
  });

  // ---------------------------------------------------------------- how it is going

  router.route('GET /admin/api/metrics', {
    access,
    query: z.strictObject({ days: days.optional() }),
    handler: ({ query }) => numbers.of(Number(query.days ?? 30)),
  });

  router.route('GET /admin/api/assets', { access, handler: async () => (await assets.open()).manifest });

  router.route('GET /admin/api/health', {
    access,
    async handler() {
      const { config } = base;
      const health = await healthOf(base);
      return {
        ...health,
        jobs: health.db ? await jobs.status() : [],
        integrityMode: config.integrity.mode,
        storeProviders: config.store.providers,
      };
    },
  });
};
