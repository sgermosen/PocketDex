/** Talks to the server exactly like the app: registers, solves work challenges, signs, adds proofs. */
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import type {
  ApiError,
  ApiRoutes,
  ChallengeResponse,
  Command,
  DevicePlatform,
  MemberRole,
  PlayerResponse,
  QueuedCommand,
  RouteId,
  RouteParams,
  RouteReply,
  SessionInfo,
  SyncResponse,
  WorkAnswer,
} from '@game/core';
import { canonicalRequest, DEV_INTEGRITY_KEY, HEADERS, PROOF_ROUTES, routeUrl } from '@game/core';
import type { FastifyInstance } from 'fastify';
import { zeroBits } from '../../src/services/devices.ts';

export interface Answer<T> {
  status: number;
  body: T;
  /** ApiError.error, or undefined when everything went well. */
  error: string | undefined;
  headers: Record<string, string | string[] | number | undefined>;
}

/** Everything that an attacker may want to change about a request. */
export interface Tampering {
  timestamp?: number;
  nonce?: string;
  signature?: string;
  /** Body that is signed, while another one is sent. */
  signedBody?: unknown;
  secret?: string;
  token?: string;
  /** Raw value of the proof header. null: no proof although the route needs one. */
  proof?: string | null;
  headers?: Record<string, string>;
}

type Part<R extends RouteId, K extends string> = ApiRoutes[R] extends Record<K, infer V> ? V : never;
export interface CallOptions<R extends RouteId> extends Tampering {
  body?: Part<R, 'body'>;
  params?: Partial<RouteParams<R>>;
  query?: Record<string, string>;
}

const sha256 = (data: string | Buffer): Buffer => createHash('sha256').update(data).digest();
const needsProof: ReadonlySet<string> = new Set(PROOF_ROUTES);

export const devProof = (requestHash: Buffer, key = DEV_INTEGRITY_KEY): string =>
  Buffer.from(
    JSON.stringify({ kind: 'dev', mac: createHmac('sha256', key).update(requestHash).digest('base64url') }),
  ).toString('base64url');

export function solve({ challenge, difficulty }: ChallengeResponse): WorkAnswer {
  for (let i = 0; ; i++)
    if (zeroBits(sha256(`${challenge}:${i}`)) >= difficulty) return { challenge, answer: String(i) };
}

/** An answer that is surely wrong. Tests ask for so little work that an invented one is right once in sixteen times. */
export function fail({ challenge, difficulty }: ChallengeResponse): WorkAnswer {
  for (let i = 0; ; i++)
    if (zeroBits(sha256(`${challenge}:${i}`)) < difficulty) return { challenge, answer: String(i) };
}

/** Phones of one test all come from different networks, unless a test wants the opposite. */
let networks = 0;

export class Phone {
  readonly deviceId = randomUUID();
  readonly address = `10.${(networks >> 8) & 255}.${networks++ & 255}.7`;
  session: SessionInfo | null = null;
  email = '';
  password = '';
  readonly app: FastifyInstance;
  readonly now: () => number;
  readonly platform: DevicePlatform;
  /** Of the app. An update changes nothing else. */
  version = '1.0.0';

  constructor(app: FastifyInstance, now: () => number, platform: DevicePlatform = 'web') {
    this.app = app;
    this.now = now;
    this.platform = platform;
  }

  get id(): string {
    return this.session!.playerId;
  }
  get role(): MemberRole {
    return this.session!.role;
  }

  /** Any request. Signed when somebody is logged in on this phone. */
  async send<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
    options: Tampering & { needsProof?: boolean } = {},
  ): Promise<Answer<T>> {
    const text = body === undefined ? '' : JSON.stringify(body);
    const headers: Record<string, string> = {
      ...(text ? { 'content-type': 'application/json' } : {}),
      [HEADERS.client]: `${this.platform}/${this.version}`,
    };
    const token = options.token ?? this.session?.token;
    if (token) {
      const signed = options.signedBody === undefined ? text : JSON.stringify(options.signedBody);
      const timestamp = String(options.timestamp ?? this.now());
      const nonce = options.nonce ?? randomBytes(16).toString('hex');
      const request = canonicalRequest(method, path, timestamp, nonce, signed ? sha256(signed).toString('hex') : '');
      headers.authorization = `Bearer ${token}`;
      headers[HEADERS.timestamp] = timestamp;
      headers[HEADERS.nonce] = nonce;
      headers[HEADERS.signature] =
        options.signature ??
        createHmac('sha256', options.secret ?? this.session?.secret ?? '')
          .update(request)
          .digest('base64url');
      const proof =
        options.proof === undefined ? (options.needsProof ? devProof(sha256(request)) : null) : options.proof;
      if (proof !== null) headers[HEADERS.integrity] = proof;
    }
    const reply = await this.app.inject({
      method: method as 'GET',
      url: path,
      remoteAddress: this.address,
      headers: { ...headers, ...options.headers },
      ...(text ? { payload: text } : {}),
    });
    const json = String(reply.headers['content-type'] ?? '').startsWith('application/json');
    const answer = (json && reply.body ? JSON.parse(reply.body) : reply.body) as T;
    return {
      status: reply.statusCode,
      body: answer,
      error: reply.statusCode >= 400 ? (answer as ApiError).error : undefined,
      headers: reply.headers,
    };
  }

  /** One route of the contract. */
  call<R extends RouteId>(
    route: R,
    { body, params, query, ...tampering }: CallOptions<R> = {},
  ): Promise<Answer<RouteReply<R>>> {
    const [method, path] = routeUrl(route, params, query);
    return this.send<RouteReply<R>>(method, path, body, { needsProof: needsProof.has(route), ...tampering });
  }

  /** The same for requests that have to work. */
  async ok<R extends RouteId>(route: R, options: CallOptions<R> = {}): Promise<RouteReply<R>> {
    const answer = await this.call(route, options);
    if (answer.status !== 200) throw new Error(`${route}: ${answer.status} ${JSON.stringify(answer.body)}`);
    return answer.body;
  }

  /** The code with which one more grown-up joins the family of this one. */
  async invite(): Promise<string> {
    return (await this.ok('POST /v1/family/invite', { body: { password: this.password } })).code;
  }

  async work(): Promise<WorkAnswer> {
    return solve(await this.ok('POST /v1/device/challenge', { body: { deviceId: this.deviceId } }));
  }

  // ---------------------------------------------------------------- playing

  private commands = 0;
  /** Puts commands into the form of the queue on the phone. */
  queue(cmds: Command[], at: number = this.now(), tz = 0): QueuedCommand[] {
    return cmds.map((cmd) => ({ id: `cmd-${this.deviceId.slice(0, 8)}-${++this.commands}`, at, tz, cmd }));
  }

  sync(rev: number, commands: QueuedCommand[]): Promise<Answer<SyncResponse>> {
    return this.call('POST /v1/player/sync', { body: { rev, commands } });
  }

  /** Loads, plays, and returns the state of the server. */
  async play(...cmds: Command[]): Promise<PlayerResponse & { results: SyncResponse['results'] }> {
    const before = await this.ok('GET /v1/player');
    const { results } = await this.ok('POST /v1/player/sync', {
      body: { rev: before.rev, commands: this.queue(cmds) },
    });
    return { ...(await this.ok('GET /v1/player')), results };
  }
}
