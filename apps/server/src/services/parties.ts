/**
 * Tables at which up to four people sit down: with a code of four signs, picture messages, and a Cheer-Off that this
 * process runs for all of them (cheer-offs.ts). Only in memory.
 *
 * - Whatever changes a table runs through `inTurn`, one after the other, because many steps ask the database in the
 *   middle. Never wait there for the turn of a second table: two tables could wait for each other.
 * - `tableOf` says where a player really sits. Who moves to another table is there at once, and the old table takes the
 *   seat away when its turn comes.
 */
import type { PartyMember, ServerMessage } from '@game/core';
import { BALANCE } from '@game/core';
import { HttpError, refuse, refuseGame } from '../http/errors.ts';
import type { Attempts, Limiter } from '../http/limits.ts';
import type { Background } from '../lib/background.ts';
import { cleanCode, newCode } from '../lib/codes.ts';
import type { Base } from './base.ts';
import { CheerOffs } from './cheer-offs.ts';
import type { Line } from './line.ts';
import type { Desk, Lines, Spoken } from './lines.ts';
import type { LiveStore } from './live.ts';
import type { Notice } from './notices.ts';
import type { Seat, Table } from './party-table.ts';
import type { Players } from './players.ts';

const LIMITS = {
  create: { max: 30, windowS: 600 },
  /** Wrong codes. 28^4 are possible, and a stranger may not sit down anyway. */
  codePlayer: { max: 20, windowS: 600 },
  codeNetwork: { max: 200, windowS: 600 },
  emote: { max: 10, windowS: 10 },
} as const;
const CODE_LENGTH = 4;
/** A tunnel, a phone call, a dead battery. */
const PATIENCE_MS = 3 * 60_000;

export interface PartyParts {
  base: Base;
  lines: Lines;
  players: Players;
  live: LiveStore;
  attempts: Attempts;
  limiter: Limiter;
  background: Background;
  mayMeet: (familyA: string, familyB: string) => Promise<boolean>;
}

export class Parties implements Desk {
  private readonly p: PartyParts;
  private readonly tables = new Map<string, Table>();
  private readonly tableOf = new Map<string, Table>();
  /** Lines that know where they sit. The others hear it first, and then everything else. */
  private readonly told = new WeakSet<Line>();
  private readonly cheerOffs: CheerOffs;

  constructor(parts: PartyParts) {
    this.p = parts;
    this.cheerOffs = new CheerOffs({
      ...parts,
      tell: (playerId, message) => this.tellPlayer(playerId, message),
      sits: (table, playerId) => this.tableOf.get(playerId) === table,
    });
    parts.lines.answerWith(this);
  }

  get size(): number {
    return this.tables.size;
  }

  needs(playerId: string): boolean {
    return this.tableOf.has(playerId);
  }

  // ---------------------------------------------------------------- turns

  private inTurn<T>(table: Table, work: () => T | Promise<T>): Promise<T> {
    const mine = table.turn.then(work);
    // somebody who stumbles must not stop the others
    table.turn = mine.then(
      () => {},
      () => {},
    );
    return mine;
  }

  /** The same, for things that no phone waits for. */
  private soon(table: Table, work: () => void | Promise<void>): void {
    this.p.background.run(() => this.inTurn(table, work));
  }

  // ---------------------------------------------------------------- lines come and go

  async opened(line: Line): Promise<void> {
    const { playerId } = line.who!;
    while (line.open && !this.told.has(line)) {
      const table = this.tableOf.get(playerId);
      if (!table) {
        this.told.add(line);
        line.send({ t: 'party.closed' });
        return;
      }
      const seat = seatOf(table, playerId);
      if (seat) seat.lostAt = null;
      await this.inTurn(table, () => {
        // moved, or sent away, while this line waited for its turn: look again
        if (this.tableOf.get(playerId) === table) this.show(table, line);
      });
    }
  }

  closed(line: Line): void {
    const { playerId, sessionId } = line.who!;
    if (this.p.lines.of(playerId).length) return;
    const table = this.tableOf.get(playerId);
    const seat = table && seatOf(table, playerId);
    if (seat) Object.assign(seat, { lostAt: this.now, lastSession: sessionId });
  }

  /** The whole truth about this table, for one phone. */
  private show(table: Table, line: Line): void {
    this.told.add(line);
    line.send(this.party(table));
    const more = this.cheerOffs.view(table, line.who!.playerId);
    if (more) line.send(more);
  }

  // ---------------------------------------------------------------- what phones say

