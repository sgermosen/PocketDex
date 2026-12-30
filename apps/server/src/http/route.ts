/**
 * Registers one route of the shared contract. The compiler checks path, body, query, parameters and reply against
 * ApiRoutes in packages/core/src/routes.ts; this file does everything that every route needs: limits, session,
 * signature, role, privacy guard, validation and proof. See apps/server/README.md for an example.
 */
import type { MemberRole, RouteBody, RouteId, RouteParams, RouteQuery, RouteReply } from '@game/core';
import { HEADERS, PROOF_ROUTES } from '@game/core';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { deviceId } from '../routes/schemas.ts';
import type { Devices } from '../services/devices.ts';
import type { OldApps } from '../services/old-apps.ts';
import type { PlayerSession, Sessions } from '../services/sessions.ts';
import { readBody, SMALL_BODY, USUAL_BODY } from './bodies.ts';
import { parentOnly, refuse } from './errors.ts';
import type { Allowance, Limiter } from './limits.ts';
import { shortAddress } from './network.ts';
import type { KnownWord } from './privacy.ts';
import { refusePlaces } from './privacy.ts';
import type { SignedRequest } from './signature.ts';
import { readSignature } from './signature.ts';
import { refuseBrokenTexts } from './texts.ts';

/**
 * public: no session. player: signed session of anybody. adult: signed session of a grown-up.
 * proof: like player. All PROOF_ROUTES also need an integrity proof, whatever their access is.
 */
export type Access = 'public' | 'player' | 'adult' | 'proof';

/**
 * Access rule of another area, for example the admin console. Returns its own kind of session or throws. It is told
 * which route it stands in front of, so that nobody has to repeat, and get wrong, what this route needs.
 */
export type Guard<S extends { id: string }> = (signed: SignedRequest, network: string, route: RouteId) => Promise<S>;
type AnyGuard = Guard<{ id: string }>;

export type SessionOf<A> = A extends 'public' ? null : A extends Guard<infer S> ? S : PlayerSession;

export interface Limit extends Allowance {
  /** device: the phone of the session, or `deviceId` in the body of a public route. */
  by: 'session' | 'family' | 'device' | 'network';
}
/** What there is to count behind each kind of access. */
const COUNTABLE: Record<'public' | 'guard' | 'player', ReadonlyArray<Limit['by']>> = {
  public: ['network', 'device'],
  guard: ['network', 'session'],
  player: ['network', 'device', 'session', 'family'],
};

export interface Call<R extends RouteId, A> {
  body: RouteBody<R>;
  query: RouteQuery<R>;
  params: RouteParams<R>;
  session: SessionOf<A>;
  /** Shortened network address, for limits only. */
  network: string;
  request: FastifyRequest;
  reply: FastifyReply;
}

type BodyOf<R extends RouteId> = [RouteBody<R>] extends [undefined]
  ? { body?: undefined }
  : { body: z.ZodType<RouteBody<R>> };
type QueryOf<R extends RouteId> = [RouteQuery<R>] extends [undefined]
  ? { query?: undefined }
  : { query: z.ZodType<RouteQuery<R>> };

/** Who may come in although others with the same session have to wait. */
interface Exceptions {
  /** Also works for players that the support team has paused, and with every app: nobody loses a right with an old one. */
  whileSuspended?: boolean;
  /** Also works with an app that is too old to play along: what protects a child, and what somebody has paid for. */
  fromOldApps?: boolean;
}

export type RouteOptions<R extends RouteId, A extends Access | AnyGuard> = BodyOf<R> &
  QueryOf<R> &
  Exceptions & {
    access: A;
    /** Without a schema every parameter called 'id' must be a UUID. */
    params?: z.ZodType<RouteParams<R>>;
    /** On top of the general limits. */
    limits?: Limit[];
    /** Bytes. Default 16 KB for a public route, 256 KB with a session. */
    bodyLimit?: number;
    /** Return `reply` when it was already used, for example for a 304. */
    handler: (call: Call<R, A>) => Promise<RouteReply<R> | FastifyReply> | RouteReply<R> | FastifyReply;
  };

export interface Router {
  route<R extends RouteId, A extends Access | AnyGuard>(id: R, options: RouteOptions<R, A>): void;
  /** Routes that exist so far. */
  readonly registered: ReadonlySet<RouteId>;
}

