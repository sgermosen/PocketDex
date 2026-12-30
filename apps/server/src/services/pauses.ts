/**
 * A pause: a person of the support team stops one player, or a whole family. Nothing is deleted, and the sessions stay,
 * because with them somebody can still export and delete everything. Our terms promise a letter that says why.
 *
 * What the others see: whoever is paused is not here at the moment. Never that there was a pause, and never why.
 */
import type { PauseReason, RouteBody } from '@game/core';
import type { Mail } from '../adapters.ts';
import type { Tx } from '../db/index.ts';
import { nameFor } from '../mail/index.ts';
import type { Accounts } from './accounts.ts';
import type { Approvals } from './approvals.ts';
import type { AuditLog } from './audit.ts';
import type { Base } from './base.ts';
import type { PausedWho, Reader, ToldReason } from './letters.ts';
import { pausedMail, playsAgainMail, readerOf } from './letters.ts';
import type { Notices } from './notices.ts';
import type { Outbox } from './outbox.ts';
import type { PlayerRow, Players } from './players.ts';
import type { Sessions } from './sessions.ts';
import type { StaffSession } from './staff-door.ts';
import type { Trades } from './trades.ts';

export interface PausesParts {
  base: Base;
  players: Players;
  accounts: Accounts;
  sessions: Sessions;
  approvals: Approvals;
  trades: Trades;
  audit: AuditLog;
  notices: Notices;
  outbox: Outbox;
}

/** What the console gets to know: 0 letters also when nothing has changed. */
export interface Told {
  letters: number;
}
const NOBODY: Told = { letters: 0 };

/** For the log: which action it was, and the words that the colleague has written. */
interface Entry {
  action: string;
  words: { reason: string } | { note: string };
}

const isTold = (why: PauseReason | null): why is ToldReason => why !== null && why !== 'danger';

export class Pauses {
  private readonly p: PausesParts;

  constructor(parts: PausesParts) {
    this.p = parts;
  }

  // ---------------------------------------------------------------- one player

  /** The same again changes nothing, and nobody gets a second letter. */
  begin({ staffId }: StaffSession, playerId: string, why: PauseReason, { action, words }: Entry): Promise<Told> {
    return this.p.base.db.tx(async (t) => {
      if (why === 'takenOver') {
        // whoever makes a code just now holds the family, so that one is there to be deleted
        await this.holdFamily(t, (await this.p.players.read(t, playerId)).familyId);
        // the account first, as whoever logs in does
        await this.holdAccounts(t, [playerId]);
      }
      const row = await this.p.players.lockOne(t, playerId);
      if (row.suspended) return NOBODY;
      await this.stop(t, [row], why, false);
      if (why === 'takenOver') await this.lockOut(t, row.familyId, [row.id]);
      const letters = isTold(why)
        ? await this.write(t, row.familyId, (reader, readerId) => {
            const who: PausedWho = row.role === 'kid' ? 'kid' : readerId === row.id ? 'adult' : 'otherAdult';
            return pausedMail(reader, { nickname: nameFor(reader, row.state.profile.nickname), why, who });
          })
        : 0;
      await this.p.audit.write(t, { staff: staffId }, action, row.id, { ...words, why, letters });
      return { letters };
    });
  }

  /** Whoever was not told about the beginning is not told about the end either. */
  end({ staffId }: StaffSession, playerId: string, { action, words }: Entry): Promise<Told> {
    return this.p.base.db.tx(async (t) => {
      const row = await this.p.players.lockOne(t, playerId);
      if (!row.suspended) return NOBODY;
      const why = (await this.goOn(t, [row])).get(row.id) ?? null;
      const letters = isTold(why)
        ? await this.write(t, row.familyId, (reader) =>
            playsAgainMail(reader, { nickname: nameFor(reader, row.state.profile.nickname) }),
          )
        : 0;
      await this.p.audit.write(t, { staff: staffId }, action, row.id, { ...words, ...(why ? { why } : {}), letters });
      return { letters };
    });
  }

  // ---------------------------------------------------------------- everybody in a family

