/** Getting in and out: registration, login, pairing codes, forgotten passwords, links out of our letters, sessions. */
import { clientOf, HEADERS } from '@game/core';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { Visitor } from '../services/accounts.ts';
import { avatarSchema } from '../services/command-schema.ts';
import { CONSENT_VERSIONS } from '../services/consent-versions.ts';
import type { Area } from './index.ts';
import { deviceId, email, givenPassword, locale, newPassword, token, typedCode, work } from './schemas.ts';

interface Entering {
  body: { deviceId: string };
  request: FastifyRequest;
  network: string;
}

export const authRoutes: Area = ({ router, services: { accounts, consents, farewell, oldApps, sessions, base } }) => {
  /** With an app that is too old a session would be no help. It hears so before there is an account, and before a code is used up. */
  async function enter<T>({ body, request, network }: Entering, as: (visitor: Visitor) => Promise<T>): Promise<T> {
    const client = request.headers[HEADERS.client];
    await oldApps.refuse(client);
    // the platform is only used for devices that never introduced themselves; an attested device keeps what it has proven
    return as({ deviceId: body.deviceId, platform: clientOf(String(client ?? ''))?.platform ?? 'web', network });
  }

  router.route('POST /v1/auth/register', {
    access: 'public',
    body: z.strictObject({
      email,
      password: newPassword,
      nickname: z.string().max(60),
      avatar: avatarSchema,
      locale,
      birthYear: z.number().int().min(1900).max(2200),
      acceptTerms: z.literal(true),
      work,
      deviceId,
      familyCode: typedCode.optional(),
    }),
    limits: [
      { by: 'device', max: 10, windowS: 3_600 },
      { by: 'network', max: 100, windowS: 3_600 },
    ],
    handler: (call) => enter(call, (visitor) => accounts.register(call.body, visitor)),
  });

  router.route('POST /v1/auth/login', {
    access: 'public',
    body: z.strictObject({ email, password: givenPassword, work, deviceId }),
    limits: [
      { by: 'device', max: 20, windowS: 900 },
      { by: 'network', max: 300, windowS: 900 },
    ],
    handler: (call) => enter(call, (visitor) => accounts.login(call.body, visitor)),
  });

  router.route('POST /v1/auth/pair', {
    access: 'public',
    body: z.strictObject({ code: typedCode, deviceId }),
    limits: [{ by: 'network', max: 100, windowS: 600 }],
    handler: (call) => enter(call, (visitor) => accounts.pair(call.body, visitor)),
  });

  router.route('POST /v1/auth/forgot', {
    access: 'public',
    body: z.strictObject({ email }),
    limits: [{ by: 'network', max: 20, windowS: 3_600 }],
    async handler({ body }) {
      await accounts.forgot(body.email);
      return { ok: true };
    },
  });

  router.route('POST /v1/auth/reset', {
    access: 'public',
    body: z.strictObject({ token, password: newPassword }),
    limits: [{ by: 'network', max: 30, windowS: 3_600 }],
    async handler({ body }) {
      await accounts.reset(body.token, body.password);
      return { ok: true };
    },
  });

  router.route('POST /v1/auth/verify-email', {
    access: 'public',
    body: z.strictObject({ token }),
    limits: [{ by: 'network', max: 100, windowS: 3_600 }],
    async handler({ body }) {
      await accounts.verifyEmail(body.token);
      return { ok: true };
    },
  });

  // ---------------------------------------------------------------- with nothing but a letter

  router.route('POST /v1/auth/consent', {
    access: 'public',
    body: z.strictObject({ token }),
    limits: [{ by: 'network', max: 100, windowS: 3_600 }],
    handler: ({ body }) => consents.look(body.token),
  });

  router.route('POST /v1/auth/consent/renew', {
    access: 'public',
    body: z.strictObject({ token, version: z.enum(CONSENT_VERSIONS) }),
    limits: [{ by: 'network', max: 30, windowS: 3_600 }],
    async handler({ body }) {
      await consents.renew(body.token, body.version);
      return { ok: true };
    },
  });
  router.route('POST /v1/auth/consent/take-back', {
    access: 'public',
    body: z.strictObject({ token }),
    limits: [{ by: 'network', max: 30, windowS: 3_600 }],
    async handler({ body }) {
      await consents.takeBack(body.token);
      return { ok: true };
    },
  });

  router.route('POST /v1/auth/leave-link', {
    access: 'public',
    body: z.strictObject({ email }),
    limits: [{ by: 'network', max: 20, windowS: 3_600 }],
    async handler({ body }) {
      await accounts.askToLeave(body.email);
      return { ok: true };
    },
  });

  router.route('POST /v1/auth/leave', {
    access: 'public',
    body: z.strictObject({ token }),
    limits: [{ by: 'network', max: 30, windowS: 3_600 }],
    handler: ({ body }) => farewell.leave(body.token),
  });

  // ---------------------------------------------------------------- sessions

  router.route('POST /v1/auth/logout', {
    access: 'player',
    whileSuspended: true,
    async handler({ session }) {
      await base.db.tx((t) => sessions.end(t, session.id));
      return { ok: true };
    },
  });

  router.route('GET /v1/sessions', {
    access: 'player',
    whileSuspended: true,
    handler: ({ session }) => sessions.list(session),
  });

  router.route('DELETE /v1/sessions/:id', {
    access: 'player',
    whileSuspended: true,
    async handler({ session, params }) {
      await sessions.revoke(session, params.id);
      return { ok: true };
    },
  });
};
