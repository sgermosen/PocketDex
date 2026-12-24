/**
 * Puts the HTTP server together. Everything it needs comes in as a parameter, so tests build the real thing with an
 * embedded database and pretend stores, and talk to it with app.inject().
 */
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import files from '@fastify/static';
import { HEADERS } from '@game/core';
import type { FastifyInstance } from 'fastify';
import Fastify, { LogController } from 'fastify';
import type { Adapters } from './adapters.ts';
import type { ServerConfig } from './config.ts';
import type { Db } from './db/index.ts';
import { HttpError, refuse, sendError } from './http/errors.ts';
import { loggerOptions, logRequests } from './http/log.ts';
import { shortAddress, trustHops } from './http/network.ts';
import { ourWords } from './http/our-words.ts';
import { createRouter } from './http/route.ts';
import { addJobs } from './jobs/index.ts';
import type { ServerClock } from './lib/clock.ts';
import { systemClock } from './lib/clock.ts';
import { sha256Hex } from './lib/crypto.ts';
import { registerAreas } from './routes/index.ts';
import type { Base } from './services/base.ts';
import type { Services } from './services/index.ts';
import { createServices } from './services/index.ts';

export interface AppDeps {
  /** Open and migrated. Whoever opened it closes it after the app. */
  db: Db;
  /** A function gets the log of the server, so that adapters can report problems. */
  adapters: Adapters | ((log: Base['log']) => Adapters);
  clock?: ServerClock;
  /** Where log lines go instead of the terminal. */
  logStream?: { write(line: string): void };
}

declare module 'fastify' {
  interface FastifyInstance {
    services: Services;
  }
}

/** Whole villages share one address of a mobile network, so this only stops floods. */
const PER_NETWORK = { max: 3_000, windowS: 60 };

/** The console is a web page of ours, everything else of this server is data. */
const CONSOLE_POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export async function buildApp(
  config: ServerConfig,
  { db, adapters, clock = systemClock, logStream }: AppDeps,
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: loggerOptions(config, logStream),
    // our own line per request is written in http/log.ts
    logController: new LogController({ disableRequestLogging: true }),
    trustProxy: typeof config.trustProxy === 'number' ? trustHops(config.trustProxy) : config.trustProxy,
    bodyLimit: 256 * 1024,
    genReqId: () => randomBytes(8).toString('base64url'),
    requestTimeout: 60_000,
    // longer than the pause that a load balancer in front keeps its lines open
    keepAliveTimeout: 75_000,
  });
  const services = createServices(
    config,
    db,
    typeof adapters === 'function' ? adapters(app.log) : adapters,
    clock,
    app.log,
  );
  app.decorate('services', services);

  app.setErrorHandler(sendError);
  app.setNotFoundHandler(() => {
    throw refuse('notFound');
  });
  logRequests(app);
  readBodies(app);
  await protect(app, config, services);
  await serveFiles(app, config);

  const router = createRouter(app, { ...services, isOurWord: ourWords(() => services.live.content) });
  addJobs(services);
  await registerAreas({ app, router, services });

  await services.live.start();
  await services.notices.start();
  app.addHook('onClose', async () => {
    await services.jobs.stop();
    await services.background.idle();
    await services.outbox.idle();
    await services.live.close();
    await services.notices.close();
  });
  return app;
}

/** JSON only. The hash of the raw bytes is part of the signature, so it is taken before anything is parsed. */
function readBodies(app: FastifyInstance): void {
  const parse = app.getDefaultJsonParser('error', 'error');
  app.decorateRequest('bodyHash', '');
  app.removeAllContentTypeParsers();
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (request, body, done) => {
    const bytes = body as Buffer;
    if (!bytes.length) return done(null, undefined);
    request.bodyHash = sha256Hex(bytes);
    parse(request, bytes.toString('utf8'), done);
  });
}

async function protect(app: FastifyInstance, config: ServerConfig, { limiter }: Services): Promise<void> {
  const origins = new Set(config.origins);
  app.addHook('onRequest', async (request) => {
    limiter.take(`all:network:${shortAddress(request.ip)}`, PER_NETWORK);
    // phones send no origin, or our own address when they open a WebSocket
    const { origin } = request.headers;
    if (origin && !origins.has(origin) && URL.parse(origin)?.host !== request.host)
      throw new HttpError(403, 'forbidden', 'This website may not use the API');
  });
  app.addHook('onSend', async (_, reply) => {
    if (!reply.hasHeader('cache-control')) reply.header('cache-control', 'no-store');
  });
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] },
    },
    strictTransportSecurity: config.publicUrl.startsWith('https://')
      ? { maxAge: 31_536_000, includeSubDomains: false }
      : false,
    referrerPolicy: { policy: 'no-referrer' },
  });
  await app.register(cors, {
    origin: config.origins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['content-type', 'authorization', 'if-none-match', ...Object.values(HEADERS)],
    // the app learns the right time from the Date header
    exposedHeaders: ['date', 'etag', 'retry-after'],
    maxAge: 600,
  });
}

async function serveFiles(app: FastifyInstance, config: ServerConfig): Promise<void> {
  await app.register(files, { root: config.assetsDir, serve: false, suppressWarning: true });
  if (!existsSync(config.adminDir)) return;
  await app.register(files, {
    root: config.adminDir,
    prefix: '/admin/',
    decorateReply: false,
    redirect: true,
    cacheControl: false,
    setHeaders(reply, path) {
      reply.header('content-security-policy', CONSOLE_POLICY);
      // the build puts a hash into the names of these files
      reply.header('cache-control', /[\\/]assets[\\/]/.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });
}
