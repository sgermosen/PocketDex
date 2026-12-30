/**
 * A phone without a screen. Everything between the finger and the network is the code of the app: its queue, its patience, its open
 * line, its way to put things right when the server knows better. Only the taps come out of a plan (recorder.ts).
 */
import type { GameContent, LifetimeStats, MemberRole, PlayerState } from '@game/core';
import type { LocalStorage, NetService, RealtimeService } from '../../apps/mobile/src/contracts/services.ts';
import type { Timers } from '../../apps/mobile/src/services/shared/timing.ts';
import { realTimers, sleep } from '../../apps/mobile/src/services/shared/timing.ts';
import { samePlayer } from '../../apps/mobile/src/state/game/same.ts';
import { createGame } from '../../apps/mobile/src/state/game/store.ts';
import type { Game } from '../../apps/mobile/src/state/game/types.ts';
import { hearNotice } from '../../apps/mobile/src/state/hear.ts';
import type { Plan } from './recorder.ts';
import type { Book } from './report.ts';

export interface PhoneDeps {
  playerId: string;
  role: MemberRole;
  net: NetService;
  line?: RealtimeService;
  book: Book;
  tz: number;
  now?(): number;
  timers?: Timers;
}

/** A phone that has to come back by itself waits up to five minutes between two attempts: RETRY in state/game/store.ts. */
const PATIENCE_MS = 12 * 60_000;
/** News of the family reach the others a moment later. */
const NEWS_MS = 2_000;
const LOOKS = 5;

/** Deeds that only grow. Less of them on the server than in the plan: somebody has lost something. */
const DEEDS = ['meters', 'purified', 'wells', 'glowUps', 'matchesWon', 'outings'] as const satisfies ReadonlyArray<
  keyof LifetimeStats
>;
/** Metres are rounded to tenths on their way, and the last steps before sunset may fall on either side of it. */
const ROUNDING = 1;

/** Keeps nothing: a rehearsal never closes the app, and thousands of phones would write all the time. */
const forgetful: LocalStorage = {
  get: async () => null,
  set: async () => undefined,
  remove: async () => undefined,
};

/** Writes down what the server says about every single command. */
function listened(net: NetService, book: Book): NetService {
  const known = new Set<string>();
  const call = (async (route: 'POST /v1/player/sync', options: Parameters<typeof net.call<typeof route>>[1]) => {
    const reply = await net.call(route, options);
    if (route !== 'POST /v1/player/sync') return reply;
    const kinds = new Map(options.body.commands.map(({ id, cmd }) => [id, cmd.type]));
    for (const { id, error } of reply.results) {
      // the answer to a letter that was sent twice counts once
      if (!known.has(id)) book.settled(kinds.get(id) ?? 'unknown', error);
      known.add(id);
    }
    return reply;
  }) as unknown as NetService['call'];
  return { ...net, call };
}

export class Phone {
  readonly game: Game;
  private readonly deps: Required<Omit<PhoneDeps, 'line'>> & Pick<PhoneDeps, 'line'>;
  private readonly net: NetService;
  private plan: Plan | null = null;
  private ids = 0;
  /** Something is just being tapped: it counts for the moment in the plan, even if this program is a little late. */
  private tapAt: number | null = null;

  constructor(deps: PhoneDeps) {
    this.deps = { now: Date.now, timers: realTimers, ...deps };
    const { playerId, role, tz, now, timers } = this.deps;
    this.net = listened(deps.net, deps.book);
    const run = Math.floor(Math.random() * 36 ** 8).toString(36);
    this.game = createGame({
      local: () => forgetful,
      net: () => this.net,
      now: () => this.tapAt ?? now(),
      tz: () => tz,
      id: () => `load-${run}-${++this.ids}`,
      session: () => ({ playerId, role }),
      confirmed: () => role === 'adult',
      // a test build is never too old for a server
      app: () => ({ platform: 'android', version: '0.0.0' }),
      timers,
    });
  }

