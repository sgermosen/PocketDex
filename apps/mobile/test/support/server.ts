/**
 * The part of the server that talks about one player, with the same rules and the same promises as apps/server: known
 * command ids are never run twice, and the full state comes back when phone and server do not agree.
 */
import { contentWith } from '@game/content';
import type {
  ApiError,
  GameErrorCode,
  LiveConfig,
  PlayerResponse,
  PlayerState,
  RouteId,
  SyncRequest,
  SyncResponse,
} from '@game/core';
import { BALANCE, DEFAULT_LIVE, execute, isSystemCommand, newPlayer } from '@game/core';
import type { NetService } from '../../src/contracts/services.ts';
import { NetError } from '../../src/contracts/services.ts';
import { createListeners } from '../../src/services/shared/listeners.ts';

type Outcome = SyncResponse['results'][number];
/** What an app may ask that is too old for everything else. */
const FROM_OLD_APPS: ReadonlySet<RouteId> = new Set(['GET /v1/live', 'GET /v1/me', 'POST /v1/shop/orders/:id/confirm']);
interface Options {
  body?: unknown;
  params?: Record<string, string>;
}

export class PretendServer {
  state: PlayerState;
  rev = 1;
  live: LiveConfig = DEFAULT_LIVE;
  parent = true;
  imported = false;
  /** Every request that arrived, also those whose answer got lost. */
  readonly requests: Array<{ route: RouteId; body: unknown }> = [];
  /** Runs before a request is answered: a test can throw a NetError or wait. */
  before: (route: RouteId, body: unknown) => void | Promise<void> = () => undefined;
  clock: () => number = () => Number.POSITIVE_INFINITY;
  /** Every signed answer has the time in it. */
  tellTime: (written: number) => void = () => undefined;
  /** Runs while an answer is on its way: a test can let the phone sleep. */
  onTheWay: () => void = () => undefined;
  /** The work is done, but the phone never hears about it. */
  loseReplies = 0;
  /** The app of this phone is too old for the server, which says so and gives this along. null = it is fine. */
  outdated: NonNullable<ApiError['alone']> | null = null;
  readonly routes: Partial<Record<RouteId, (options: Options) => unknown>> = {};
  private readonly known = new Map<string, Outcome>();
  private readonly changes = createListeners<[boolean]>();
  private isOnline = true;
  /** As in apps/server/src/services/guard.ts: the time never goes back, and nobody meets twenty Brumigos at once. */
  private readonly guard = { at: 0, meets: BALANCE.trust.encounterBurst as number };

  constructor(id = 'player-1', now = Date.parse('2026-10-14T08:00:00Z')) {
    this.state = {
      ...newPlayer(contentWith(this.live), { id, now, guest: false }),
      seeds: { '2026-10-14': 7, '2026-10-15': 8 },
    };
  }

  get online(): boolean {
    return this.isOnline;
  }
  set online(next: boolean) {
    if (next === this.isOnline) return;
    this.isOnline = next;
    this.changes.emit(next);
  }

  /** Something happens without this phone: another phone of the family, a gift, a purchase. */
  change(run: (state: PlayerState) => PlayerState): void {
    this.state = run(this.state);
    this.rev++;
  }

  readonly net: NetService = {
    call: ((route: RouteId, options: Options = {}) => this.answer(route, options)) as NetService['call'],
    renew: (async (route: RouteId, options: Options, known: string | null) => {
      const reply = await this.answer(route, options);
      const tag = `"${JSON.stringify(reply)}"`;
      return tag === known ? null : { reply, tag };
    }) as NetService['renew'],
    online: () => this.isOnline,
    onOnline: (listener) => this.changes.add(listener),
  };

  count(route: RouteId): number {
    return this.requests.filter((r) => r.route === route).length;
  }
  /** Types of all commands that arrived, request by request. */
  get letters(): string[][] {
    return this.requests
      .filter((r) => r.route === 'POST /v1/player/sync')
      .map((r) => (r.body as SyncRequest).commands.map((c) => c.cmd.type));
  }