export interface RouterParts {
  sessions: Sessions;
  devices: Devices;
  limiter: Limiter;
  oldApps: Pick<OldApps, 'refuse'>;
  /** Names of our own content that only look like places, such as a creature called "street-musician". */
  isOurWord: KnownWord;
}

/** For everybody, besides the limits of a route. The one per network is in app.ts, because it counts every request. */
const GENERAL = {
  session: { max: 240, windowS: 60 },
  family: { max: 900, windowS: 60 },
} as const;

const UUID_PARAMS = z.object({ id: z.uuid() }).partial().catchall(z.string().max(100));
const proofRoutes: ReadonlySet<string> = new Set(PROOF_ROUTES);

/** Without a session a phone says itself which one it is. Whatever does not look like that is refused and never kept. */
const phoneIn = (sent: unknown): string | undefined =>
  deviceId.safeParse((sent as { deviceId?: unknown } | undefined)?.deviceId).data;

export function createRouter(
  app: FastifyInstance,
  { sessions, devices, limiter, oldApps, isOurWord }: RouterParts,
): Router {
  const registered = new Set<RouteId>();

  async function openSession(
    access: Exclude<Access, 'public'>,
    request: FastifyRequest,
    { whileSuspended = false, fromOldApps = whileSuspended }: Exceptions,
  ) {
    const { session, requestHash } = await sessions.authenticate(readSignature(request));
    limiter.take(`all:session:${session.id}`, GENERAL.session);
    limiter.take(`all:family:${session.familyId}`, GENERAL.family);
    if (session.suspended && !whileSuspended) throw refuse('suspended');
    if (!fromOldApps) await oldApps.refuse(request.headers[HEADERS.client], session.familyId);
    if (access === 'adult' && session.role !== ('adult' satisfies MemberRole)) throw parentOnly();
    return { session, requestHash };
  }

  return {
    registered,
    route<R extends RouteId, A extends Access | AnyGuard>(id: R, options: RouteOptions<R, A>) {
      const [method, url] = id.split(' ') as [string, string];
      const needsProof = proofRoutes.has(id);
      const access: Access | AnyGuard = options.access;
      const kind = typeof access === 'function' ? 'guard' : access === 'public' ? 'public' : 'player';
      if (access === 'proof' && !needsProof)
        throw new Error(`${id} is not in PROOF_ROUTES, so the app would not send a proof`);
      if (needsProof && kind !== 'player') throw new Error(`${id} needs the session of a player`);
      // otherwise it would find nothing to count and be skipped without a word
      for (const { by } of options.limits ?? [])
        if (!COUNTABLE[kind].includes(by)) throw new Error(`${id} has no ${by} that a limit could count`);
      registered.add(id);
      const count = (by: Limit['by'], key: string | undefined): void => {
        for (const limit of options.limits ?? []) if (key && limit.by === by) limiter.take(`${id}:${by}:${key}`, limit);
      };

      app.route({
        method,
        url,
        bodyLimit: options.bodyLimit ?? (access === 'public' ? SMALL_BODY : USUAL_BODY),
        async handler(request, reply) {
          const network = shortAddress(request.ip);
          let player: Awaited<ReturnType<typeof openSession>> | null = null;
          let session: { id: string } | null = null;
          if (typeof access === 'function') {
            session = await access(readSignature(request), network, id);
            limiter.take(`all:session:${session.id}`, GENERAL.session);
          } else if (access !== 'public') {
            player = await openSession(access, request, options);
            session = player.session;
          }

          count('network', network);
          count('session', session?.id);
          count('family', player?.session.familyId);
          count('device', player?.session.device.id);
          // nobody has read the body until here
          const sent = await readBody(request);
          if (!session) count('device', phoneIn(sent));

          refusePlaces(sent, isOurWord);
          refusePlaces(request.query, isOurWord);
          // in the console a colleague pastes texts from anywhere: there the schemas clean them
          if (kind !== 'guard') refuseBrokenTexts(sent, request.query, request.params);
          const body = options.body?.parse(sent);
          const query = options.query?.parse(request.query);
          const params = (options.params ?? UUID_PARAMS).parse(request.params);
          // last, because a proof works only once and costs a call to Apple or Google
          if (needsProof && player)
            await devices.checkProof(player.session, request.headers[HEADERS.integrity], player.requestHash);

          const call = { body, query, params, session, network, request, reply } as unknown as Call<R, A>;
          return options.handler(call);
        },
      });
    },
  };
}