  /**
   * Whoever bothers a child does it with the next profile, too. One letter for all, one line in the log for each player.
   * Whoever was paused alone before stays so, and plays again only when somebody has decided it for this player.
   */
  family(
    { staffId }: StaffSession,
    playerId: string,
    request: RouteBody<'POST /admin/api/players/:id/suspend-family'>,
  ): Promise<Told> {
    const { base, players, audit } = this.p;
    return base.db.tx(async (t) => {
      const { familyId } = await players.read(t, playerId);
      // nobody comes in while we count who is there
      await this.holdFamily(t, familyId);
      if (request.suspended && request.why === 'takenOver')
        await this.holdAccounts(t, await this.membersOf(t, familyId));
      const everybody = await players.lockFamily(t, familyId);
      const { reason } = request;
      if (request.suspended) {
        const rows = everybody.filter((row) => !row.suspended);
        if (!rows.length) return NOBODY;
        const { why } = request;
        await this.stop(t, rows, why, true);
        const ids = everybody.map(({ id }) => id);
        if (why === 'takenOver') await this.lockOut(t, familyId, ids);
        // with a code somebody could come in who is not paused
        else await t.query('DELETE FROM pair_codes WHERE family_id = $1', [familyId]);
        const letters = isTold(why)
          ? await this.write(t, familyId, (reader) => pausedMail(reader, { nickname: '', why, who: 'family' }))
          : 0;
        for (const { id } of rows)
          await audit.write(t, { staff: staffId }, 'family.suspend', id, { reason, why, letters });
        return { letters };
      }
      const together = await this.pausedTogether(t, familyId);
      const rows = everybody.filter(({ id }) => together.has(id));
      if (!rows.length) return NOBODY;
      const reasons = await this.goOn(t, rows);
      const letters = [...reasons.values()].some(isTold)
        ? await this.write(t, familyId, (reader) => playsAgainMail(reader, {}))
        : 0;
      for (const { id } of rows) {
        const why = reasons.get(id);
        await audit.write(t, { staff: staffId }, 'family.resume', id, { reason, ...(why ? { why } : {}), letters });
      }
      return { letters };
    });
  }

  /**
   * Whoever adds a member or a code takes this row for itself. No stronger than this, because the seeds of a new day need
   * the family while they hold a player (services/seeds.ts).
   */
  private async holdFamily(t: Tx, familyId: string): Promise<void> {
    await t.query('SELECT 1 FROM families WHERE id = $1 FOR NO KEY UPDATE', [familyId]);
  }

  private async membersOf(t: Tx, familyId: string): Promise<string[]> {
    const rows = await t.query<{ id: string }>('SELECT id FROM players WHERE family_id = $1', [familyId]);
    return rows.map(({ id }) => id);
  }

  private async pausedTogether(t: Tx, familyId: string): Promise<Set<string>> {
    const rows = await t.query<{ id: string }>(
      'SELECT id FROM players WHERE family_id = $1 AND suspended AND paused_with_family',
      [familyId],
    );
    return new Set(rows.map(({ id }) => id));
  }

  // ---------------------------------------------------------------- both, with these players locked

  private async stop(t: Tx, rows: PlayerRow[], why: PauseReason, withFamily: boolean): Promise<void> {
    const { base, notices, trades } = this.p;
    const ids = rows.map(({ id }) => id);
    await t.query(
      `UPDATE players SET suspended = TRUE, paused_at = $2, paused_why = $3, paused_with_family = $4
       WHERE id = ANY($1::UUID[])`,
      [ids, base.clock.now(), why, withFamily],
    );
    // an open line ends, and the same phone hears `suspended` when it asks for the next one
    for (const player of ids) await notices.send(t, { ended: { player } });
    await trades.clear(t, ids);
    await this.lookAgain(t, ids);
  }

