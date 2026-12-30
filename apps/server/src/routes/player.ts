/** The game itself. The phone sends what it did; the answer says whether both sides still agree. */

import { importSchema } from '../services/import.ts';
import { syncSchema } from '../services/sync.ts';
import type { Area } from './index.ts';

const LARGE = 512 * 1024;
/** Whoever has walked every day for three years without an account brings ten thousand friends: 2.5 MB. */
const WHOLE_GAME = 4 * 1024 * 1024;

export const playerRoutes: Area = ({ router, services: { players, sync, guestImport } }) => {
  router.route('GET /v1/player', {
    access: 'player',
    handler: ({ session }) => players.load(session.playerId),
  });

  router.route('POST /v1/player/sync', {
    access: 'player',
    body: syncSchema,
    bodyLimit: LARGE,
    limits: [{ by: 'session', max: 120, windowS: 60 }],
    handler: ({ session, body }) => sync.run(session, body),
  });

  router.route('POST /v1/player/import', {
    access: 'player',
    body: importSchema,
    bodyLimit: WHOLE_GAME,
    limits: [{ by: 'session', max: 10, windowS: 3_600 }],
    handler: ({ session, body }) => guestImport.run(session, body),
  });
};