  private async answer(route: RouteId, options: Options): Promise<unknown> {
    if (!this.isOnline) throw new NetError('offline', 'The server cannot be reached');
    // what travels is text
    const body: unknown = options.body === undefined ? undefined : JSON.parse(JSON.stringify(options.body));
    this.requests.push({ route, body });
    await this.before(route, body);
    if (this.outdated && !FROM_OLD_APPS.has(route)) {
      this.tellTime(this.clock());
      const alone = JSON.parse(JSON.stringify(this.outdated)) as typeof this.outdated;
      throw new NetError('outdated', 'This app is too old', 426, undefined, alone);
    }
    const reply = this.work(route, { ...options, body });
    const written = this.clock();
    this.onTheWay();
    if (this.loseReplies > 0) {
      this.loseReplies--;
      throw new NetError('timeout', 'The server did not answer in time');
    }
    if (route !== 'GET /v1/live') this.tellTime(written);
    return reply === undefined ? undefined : JSON.parse(JSON.stringify(reply));
  }

  private work(route: RouteId, options: Options): unknown {
    const own = this.routes[route];
    if (own) return own(options);
    switch (route) {
      case 'GET /v1/live':
        return { live: this.live };
      case 'GET /v1/player':
        return this.view();
      case 'POST /v1/player/import':
        return this.import((options.body as { state: PlayerState }).state);
      case 'POST /v1/player/sync':
        return this.sync(options.body as SyncRequest);
      default:
        throw new NetError('notFound', `No answer for ${route}`, 404);
    }
  }

  private believe(at: number): number {
    const { guard } = this;
    const now = Math.max(at, guard.at);
    const { encounterBurst, encounterMs } = BALANCE.trust;
    guard.meets = Math.min(encounterBurst, guard.meets + (now - guard.at) / encounterMs);
    guard.at = now;
    return now;
  }

  view(): PlayerResponse {
    return { state: this.state, rev: this.rev, live: this.live };
  }

  private import(save: PlayerState): PlayerResponse {
    if (this.imported) throw new NetError('alreadyImported', '', 409);
    if (!save.guest) throw new NetError('importRefused', '', 409);
    this.imported = true;
    this.state = {
      ...save,
      id: this.state.id,
      guest: false,
      seeds: this.state.seeds,
      wallet: { ...save.wallet, buttons: Math.min(save.wallet.buttons, 1_000) },
    };
    this.rev++;
    return this.view();
  }

  private sync({ rev, commands }: SyncRequest): SyncResponse {
    let replace = rev !== this.rev;
    let fresh = false;
    const content = contentWith(this.live);
    const results = commands.map(({ id, at, tz, cmd, shownAt = at }): Outcome => {
      const earlier = this.known.get(id);
      if (earlier) return earlier;
      fresh = true;
      let error: GameErrorCode | null = null;
      if (isSystemCommand(cmd)) error = 'forbidden';
      else if (at > this.clock() + BALANCE.trust.futureMs) error = 'invalid';
      else {
        const now = this.believe(at);
        if (now !== at) replace = true;
        const tooFast = cmd.type === 'purify.start' && this.guard.meets < 1;
        if (cmd.type === 'purify.start' && !tooFast) this.guard.meets--;
        const result = tooFast
          ? ({ ok: false, error: 'notReady' } as const)
          : execute(this.state, cmd, { now, tz, content, shownAt, parent: this.parent });
        if (result.ok) this.state = result.state;
        else error = result.error;
      }
      const outcome: Outcome = error ? { id, ok: false, error } : { id, ok: true };
      this.known.set(id, outcome);
      return outcome;
    });
    if (results.some((r) => !r.ok)) replace = true;
    if (fresh) this.rev++;
    return { rev: this.rev, results, ...(replace ? { state: this.state } : {}), liveVersion: this.live.version };
  }
}