  async heard(line: Line, message: Spoken): Promise<void> {
    const { playerId } = line.who!;
    switch (message.t) {
      case 'party.create':
        return this.create(line);
      case 'party.join':
        return this.join(line, message.code);
      case 'party.leave': {
        const table = this.tableOf.get(playerId);
        if (table) return this.inTurn(table, () => this.remove(table, playerId));
        return line.send({ t: 'party.closed' });
      }
      case 'emote': {
        const table = this.tableOf.get(playerId);
        if (!table) throw refuseGame('notReady', 'Sit down at a table first');
        try {
          this.p.limiter.take(`table:emote:${playerId}`, LIMITS.emote);
        } catch {
          // a child that taps very quickly has done nothing wrong
          return;
        }
        return this.tellTable(table, { t: 'emote', from: playerId, id: message.id });
      }
      default: {
        const table = this.tableOf.get(playerId);
        if (!table) throw refuseGame('notReady', 'Sit down at a table first');
        return this.inTurn(table, () => {
          const seat = this.tableOf.get(playerId) === table ? seatOf(table, playerId) : undefined;
          if (!seat) throw refuseGame('notReady', 'Sit down at a table first');
          return this.cheerOffs.heard(table, seat, message);
        });
      }
    }
  }

  private async create(line: Line): Promise<void> {
    const { playerId } = line.who!;
    if (await this.again(line)) return;
    this.p.limiter.take(`table:create:${playerId}`, LIMITS.create);
    const seat = await this.newSeat(line);
    // another phone of this player may have been quicker. Between this question and the answer below nobody waits
    while (this.tableOf.has(playerId)) if (await this.again(line)) return;
    if (!line.open) return;
    const table: Table = {
      code: this.freeCode(),
      seats: [seat],
      stage: null,
      game: null,
      turn: Promise.resolve(),
      doubt: false,
      looking: false,
    };
    this.tables.set(table.code, table);
    this.tableOf.set(playerId, table);
    this.tellTable(table, this.party(table));
  }

  /** Who sits already hears that table again. */
  private async again(line: Line): Promise<boolean> {
    const { playerId } = line.who!;
    const table = this.tableOf.get(playerId);
    if (!table) return false;
    return this.inTurn(table, () => {
      const sits = this.tableOf.get(playerId) === table;
      if (sits) this.show(table, line);
      return sits;
    });
  }

  private freeCode(): string {
    for (let tries = 0; tries < 200; tries++) {
      const code = newCode(CODE_LENGTH);
      if (!this.tables.has(code)) return code;
    }
    throw refuse('busy');
  }

  private async newSeat(line: Line): Promise<Seat> {
    const { playerId, familyId } = line.who!;
    const { state } = await this.p.players.read(this.p.base.db, playerId);
    const { nickname, avatar } = state.profile;
    return {
      member: { playerId, nickname, avatar, level: state.level },
      familyId,
      lostAt: null,
      lastSession: null,
      uids: [],
    };
  }

  private async join(line: Line, typed: string): Promise<void> {
    const { playerId } = line.who!;
    const code = cleanCode(typed);
    if (this.tableOf.get(playerId)?.code === code && (await this.again(line))) return;
    let no: 'code' | 'forbidden' = 'code';
    // a stranger who has found a real code has still guessed
    const yes = await this.p.attempts.guess(
      [
        [`table:${playerId}`, LIMITS.codePlayer],
        [`table:net:${line.network}`, LIMITS.codeNetwork],
      ],
      async () => {
        const table = this.tables.get(code);
        if (!table) return null;
        const seat = await this.newSeat(line);
        const answer = await this.inTurn(table, () => this.sitDown(table, line, seat));
        if (answer === 'yes') return true;
        no = answer;
        return null;
      },
    );
    if (yes) return;
    throw no === 'code' ? refuse('code') : refuseGame('forbidden', 'Not everybody at this table knows this family');
  }

  /** In the turn of the table. Every two families at one table are the same or have a friendship between them. */
  private async sitDown(table: Table, line: Line, seat: Seat): Promise<'yes' | 'code' | 'forbidden'> {
    const { playerId } = line.who!;
    if (this.tables.get(table.code) !== table) return 'code';
    if (this.tableOf.get(playerId) === table) {
      this.show(table, line);
      return 'yes';
    }
    for (const family of new Set(table.seats.map((s) => s.familyId)))
      if (!(await this.p.mayMeet(family, seat.familyId))) return 'forbidden';
    if (table.seats.length >= BALANCE.match.maxLanes) throw new HttpError(409, 'full', 'This table has no free chair');
    // hung up, or logged out, in the middle: nobody sits down
    if (!line.open) return 'yes';

    const old = this.tableOf.get(playerId);
    if (old) {
      // first the end of the old table, otherwise its Cheer-Off would stay on the screen
      this.tellPlayer(playerId, { t: 'party.closed' });
      this.soon(old, () => this.remove(old, playerId));
    }
    this.tableOf.set(playerId, table);
    table.seats.push(seat);
    this.tellTable(table, this.party(table));
    const more = this.cheerOffs.view(table, playerId);
    if (more) this.tellPlayer(playerId, more);
    return 'yes';
  }

