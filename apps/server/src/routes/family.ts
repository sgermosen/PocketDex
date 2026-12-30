/** The family: who belongs to it, children's places, safety settings and the report for grown-ups. */
import { z } from 'zod';
import { avatarSchema, safetySchema } from '../services/command-schema.ts';
import { CONSENT_VERSIONS } from '../services/consent-versions.ts';
import type { Area } from './index.ts';
import { givenPassword } from './schemas.ts';

/** Invisible characters and line breaks have no place in a name. */
const familyName = z
  .string()
  .transform((s) => s.normalize('NFC').replace(/\s+/g, ' ').trim())
  .pipe(
    z
      .string()
      .min(1)
      .max(30)
      .regex(/^[\p{L}\p{M}\p{N}\p{Emoji_Presentation} '’.,&!-]+$/u, 'has characters that cannot be used'),
  );

const kidAge = z.enum(['little', 'kid', 'tween']);

export const familyRoutes: Area = ({ router, services }) => {
  const { accounts, base, families, familyNews, farewell, players } = services;

  router.route('GET /v1/me', {
    access: 'player',
    whileSuspended: true,
    async handler({ session }) {
      const { db } = base;
      const row = await players.read(db, session.playerId);
      const family = await families.info(db, session.familyId, session.role);
      // when the children were here last is nothing for somebody who may have got in by force
      if (row.suspended) for (const m of family.members) if (m.playerId !== session.playerId) delete m.lastDay;
      const { purchases, monthlyCapCents, raise } = await families.read(db, session.familyId);
      // children have no address, and money that waits is nothing for them
      const account = session.role === 'adult' ? await accounts.account(db, session.playerId) : null;
      return {
        me: family.members.find((m) => m.playerId === session.playerId)!,
        family,
        // a higher limit counts from the first second; the copy in the state follows a few minutes later
        safety: { ...row.state.safety, purchases, monthlyCapCents },
        emailVerified: account?.verified ?? true,
        friendCode: row.friendCode,
        pendingApprovals: await services.pendingApprovals(session),
        ...(account ? { email: account.email } : {}),
        ...(account && raise ? { nextCap: raise } : {}),
        ...(account?.deleteAfter ? { deleteAfter: account.deleteAfter } : {}),
        ...(row.suspended ? { suspended: true } : {}),
      };
    },
  });

  router.route('PATCH /v1/family', {
    access: 'adult',
    body: z.strictObject({ name: familyName }),
    limits: [{ by: 'family', max: 20, windowS: 3_600 }],
    handler: ({ session, body }) => families.rename(session, body.name),
  });

  router.route('POST /v1/family/kids', {
    access: 'adult',
    body: z.strictObject({
      nickname: z.string().max(60),
      ageBand: kidAge,
      avatar: avatarSchema,
      consentVersion: z.enum(CONSENT_VERSIONS),
    }),
    limits: [{ by: 'family', max: 20, windowS: 3_600 }],
    handler: ({ session, body }) => families.addKid(session, body),
  });

  router.route('PATCH /v1/family/players/:id', {
    access: 'adult',
    body: z
      .strictObject({ ageBand: kidAge, nickname: z.string().max(60), avatar: avatarSchema })
      .partial()
      .refine((patch) => Object.keys(patch).length > 0, 'names nothing that should change'),
    limits: [{ by: 'family', max: 60, windowS: 3_600 }],
    handler: ({ session, params, body }) => families.changeKid(session, params.id, body),
  });

  router.route('DELETE /v1/family/players/:id', {
    access: 'adult',
    whileSuspended: true,
    body: z.strictObject({ password: givenPassword }),
    async handler({ session, params, body }) {
      await farewell.removeKid(session, params.id, body.password);
      return { ok: true };
    },
  });

  router.route('POST /v1/family/players/:id/pair-code', {
    access: 'adult',
    limits: [{ by: 'family', max: 30, windowS: 3_600 }],
    handler: ({ session, params }) => families.pairCode(session, params.id),
  });

  router.route('POST /v1/family/invite', {
    access: 'adult',
    body: z.strictObject({ password: givenPassword }),
    limits: [{ by: 'family', max: 20, windowS: 3_600 }],
    async handler({ session, body }) {
      await accounts.needPassword(session.playerId, body.password);
      return families.invite(session);
    },
  });

  router.route('GET /v1/family/players/:id/safety', {
    access: 'player',
    fromOldApps: true,
    handler: ({ session, params }) => families.safety(session, params.id),
  });

  router.route('PUT /v1/family/players/:id/safety', {
    access: 'adult',
    fromOldApps: true,
    body: safetySchema.partial(),
    limits: [{ by: 'family', max: 120, windowS: 3_600 }],
    handler: ({ session, params, body }) => families.changeSafety(session, params.id, body),
  });

  router.route('GET /v1/family/quest', {
    access: 'player',
    handler: ({ session }) => familyNews.quest(session),
  });

  router.route('GET /v1/family/report', {
    access: 'adult',
    query: z.object({
      days: z
        .string()
        .regex(/^\d{1,3}$/)
        .optional(),
    }),
    handler: ({ session, query }) => families.report(session, Math.min(90, Math.max(1, Number(query.days ?? 7)))),
  });
};
