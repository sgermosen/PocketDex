/**
 * Cheer-Offs of a whole table. The rules are the ones of core, and the match runs only here: phones say what they do
 * and hear what happened. Everything runs in the turn of the table (parties.ts).
 */
import type { MatchAction, PlayerState, RealmDef, ServerMessage, StageDef } from '@game/core';
import {
  autoAction,
  BALANCE,
  createMatch,
  currentStage,
  familySetup,
  GameError,
  goalMet,
  leaveLane,
  matchFlag,
  matchOpen,
  peekStage,
  playMatch,
} from '@game/core';
import { refuse, refuseGame } from '../http/errors.ts';
import type { Background } from '../lib/background.ts';
import { newSeed } from '../lib/ids.ts';
import type { Base } from './base.ts';
import type { Lines, Spoken } from './lines.ts';
import type { LiveStore } from './live.ts';
import type { Game, Seat, Table } from './party-table.ts';
import type { Players } from './players.ts';

/** Somebody has put the phone away, and everybody else's friends are resting: after this time the server plays on. */
const ASLEEP_MS = 60_000;
/** One move every two seconds, a little less because the clock ticks once a second. */
const HELP_EVERY_MS = 1_900;
/** The database may be away for a moment when a family has just won. */
const BOOK_FOR_MS = 60_000;

/** A won Cheer-Off that is not written down yet. */
interface Win {
  stage: string;
  players: string[];
  until: number;
  busy: boolean;
  /** The last transaction that tried. */
  transaction: string | null;
}

export interface CheerOffParts {
  base: Base;
  lines: Lines;
  players: Players;
  live: LiveStore;
  background: Background;
  /** To all phones of this player. */
  tell: (playerId: string, message: ServerMessage) => void;
  /** Does this player still sit here? Who has moved to another table may keep the old seat for a moment. */
  sits: (table: Table, playerId: string) => boolean;
}

/** Something that cannot be done now, or not any more. */
const notReady = (message: string) => refuseGame('notReady', message);

export class CheerOffs {
  private readonly p: CheerOffParts;
  private readonly wins = new Set<Win>();

  constructor(parts: CheerOffParts) {
    this.p = parts;
  }

  /** What a phone has to know besides who sits there. Who has no lane plays the next one. */
  view(table: Table, playerId: string): ServerMessage | null {
    const { game, stage } = table;
    if (!game) return stage ? this.room(table, stage) : null;
    const lane = game.lanes.indexOf(playerId);
    return lane < 0 ? null : { t: 'coop.start', stage: game.stage, match: game.match, lane };
  }

  heard(table: Table, seat: Seat, message: Extract<Spoken, { t: `coop.${string}` }>): Promise<void> | void {
    if (message.t === 'coop.act') return this.act(table, seat, message.action);
    const host = table.seats[0] === seat;
    if (!host && message.t !== 'coop.ready') throw refuseGame('forbidden', 'The host does this');
    if (table.game) throw notReady('A Cheer-Off is running');
    if (message.t === 'coop.open') return this.open(table, seat, message.stage);
    if (message.t === 'coop.ready') return this.ready(table, seat, message.uids);
    return this.begin(table);
  }

  // ---------------------------------------------------------------- before

  private room(table: Table, stage: string): ServerMessage {
    return { t: 'coop.room', stage, ready: table.seats.filter((s) => s.uids.length).map((s) => s.member.playerId) };
  }

  private tellRoom(table: Table): void {
    if (table.stage) this.tellAll(table, this.room(table, table.stage));
  }

  private tellAll(table: Table, message: ServerMessage): void {
    for (const { member } of table.seats)
      if (this.p.sits(table, member.playerId)) this.p.tell(member.playerId, message);
  }

  private stateOf = async ({ member }: Seat): Promise<PlayerState> =>
    (await this.p.players.read(this.p.base.db, member.playerId)).state;

  private find(stage: string): { realm: RealmDef; def: StageDef & { match: NonNullable<StageDef['match']> } } | null {
    for (const realm of this.p.live.content.realms)
      for (const def of realm.stages)
        if (def.id === stage && def.match) return { realm, def: { ...def, match: def.match } };
    return null;
  }

