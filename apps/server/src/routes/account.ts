/** What a grown-up can do with the account: confirm the address, take the data along, leave. */
import { z } from 'zod';
import type { Area } from './index.ts';
import { givenPassword } from './schemas.ts';

export const accountRoutes: Area = ({ router, services: { accounts, attempts, exporter, farewell } }) => {
  router.route('POST /v1/account/verification', {
    access: 'adult',
    whileSuspended: true,
    async handler({ session }) {
      await accounts.resendVerification(session.playerId);
      return { ok: true };
    },
  });

  router.route('GET /v1/account/export', {
    access: 'adult',
    whileSuspended: true,
    async handler({ session, reply }) {
      await attempts.take(`export:${session.familyId}`, { max: 10, windowS: 3_600 });
      reply.header('content-disposition', 'attachment; filename="family.json"');
      return exporter.run(session);
    },
  });

  router.route('DELETE /v1/account', {
    access: 'adult',
    whileSuspended: true,
    body: z.strictObject({ password: givenPassword }),
    handler: ({ session, body }) => farewell.askForDeletion(session, body.password),
  });

  router.route('POST /v1/account/keep', {
    access: 'adult',
    whileSuspended: true,
    async handler({ session }) {
      await farewell.keep(session);
      return { ok: true };
    },
  });
};