  get player(): PlayerState {
    return this.game.store.getState().player;
  }
  get content(): GameContent {
    return this.game.store.getState().content;
  }

  /** The app is opened, as in apps/mobile/src/state/start.ts. Resolves when the player is here. */
  async open(): Promise<void> {
    const { net, line } = this.deps;
    const quietly = (job: Promise<unknown>): void => void job.catch(() => undefined);
    await this.game.open('en');
    line?.listen((message) =>
      quietly(
        hearNotice(message, {
          sync: () => this.game.sendSoon(0),
          ask: this.game.ask,
          refresh: async () => void (await net.call('GET /v1/me')),
          refreshApprovals: async () =>
            void (this.deps.role === 'adult' ? await net.call('GET /v1/approvals') : undefined),
          refreshLive: this.game.refreshLive,
        }),
      ),
    );
    line?.connect();
    quietly(net.renew('GET /v1/assets/manifest', {}, null));
    this.game.sendSoon(0);
    quietly(net.call('GET /v1/me'));
    quietly(this.game.refreshLive());
    // an outing that is planned without the player of the server would be the one of somebody else
    const isPlaying = (): boolean => this.game.store.getState().phase === 'playing';
    if (!(await this.until(isPlaying)) && !(await this.until(isPlaying)))
      throw new Error('it could not get in for 24 minutes');
  }

  /** Does everything in the plan, each thing at its time. */
  async play(plan: Plan): Promise<void> {
    const { now, timers, book } = this.deps;
    this.plan = plan;
    this.game.beat(false);
    for (const step of plan.steps) {
      const wait = step.at - now();
      if (wait > 0) await sleep(wait, timers);
      this.tapAt = step.at;
      if (step.do === 'beat') this.game.beat(true);
      else {
        const answer = this.game.store.getState().run(step.cmd);
        if (!answer.ok) book.impossible(step.cmd.type, answer.error);
      }
      this.tapAt = null;
    }
  }

  /** The last things are on their way. false: they did not get through, however long we waited. */
  async settle(): Promise<boolean> {
    await this.game.settle();
    return this.until(() => this.game.store.getState().sync === 'synced');
  }

  /** Do phone and server say the same, and is everything there that was played? null = nothing is missing. */
  async compare(): Promise<string | null> {
    const { timers, book } = this.deps;
    let problem: string | null = null;
    for (let look = 0; look < LOOKS; look++) {
      if (look > 0) {
        // somebody else of the family may just have done something for all of them. Whose line is closed hears of it with the next beat
        await sleep(NEWS_MS, timers);
        this.game.sendSoon(0);
      }
      const isThere = await this.settle();
      const { state } = await this.net.call('GET /v1/player');
      problem = isThere ? this.missing(state) : 'the server has not taken what was waiting on the phone';
      if (!problem) break;
    }
    book.finished++;
    if (problem) book.lost.push(problem);
    return problem;
  }

  private missing(server: PlayerState): string | null {
    if (this.plan)
      for (const deed of DEEDS) {
        const [planned, there] = [this.plan.end.stats[deed], server.stats[deed]];
        if (there < planned - (deed === 'meters' ? ROUNDING : 0)) return `${deed}: ${there} instead of ${planned}`;
      }
    if (samePlayer(this.player, server)) return null;
    const parts = (Object.keys(server) as Array<keyof PlayerState>).filter(
      (key) => !samePlayer({ part: this.player[key] }, { part: server[key] }),
    );
    return `phone and server differ in ${parts.join(', ')}`;
  }

  close(): void {
    this.deps.line?.close();
  }

  private async until(isTrue: () => boolean): Promise<boolean> {
    const { now, timers } = this.deps;
    for (const end = now() + PATIENCE_MS; now() < end; await sleep(250, timers)) if (isTrue()) return true;
    return isTrue();
  }
}