  /** Is this Cheer-Off open for the host, or won already? */
  private mayOpen(state: PlayerState, realm: RealmDef, def: StageDef): boolean {
    const progress = peekStage(state, realm, def);
    if (def.goals.some((goal, i) => goal.kind === 'match' && goalMet(def, progress, i))) return true;
    return currentStage(state, this.p.live.content)?.id === def.id && matchOpen(state, def, progress);
  }

  private async open(table: Table, host: Seat, stage: string): Promise<void> {
    const found = this.find(stage);
    if (!found) throw refuse('notFound');
    if (!this.mayOpen(await this.stateOf(host), found.realm, found.def)) throw notReady('Not open for the host');
    table.stage = stage;
    for (const seat of table.seats) seat.uids = [];
    this.tellRoom(table);
  }

  private async ready(table: Table, seat: Seat, uids: string[]): Promise<void> {
    if (!table.stage) throw notReady('The host has not chosen yet');
    if (uids.length) {
      const { creatures } = await this.stateOf(seat);
      const fine =
        uids.length <= BALANCE.creature.teamSize &&
        new Set(uids).size === uids.length &&
        uids.every((uid) => Object.hasOwn(creatures, uid));
      if (!fine) throw refuse('invalid', `One to ${BALANCE.creature.teamSize} different friends of your own`);
    }
    seat.uids = uids;
    this.tellRoom(table);
  }

  private async begin(table: Table): Promise<void> {
    const found = table.stage ? this.find(table.stage) : null;
    if (!found) throw notReady('Nothing is chosen');
    const { realm, def } = found;
    const here = ({ member }: Seat): boolean => this.p.lines.of(member.playerId).length > 0;
    // whoever is in a tunnel and was not ready stops nobody
    if (table.seats.some((s) => !s.uids.length && here(s))) throw notReady('Not everybody is ready');
    const playing = table.seats.filter((s) => s.uids.length && this.p.sits(table, s.member.playerId));
    if (playing.length < 2) throw notReady('Two have to be ready');

    const { content } = this.p.live;
    const host = await this.stateOf(table.seats[0]!);
    // the host may be another one than the one who has chosen, or may have won it alone meanwhile
    if (!this.mayOpen(host, realm, def)) throw notReady('Not open for the host');
    const players: Array<{ state: PlayerState; uids: string[] }> = [];
    let missing = false;
    for (const seat of playing) {
      const player = { state: await this.stateOf(seat), uids: seat.uids };
      try {
        createMatch(familySetup([player], def.match, 0), content);
        players.push(player);
      } catch (error) {
        if (!(error instanceof GameError)) throw error;
        // somebody has given away a friend since then
        seat.uids = [];
        missing = true;
      }
    }
    if (missing) {
      this.tellRoom(table);
      throw notReady('Somebody has to choose again');
    }
    const match = createMatch(familySetup(players, def.match, newSeed(), host.flags[matchFlag(def.id)] ?? 0), content);
    const { now } = this;
    const game: Game = {
      stage: def.id,
      match,
      lanes: playing.map((s) => s.member.playerId),
      movedAt: playing.map(() => now),
      helpedAt: 0,
    };
    table.game = game;
    this.tellPlaying(table, game, (lane) => ({ t: 'coop.start', stage: game.stage, match, lane }));
  }

  // ---------------------------------------------------------------- during

  private act(table: Table, { member }: Seat, action: MatchAction): void {
    const { game } = table;
    const lane = game ? game.lanes.indexOf(member.playerId) : -1;
    const step = game && lane >= 0 ? playMatch(game.match, { ...action, lane }) : null;
    // a hug that came too late
    if (!game || !step) throw notReady('Not possible any more');
    game.movedAt[lane] = this.now;
    this.goOn(table, game, step);
  }

  /** Somebody has left the table. The others go on, and nobody has it harder. */
  left(table: Table, { member, uids }: Seat, hosted: boolean): void {
    const { game } = table;
    if (!game && hosted) {
      // what was open was open for the one who has gone. Every phone knows that from the new host, and the new host chooses
      table.stage = null;
      for (const seat of table.seats) seat.uids = [];
      return;
    }
    if (!game) {
      if (uids.length) this.tellRoom(table);
      return;
    }
    const lane = game.lanes.indexOf(member.playerId);
    if (lane < 0) return;
    game.lanes[lane] = null;
    const step = leaveLane(game.match, lane);
    if (step.match !== game.match) this.goOn(table, game, step);
  }