  /** Gives back why each of them was paused. */
  private async goOn(t: Tx, rows: PlayerRow[]): Promise<Map<string, PauseReason | null>> {
    const ids = rows.map(({ id }) => id);
    const before = await t.query<{ id: string; paused_why: PauseReason | null }>(
      'SELECT id, paused_why FROM players WHERE id = ANY($1::UUID[])',
      [ids],
    );
    await t.query(
      `UPDATE players SET suspended = FALSE, paused_at = NULL, paused_why = NULL, paused_with_family = FALSE
       WHERE id = ANY($1::UUID[])`,
      [ids],
    );
    await this.lookAgain(t, ids);
    return new Map(before.map((row) => [row.id, row.paused_why]));
  }

  /**
   * Requests and presents of somebody who is paused are not to be seen, and come back afterwards. These phones ask again;
   * the notice says nothing else. Nobody hears of a request that was not visible before either: that would tell that
   * somebody waits.
   */
  private async lookAgain(t: Tx, ids: string[]): Promise<void> {
    const { approvals, notices } = this.p;
    const friends = await t.query<{ id: string }>(
      `SELECT DISTINCT o.id FROM friendships f
       JOIN players p ON p.id = ANY($1::UUID[]) AND p.id IN (f.a_id, f.b_id)
       JOIN players o ON o.id = CASE WHEN f.a_id = p.id THEN f.b_id ELSE f.a_id END
       WHERE f.since IS NULL
         AND (CASE WHEN f.a_id = p.id THEN f.a_ok_at ELSE f.b_ok_at END) IS NOT NULL
         AND (CASE WHEN f.a_id = p.id THEN f.b_said_at ELSE f.a_said_at END) IS NULL ORDER BY o.id`,
      [ids],
    );
    if (friends.length) await notices.send(t, { topic: 'friend', players: friends.map(({ id }) => id) });
    const receivers = await t.query<{ to_id: string }>(
      'SELECT DISTINCT to_id FROM gifts WHERE from_id = ANY($1::UUID[]) AND opened_at IS NULL ORDER BY to_id',
      [ids],
    );
    if (receivers.length) await notices.send(t, { topic: 'gift', players: receivers.map(({ to_id }) => to_id) });
    await approvals.lookAgain(t, ids);
    const families = await t.query<{ family_id: string }>(
      'SELECT DISTINCT family_id FROM players WHERE id = ANY($1::UUID[])',
      [ids],
    );
    for (const { family_id } of families) await notices.send(t, { topic: 'family', family: family_id });
  }

  // ---------------------------------------------------------------- somebody else got in

  private async holdAccounts(t: Tx, playerIds: string[]): Promise<void> {
    await t.query('SELECT 1 FROM accounts WHERE player_id = ANY($1::UUID[]) ORDER BY player_id FOR UPDATE', [
      playerIds,
    ]);
  }

  /**
   * Only somebody who can read the mailbox comes in again, with a new password. A stored text that is no hash fits to no
   * password, and the answer takes as long as for a wrong one. A child has no account: there it is only its phones.
   */
  private async lockOut(t: Tx, familyId: string, playerIds: string[]): Promise<void> {
    await t.query("UPDATE accounts SET password_hash = '' WHERE player_id = ANY($1::UUID[])", [playerIds]);
    await t.query('DELETE FROM pair_codes WHERE family_id = $1', [familyId]);
    for (const id of playerIds) await this.p.sessions.revokeAll(t, id);
  }

  // ---------------------------------------------------------------- letters

  /** To every grown-up of the family with a confirmed address: only there we know that it is one of the family. */
  private async write(t: Tx, familyId: string, mail: (reader: Reader, readerId: string) => Mail): Promise<number> {
    const { accounts, outbox } = this.p;
    const readers = await t.query<{ player_id: string }>(
      `SELECT a.player_id FROM accounts a JOIN players p ON p.id = a.player_id
       WHERE p.family_id = $1 AND a.verified_at IS NOT NULL ORDER BY a.player_id FOR KEY SHARE OF a`,
      [familyId],
    );
    for (const { player_id } of readers)
      await outbox.add(t, mail(readerOf(await accounts.account(t, player_id)), player_id));
    return readers.length;
  }
}
