/** Operations console, first part: getting in, the own account, the team, and the log of who did what. */
import { ADMIN_ROLES } from '@game/core';
import { z } from 'zod';
import type { Area } from './index.ts';
import { email, givenPassword, newPassword, typedCode } from './schemas.ts';

const role = z.enum(ADMIN_ROLES);

export const consoleTeamRoutes: Area = ({ router, services: { audit, staff } }) => {
  const access = staff.guard;

  // ---------------------------------------------------------------- getting in and out

  router.route('POST /admin/api/login', {
    access: 'public',
    // a code of any form is just a wrong one, so that every no is the same
    body: z.strictObject({ email, password: givenPassword, otp: z.string().max(40).optional() }),
    limits: [{ by: 'network', max: 60, windowS: 900 }],
    handler: ({ body, network }) => staff.login(body, network),
  });

  router.route('POST /admin/api/logout', {
    access,
    async handler({ session }) {
      await staff.logout(session);
      return { ok: true };
    },
  });

  // ---------------------------------------------------------------- the own account

  router.route('GET /admin/api/me', { access, handler: ({ session }) => staff.me(session) });

  router.route('POST /admin/api/password', {
    access,
    body: z.strictObject({ current: givenPassword, next: newPassword }),
    async handler({ session, body }) {
      await staff.changePassword(session, body.current, body.next);
      return { ok: true };
    },
  });

  router.route('POST /admin/api/otp/setup', { access, handler: ({ session }) => staff.newApp(session) });

  router.route('POST /admin/api/otp/confirm', {
    access,
    body: z.strictObject({ otp: typedCode, password: givenPassword.optional() }),
    handler: ({ session, body }) => staff.linkApp(session, body),
  });

  // ---------------------------------------------------------------- the team, for owners

  router.route('GET /admin/api/staff', { access, handler: () => staff.list() });

  router.route('POST /admin/api/staff', {
    access,
    body: z.strictObject({ email, role }),
    handler: ({ session, body }) => staff.invite(session, body),
  });

  router.route('PATCH /admin/api/staff/:id', {
    access,
    body: z
      .strictObject({
        role: role.optional(),
        disabled: z.boolean().optional(),
        resetOtp: z.boolean().optional(),
        newPassword: z.boolean().optional(),
      })
      .refine(
        ({ role, disabled, resetOtp, newPassword }) =>
          role !== undefined || disabled !== undefined || resetOtp || newPassword,
        'changes nothing',
      ),
    handler: ({ session, params, body }) => staff.change(session, params.id, body),
  });

  router.route('GET /admin/api/audit', {
    access,
    query: z.strictObject({
      cursor: z
        .string()
        .regex(/^\d{1,15}$/)
        .optional(),
    }),
    handler: ({ query }) => audit.page(query.cursor),
  });
};