  /** In the turn of the table. Whoever sits there longest is the host now. */
  private remove(table: Table, playerId: string): void {
    const at = table.seats.findIndex((s) => s.member.playerId === playerId);
    const [seat] = at < 0 ? [] : table.seats.splice(at, 1);
    if (!seat) return;
    if (this.tableOf.get(playerId) === table) {
      this.tableOf.delete(playerId);
      this.tellPlayer(playerId, { t: 'party.closed' });
    }
    if (!table.seats.length) {
      this.tables.delete(table.code);
      return;
    }
    this.tellTable(table, this.party(table));
    this.cheerOffs.left(table, seat);
  }

  // ---------------------------------------------------------------- telling

  private party(table: Table): ServerMessage {
    const members = table.seats.map((s, i): PartyMember => ({ ...s.member, host: i === 0 }));
    return { t: 'party', code: table.code, members };
  }

  private tellPlayer(playerId: string, message: ServerMessage): void {
    for (const line of this.p.lines.of(playerId)) if (this.told.has(line)) line.send(message);
  }

  private tellTable(table: Table, message: ServerMessage): void {
    for (const { member } of table.seats)
      if (this.tableOf.get(member.playerId) === table) this.tellPlayer(member.playerId, message);
  }

  // ---------------------------------------------------------------- news and time

  noticed(notice: Notice): void {
    if ('ended' in notice) {
      const { session, player, family } = notice.ended;
      for (const table of this.tables.values()) {
        for (const { member, familyId, lastSession, lostAt } of table.seats) {
          const { playerId } = member;
          const gone =
            playerId === player || familyId === family || (lostAt !== null && !!session && lastSession === session);
          if (gone) this.soon(table, () => this.remove(table, playerId));
        }
      }
    } else if (notice.topic === 'friend') this.friendshipChanged(notice.players);
    // a member who leaves the family takes the friendships along
    else if (notice.topic === 'family') this.askAgain(notice.family ? [notice.family] : null);
  }

  missed(): void {
    this.askAgain(null);
  }

  /** The friends themselves may be at home while their children sit here: what counts are their families. */
  private friendshipChanged(players: string[] = []): void {
    if (!this.tables.size) return;
    this.p.background.run(async () => {
      try {
        const rows = await this.p.base.db.query<{ family_id: string }>(
          'SELECT DISTINCT family_id FROM players WHERE id = ANY($1::UUID[])',
          [players],
        );
        this.askAgain(rows.map((r) => r.family_id));
      } catch (error) {
        this.askAgain(null);
        throw error;
      }
    });
  }

  /** Also a table with one family: somebody else may be sitting down there in this moment. null = all tables. */
  private askAgain(families: readonly string[] | null): void {
    for (const table of this.tables.values()) {
      if (families && !table.seats.some((s) => families.includes(s.familyId))) continue;
      table.doubt = true;
      this.soon(table, () => this.settleDoubt(table));
    }
  }

  /** In the order of the seats. Who does not know everybody before them any more has to go. */
  private async settleDoubt(table: Table): Promise<void> {
    if (!table.doubt) return;
    table.doubt = false;
    try {
      const staying = new Set<string>();
      const leaving: string[] = [];
      for (const { member, familyId } of table.seats) {
        let fits = true;
        for (const family of staying) fits &&= await this.p.mayMeet(family, familyId);
        if (fits) staying.add(familyId);
        else leaving.push(member.playerId);
      }
      for (const playerId of leaving) this.remove(table, playerId);
    } catch (error) {
      // nobody knows: the next tick asks again
      table.doubt = true;
      throw error;
    }
  }

  tick(): void {
    for (const table of this.tables.values()) {
      if (table.looking || !(table.doubt || this.tired(table).length || this.cheerOffs.sleeps(table))) continue;
      table.looking = true;
      this.soon(table, async () => {
        try {
          for (const playerId of this.tired(table)) this.remove(table, playerId);
          await this.settleDoubt(table);
          this.cheerOffs.help(table);
        } finally {
          table.looking = false;
        }
      });
    }
    this.cheerOffs.bookAgain();
  }

  /** Seats that nobody has come back to. */
  private tired(table: Table): string[] {
    return table.seats
      .filter((s) => s.lostAt !== null && this.now - s.lostAt >= PATIENCE_MS)
      .map((s) => s.member.playerId)
      .filter((playerId) => !this.p.lines.of(playerId).length);
  }

  private get now(): number {
    return this.p.base.clock.now();
  }
}

const seatOf = (table: Table, playerId: string): Seat | undefined =>
  table.seats.find((s) => s.member.playerId === playerId);
