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

export const familyRoutes: Area = ({ router, services }) => {
  const { base, families, farewell, players } = services;

  router.route('GET /v1/me', {
    access: 'player',
    whileSuspended: true,
    async handler({ session }) {
      const { db } = base;
      const row = await players.read(db, session.playerId);
      const family = await families.info(db, session.familyId);
      const [account] = await db.query<{ verified: boolean; delete_after: number | null }>(
        'SELECT verified_at IS NOT NULL AS verified, delete_after FROM accounts WHERE player_id = $1',
        [session.playerId],
      );
      return {
        me: family.members.find((m) => m.playerId === session.playerId)!,
        family,
        safety: row.state.safety,
        // children have no address; for them nothing is waiting
        emailVerified: account?.verified ?? true,
        friendCode: row.friendCode,
        pendingApprovals: await services.pendingApprovals(session),
        ...(account?.delete_after ? { deleteAfter: account.delete_after } : {}),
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
      ageBand: z.enum(['little', 'kid', 'tween']),
      avatar: avatarSchema,
      consentVersion: z.enum(CONSENT_VERSIONS),
    }),
    limits: [{ by: 'family', max: 20, windowS: 3_600 }],
    handler: ({ session, body }) => families.addKid(session, body),
  });

  router.route('DELETE /v1/family/players/:id', {
    access: 'adult',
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
    limits: [{ by: 'family', max: 20, windowS: 3_600 }],
    handler: ({ session }) => families.invite(session),
  });

  router.route('GET /v1/family/players/:id/safety', {
    access: 'player',
    handler: ({ session, params }) => families.safety(session, params.id),
  });

  router.route('PUT /v1/family/players/:id/safety', {
    access: 'adult',
    body: safetySchema.partial(),
    limits: [{ by: 'family', max: 120, windowS: 3_600 }],
    handler: ({ session, params, body }) => families.changeSafety(session, params.id, body),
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
