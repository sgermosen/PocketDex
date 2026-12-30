/** What a table looks like in memory. There is no other place: when the process stops, the tables are gone. */
import type { Match, PartyMember } from '@game/core';

export interface Seat {
  readonly member: Omit<PartyMember, 'host'>;
  readonly familyId: string;
  /** When the last phone of this player lost its line. null: somebody is there. */
  lostAt: number | null;
  /** The session of that phone: when it ends, nobody will come back. */
  lastSession: string | null;
  /** The friends for the next Cheer-Off. Empty = not ready. */
  uids: string[];
}

/** A Cheer-Off that runs right now. */
export interface Game {
  readonly stage: string;
  match: Match;
  /** The player of each lane. null: went home. */
  readonly lanes: Array<string | null>;
  /** When somebody last moved in each lane. */
  readonly movedAt: number[];
  /** When the server last played for somebody who sleeps. */
  helpedAt: number;
}

export interface Table {
  readonly code: string;
  /** In the order in which people sat down. The first one is the host. */
  readonly seats: Seat[];
  /** The Cheer-Off that the host has chosen. Stays while it is played. */
  stage: string | null;
  game: Game | null;
  /** Whatever changes the table waits here for its turn. */
  turn: Promise<void>;
  /** The family of somebody who is just sitting down: the database has not said yet whether everybody knows it. */
  arriving: string | null;
  /** A friendship may have ended: ask again whether these families may meet. */
  doubt: boolean;
  /** The last look of the clock at this table is not over yet. */
  looking: boolean;
}
