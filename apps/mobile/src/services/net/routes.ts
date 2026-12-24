/** How each route has to be called. The list of routes and proofs lives in @game/core. */

import type { RouteId } from '@game/core';
import { PROOF_ROUTES } from '@game/core';

/** Need no session. They are sent without one, so that nobody can connect them with a family. */
const PUBLIC_ROUTES: ReadonlySet<RouteId> = new Set<RouteId>([
  'GET /healthz',
  'GET /v1/live',
  'POST /v1/device/challenge',
  'POST /v1/device/attest',
  'POST /v1/auth/register',
  'POST /v1/auth/login',
  'POST /v1/auth/pair',
  'POST /v1/auth/forgot',
  'POST /v1/auth/reset',
  'POST /v1/auth/verify-email',
  'GET /v1/assets/manifest',
  'GET /v1/atlas/12/:x/:y',
]);
export const isPublic = (route: RouteId): boolean => PUBLIC_ROUTES.has(route);

const proofRoutes = new Set<RouteId>(PROOF_ROUTES);
export const needsProof = (route: RouteId): boolean => proofRoutes.has(route);

/** The answer to these is the same when the request arrives twice, so a lost reply may be asked for again. */
const REPEATABLE: ReadonlySet<RouteId> = new Set<RouteId>([
  'POST /v1/device/challenge',
  'POST /v1/shop/orders/:id/confirm',
]);
export const isRepeatable = (route: RouteId): boolean =>
  route.startsWith('GET ') || route.startsWith('PUT ') || REPEATABLE.has(route);

/** Big replies on slow networks. */
const SLOW: ReadonlySet<RouteId> = new Set<RouteId>([
  'GET /v1/atlas/12/:x/:y',
  'GET /v1/account/export',
  'POST /v1/player/import',
]);
export const timeoutOf = (route: RouteId): number => (SLOW.has(route) ? 60_000 : 15_000);
