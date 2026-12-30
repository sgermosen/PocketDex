/** Friends in other families, their gifts, and the questions that only a grown-up may answer. */
import { EMOTES } from '@game/core';
import { z } from 'zod';
import type { Area } from './index.ts';
import { typedCode, uuid } from './schemas.ts';

/** PostgreSQL gives ids back in lower case, and here they are compared as texts. */
const id = uuid.toLowerCase();
const params = z.object({ id });
const query = z.strictObject({ player: id.optional() });

export const friendRoutes: Area = ({ router, services }) => {
  const { approvals, exporter, friends, gifts, players } = services;

  // ---------------------------------------------------------------- friends

  router.route('GET /v1/friends', {
    access: 'player',
    query,
    handler: ({ session, query }) => friends.list(session, query.player),
  });

  router.route('POST /v1/friends', {
    access: 'player',
    body: z.strictObject({ code: typedCode }),
    limits: [{ by: 'session', max: 30, windowS: 3_600 }],
    handler: ({ session, body, network }) => friends.ask(session, body.code, network),
  });

  router.route('POST /v1/friends/:id/accept', {
    access: 'player',
    params,
    limits: [{ by: 'session', max: 60, windowS: 3_600 }],
    handler: ({ session, params }) => friends.accept(session, params.id),
  });

  router.route('DELETE /v1/friends/:id', {
    access: 'player',
    fromOldApps: true,
    params,
    query,
    limits: [{ by: 'session', max: 60, windowS: 3_600 }],
    async handler({ session, params, query }) {
      await friends.end(session, params.id, query.player);
      return { ok: true };
    },
  });

  // ---------------------------------------------------------------- gifts

  router.route('GET /v1/gifts', { access: 'player', handler: ({ session }) => gifts.list(session) });

  router.route('POST /v1/gifts', {
    access: 'proof',
    body: z.strictObject({ to: id, emote: z.enum(EMOTES), item: z.string().max(80).optional() }),
    limits: [{ by: 'family', max: 60, windowS: 3_600 }],
    async handler({ session, body }) {
      await gifts.send(session, body);
      return { ok: true };
    },
  });

  router.route('POST /v1/gifts/:id/open', {
    access: 'player',
    async handler({ session, params }) {
      await gifts.open(session, params.id);
      return players.load(session.playerId);
    },
  });

  // ---------------------------------------------------------------- questions for grown-ups

  router.route('GET /v1/approvals', { access: 'adult', handler: ({ session }) => approvals.open(session) });

  router.route('POST /v1/approvals/:id', {
    access: 'adult',
    body: z.strictObject({ approve: z.boolean() }),
    limits: [{ by: 'family', max: 120, windowS: 3_600 }],
    async handler({ session, params, body }) {
      await approvals.answer(session, params.id, body.approve);
      return { ok: true };
    },
  });

  // ---------------------------------------------------------------- what a family may take along

  exporter.exporters
    .set('friends', (db, playerId) => friends.stored(db, playerId))
    .set('endedFriends', (db, playerId) => friends.storedEnded(db, playerId))
    .set('gifts', (db, playerId) => gifts.stored(db, playerId))
    .set('questions', (db, playerId) => approvals.stored(db, playerId))
    .set('lastQuestionMail', (db, playerId) => approvals.lastMail(db, playerId));
};
