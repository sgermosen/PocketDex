/** The game store of one phone together with a pretend server, clock and storage. */
import type { Command, MemberRole, Result } from '@game/core';
import type { GameClock } from '../../src/services/shared/clock.ts';
import { createClock } from '../../src/services/shared/clock.ts';
import { samePlayer } from '../../src/state/game/same.ts';
import { createGame } from '../../src/state/game/store.ts';
import type { Game } from '../../src/state/game/types.ts';
import { MemoryLocal } from './memory.ts';
import { PretendServer } from './server.ts';
import { ManualTime, settled } from './time.ts';

export class Phone {
  readonly time: ManualTime;
  readonly server: PretendServer;
  readonly local: MemoryLocal;
  session: { playerId: string; role: MemberRole } | null = null;
  /** The address of the account is confirmed. */
  confirmed = false;
  testing: { sandbox: boolean } | null = null;
  /** How often the server has said that this account is paused. */
  pauses = 0;
  /** How often the game of this phone had to wait outside of the account. */
  outside = 0;
  /** The clock of this phone is wrong by so many milliseconds. The game learns the right time from the server. */
  ahead = 0;
  /** What it adds to UTC, in minutes. */
  tz = 0;
  /** Of the app. restart() with another one is what an update does. */
  version = '1.0.0';
  clock: GameClock;
  game: Game;
  private ids = 0;
  private readonly name: string;

  constructor({
    server = new PretendServer(),
    time = new ManualTime(),
    local = new MemoryLocal(),
    name = 'a',
  }: Partial<Pick<Phone, 'server' | 'time' | 'local'>> & { name?: string } = {}) {
    this.server = server;
    this.time = time;
    this.local = local;
    this.name = name;
    this.server.clock = () => time.now;
    this.server.tellTime = (written) => {
      const wrongBy = written - this.clock.clock.now();
      if (Math.abs(wrongBy) > 20_000) this.clock.correctClock(wrongBy);
    };
    this.clock = this.wake();
    this.game = this.start();
  }

  private wake(): GameClock {
    return createClock({ now: () => this.time.now + this.ahead, tz: () => this.tz }, this.local, {
      get: async () => (this.session ? 'a session' : null),
    });
  }
  private start(): Game {
    return createGame({
      local: () => this.local,
      net: () => this.server.net,
      now: () => this.clock.clock.now(),
      tz: () => this.clock.clock.tz(),
      notBefore: (time, atLeast) => this.clock.notBefore(time, atLeast),
      aheadBy: () => this.clock.aheadBy(),
      id: () => `${this.name}-command-${++this.ids}`,
      app: () => ({ platform: 'ios', version: this.version }),
      session: () => this.session,
      confirmed: () => this.confirmed,
      paused: () => {
        this.pauses++;
      },
      stayedOutside: () => {
        this.outside++;
      },
      timers: this.time,
      testing: () => this.testing,
    });
  }
  /** Signed in as the player of the server. */
  async signIn(role: MemberRole = 'adult'): Promise<void> {
    this.session = { playerId: this.server.state.id, role };
    await this.game.open('en');
    await this.time.pass(1);
  }
  /** The app is closed and opened again. Only what was saved is still there. */
  async restart(): Promise<void> {
    this.clock = this.wake();
    this.game = this.start();
    await this.game.open('en');
  }

  get store() {
    return this.game.store.getState();
  }
  get player() {
    return this.store.player;
  }
  run(command: Command, options?: { parent?: boolean }): Result {
    return this.store.run(command, options);
  }
  walk(meters: number): Result {
    return this.run({ type: 'walk', meters, ms: Math.round(meters * 800), mode: 'steps', ring: 0 });
  }
  /** Phone and server have the same player. */
  get agrees(): boolean {
    return samePlayer(this.player, JSON.parse(JSON.stringify(this.server.state)) as object);
  }
  settled = settled;
}