  private goOn(table: Table, game: Game, { match, events }: ReturnType<typeof leaveLane>): void {
    game.match = match;
    this.tellPlaying(table, game, () => ({ t: 'coop.update', match, events }));
    if (match.status === 'running') return;
    const won = match.status === 'won';
    this.tellPlaying(table, game, () => ({ t: 'coop.end', stage: game.stage, won }));
    table.game = null;
    table.stage = null;
    for (const seat of table.seats) seat.uids = [];
    // a lost one counts as no try
    if (!won) return;
    const players = game.lanes.filter((id): id is string => id !== null && this.p.sits(table, id));
    const win: Win = { stage: game.stage, players, until: this.now + BOOK_FOR_MS, busy: false, transaction: null };
    this.wins.add(win);
    this.book(win);
  }

  /**
   * Whoever has sat down meanwhile knows nothing about this Cheer-Off and plays the next one. Whoever has just gone over
   * to another table may still have a lane here, but must not hear about it there.
   */
  private tellPlaying(table: Table, game: Game, message: (lane: number) => ServerMessage): void {
    for (const [lane, playerId] of game.lanes.entries())
      if (playerId && this.p.sits(table, playerId)) this.p.tell(playerId, message(lane));
  }

  /**
   * The lane that needs help: somebody's friends rest already, and nobody moves in any of the lanes that can still
   * cheer. If there are several, the one that has done least.
   */
  private sleeper(game: Game): number | null {
    const { now } = this;
    if (now - game.helpedAt < HELP_EVERY_MS) return null;
    const { lanes } = game.match;
    const isOut = (lane: number): boolean => lanes[lane]!.phase === 'out';
    if (!game.lanes.some((playerId, i) => playerId && isOut(i))) return null;
    const open = [...lanes.keys()].filter((lane) => !isOut(lane));
    if (open.some((lane) => now - game.movedAt[lane]! < ASLEEP_MS)) return null;
    return open.sort((a, b) => lanes[a]!.turns - lanes[b]!.turns)[0] ?? null;
  }

  sleeps({ game }: Table): boolean {
    return !!game && this.sleeper(game) !== null;
  }

  /** One move for somebody who sleeps. */
  help(table: Table): void {
    const { game } = table;
    const lane = game && this.sleeper(game);
    if (!game || lane === null) return;
    const action = autoAction(game.match, lane);
    const step = action && playMatch(game.match, action);
    if (!step) return;
    game.helpedAt = this.now;
    this.goOn(table, game, step);
  }

  // ---------------------------------------------------------------- after

  bookAgain(): void {
    for (const win of this.wins) if (!win.busy) this.book(win);
  }

  /** Not in the turn of the table: it may be empty before the database is back. */
  private book(win: Win): void {
    const { base, background, players } = this.p;
    win.busy = true;
    background.run(async () => {
      try {
        if (!(await this.isBooked(win))) {
          await base.db.tx(async (t) => {
            const [row] = await t.query<{ id: string }>('SELECT pg_current_xact_id()::TEXT AS id');
            win.transaction = row!.id;
            for (const player of (await players.lock(t, win.players)).values()) {
              players.give(player, { type: 'sys.match', stage: win.stage });
              await players.save(t, player, { tell: true });
            }
          });
        }
        this.wins.delete(win);
      } catch (error) {
        if (this.now >= win.until) this.wins.delete(win);
        throw error;
      } finally {
        win.busy = false;
      }
    });
  }

  /** The line to the database can break after the commit and before its answer. Nobody is thanked twice. */
  private async isBooked({ transaction }: Win): Promise<boolean> {
    if (!transaction) return false;
    const [row] = await this.p.base.db.query<{ status: string | null }>(
      'SELECT pg_xact_status($1::TEXT::XID8) AS status',
      [transaction],
    );
    if (row!.status === 'in progress') throw refuse('busy', 'The database is still deciding about the last try');
    return row!.status === 'committed';
  }

  private get now(): number {
    return this.p.base.clock.now();
  }
}
