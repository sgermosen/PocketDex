/** Routes that anybody may call, without a session: health, live settings, the list of assets and region packs. */
import type { HealthResponse } from '@game/core';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { refuse } from '../http/errors.ts';
import { shortAddress } from '../http/network.ts';
import type { Base } from '../services/base.ts';
import type { Area } from './index.ts';

/** true when the client already has this version; the reply is then a 304. */
export function alreadyHas(request: FastifyRequest, reply: FastifyReply, etag: string): boolean {
  reply.header('etag', etag);
  const known = request.headers['if-none-match'];
  if (!known?.split(',').some((t) => t.trim().replace(/^W\//, '') === etag)) return false;
  reply.code(304);
  return true;
}

const within = <T>(ms: number, work: Promise<T>, late: T): Promise<T> =>
  Promise.race([work, new Promise<T>((resolve) => setTimeout(() => resolve(late), ms).unref())]);

/** How this process is doing. Whoever asks has little patience: a database that thinks for two seconds counts as away. */
export async function healthOf({ config, db: database }: Base): Promise<HealthResponse> {
  const answer = database.query('SELECT 1').then(
    () => true,
    () => false,
  );
  const db = await within(2_000, answer, false);
  return { ok: db, version: config.version, db, uptimeS: Math.round(process.uptime()) };
}

const tileNumber = z
  .string()
  .regex(/^(0|[1-9]\d{0,3})$/)
  .refine((n) => Number(n) < 4096, 'must be between 0 and 4095');

export const publicRoutes: Area = ({ app, router, services }) => {
  const { base, live, assets, atlas, limiter } = services;

  router.route('GET /healthz', {
    access: 'public',
    async handler({ reply }) {
      const health = await healthOf(base);
      if (!health.ok) reply.code(503);
      return health;
    },
  });

  router.route('GET /v1/live', {
    access: 'public',
    handler({ request, reply }) {
      reply.header('cache-control', 'public, max-age=60');
      if (alreadyHas(request, reply, `"live-${live.version}"`)) return reply.send();
      return { live: live.config };
    },
  });

  router.route('GET /v1/assets/manifest', {
    access: 'public',
    async handler({ request, reply }) {
      const { signed, manifest } = await assets.open();
      reply.header('cache-control', 'public, max-age=300');
      if (alreadyHas(request, reply, `"${manifest.version.replace(/[^\w.-]/g, '')}-${manifest.createdAt}"`))
        return reply.send();
      return signed;
    },
  });

  /**
   * A file of the list by its SHA-256. Not part of ApiRoutes, because it does not answer with JSON. Guests get it too: the
   * files are no secret, everybody can take them out of the app, and without a token we cannot know who loads what.
   */
  app.get<{ Params: { sha256: string } }>('/v1/assets/files/:sha256', async (request, reply) => {
    // about 140 globes in an hour: whole villages share one address of their mobile network
    limiter.take(`files:${shortAddress(request.ip)}`, { max: 20_000, windowS: 3_600 });
    const path = (await assets.open()).files.get(request.params.sha256);
    if (!path) throw refuse('notFound');
    // the name is the content, so a copy is good for ever
    return reply.sendFile(path, {
      immutable: true,
      maxAge: '365d',
      cacheControl: true,
      etag: false,
      lastModified: false,
      dotfiles: 'deny',
    });
  });

  router.route('GET /v1/atlas/12/:x/:y', {
    access: 'public',
    params: z.object({ x: tileNumber, y: tileNumber }),
    // every phone asks once a day for one to four squares; whole towns share an address of their mobile network
    limits: [{ by: 'network', max: 600, windowS: 3_600 }],
    async handler({ params, request, reply }) {
      const tile = await atlas.tile(Number(params.x), Number(params.y));
      // no copy with a date: an iPhone keeps one, and nothing takes the map around a home out of there when the globe moves. The app asks with its tag
      reply.header('vary', 'accept-encoding');
      if (alreadyHas(request, reply, tile.etag)) return reply.send();
      const accepted = String(request.headers['accept-encoding'] ?? '');
      const encoding = /\bbr\b/.test(accepted) ? 'br' : /\bgzip\b/.test(accepted) ? 'gzip' : null;
      reply.type('application/json; charset=utf-8');
      if (!encoding) return reply.send(await atlas.plain(tile));
      return reply.header('content-encoding', encoding).send(tile[encoding]);
    },
  });
};
