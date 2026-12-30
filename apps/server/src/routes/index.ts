/**
 * All areas of the API. Another area adds one line to AREAS:
 *
 *   export const friendRoutes: Area = ({ app, router, services }) => { router.route('GET /v1/friends', { ... }); };
 */
import type { FastifyInstance } from 'fastify';
import type { Router } from '../http/route.ts';
import type { Services } from '../services/index.ts';
import { accountRoutes } from './account.ts';
import { authRoutes } from './auth.ts';
import { consoleFamilyRoutes } from './console-families.ts';
import { consoleGameRoutes } from './console-game.ts';
import { consoleTeamRoutes } from './console-team.ts';
import { deviceRoutes } from './device.ts';
import { familyRoutes } from './family.ts';
import { friendRoutes } from './friends.ts';
import { lineRoutes } from './line.ts';
import { linkPages } from './links.ts';
import { playerRoutes } from './player.ts';
import { publicRoutes } from './public.ts';
import { shopRoutes } from './shop.ts';
import { tradeRoutes } from './trades.ts';

export interface AreaParts {
  app: FastifyInstance;
  router: Router;
  services: Services;
}
/** Registers the routes, jobs and exporters of one area. May wait for something, for example a plugin. */
export type Area = (parts: AreaParts) => void | Promise<void>;

const AREAS: readonly Area[] = [
  publicRoutes,
  linkPages,
  deviceRoutes,
  authRoutes,
  familyRoutes,
  accountRoutes,
  playerRoutes,
  shopRoutes,
  friendRoutes,
  tradeRoutes,
  consoleTeamRoutes,
  consoleFamilyRoutes,
  consoleGameRoutes,
  // last: the plugin for open lines writes the path of an upgrade into the log for every route that comes after it
  lineRoutes,
];

export async function registerAreas(parts: AreaParts): Promise<void> {
  for (const area of AREAS) await area(parts);
}
