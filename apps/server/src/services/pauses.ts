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

const isTold = (why: PauseReason | null | undefined): why is ToldReason => !!why && why !== 'danger';

/**
 * Somebody is paused already, and then we hear that it is worse. These two go over any other reason, without a minute in
 * between in which the door is open. Every other one changes nothing: nobody gets a second letter for that.
 */
const isWorse = (why: PauseReason): boolean => why === 'takenOver' || why === 'danger';

export class Pauses {
  private readonly p: PausesParts;

  constructor(parts: PausesParts) {
    this.p = parts;
  }

  // ---------------------------------------------------------------- one player, or everybody in a family

  /** One player. The same again changes nothing. */
  begin(who: StaffSession, playerId: string, why: PauseReason, entry: Entry): Promise<Told> {
    return this.pause(who, playerId, why, entry, false);
  }

  /** Whoever was not told about the beginning is not told about the end either. */
  end({ staffId }: StaffSession, playerId: string, { action, words }: Entry): Promise<Told> {
    return this.p.base.db.tx(async (t) => {
      const { familyId } = await this.p.players.read(t, playerId);
      await this.holdFamily(t, familyId);
      const row = await this.p.players.lockOne(t, playerId);
      if (!row.suspended) return NOBODY;
      const why = (await this.goOn(t, [row])).get(row.id);
      const letters = isTold(why)
        ? await this.write(t, familyId, (reader) =>
            playsAgainMail(reader, { nickname: nameFor(reader, row.state.profile.nickname) }),
          )
        : 0;
      await this.note(t, staffId, { action, words }, row, { why, letters });
      return { letters };
    });
  }

  /**
   * Whoever bothers a child does it with the next profile, too. One letter for all, one line in the log for each player.
   * Whoever was paused alone before stays so, and plays again only when somebody has decided it for this player.
   */
  family(
    who: StaffSession,
    playerId: string,
    request: RouteBody<'POST /admin/api/players/:id/suspend-family'>,
  ): Promise<Told> {
    const words = { reason: request.reason };
    return request.suspended
      ? this.pause(who, playerId, request.why, { action: 'family.suspend', words }, true)
      : this.endFamily(who, playerId, { action: 'family.resume', words });
  }

  private endFamily({ staffId }: StaffSession, playerId: string, entry: Entry): Promise<Told> {
    const { base, players } = this.p;
    return base.db.tx(async (t) => {
      const { familyId } = await players.read(t, playerId);
      await this.holdFamily(t, familyId);
      const everybody = await players.lockFamily(t, familyId);
      const before = await this.pausesOf(t, familyId);
      const rows = everybody.filter(({ id }) => before.get(id)?.together);
      if (!rows.length) return NOBODY;
      const reasons = await this.goOn(t, rows);
      // the letter must not say that all is well while a child still cannot play. Whoever was paused without a letter
      // is not named here either
      const alone = everybody.filter(({ id }) => {
        const pause = before.get(id);
        return pause && !pause.together && isTold(pause.why);
      });
      const letters = [...reasons.values()].some(isTold)
        ? await this.write(t, familyId, (reader) =>
            playsAgainMail(reader, { stillPaused: alone.map((row) => nameFor(reader, row.state.profile.nickname)) }),
          )
        : 0;
      for (const row of rows) await this.note(t, staffId, entry, row, { why: reasons.get(row.id), letters });
      return { letters };
    });
  }

  private pause(
    { staffId }: StaffSession,
    playerId: string,
    why: PauseReason,
    entry: Entry,
    whole: boolean,
  ): Promise<Told> {
    const { base, players } = this.p;
    return base.db.tx(async (t) => {
      const { familyId } = await players.read(t, playerId);
      // nobody comes in, leaves or makes a code while we count who is there
      await this.holdFamily(t, familyId);
      // the account before the player, as whoever logs in does
      if (why === 'takenOver') await this.holdAccounts(t, whole ? await this.membersOf(t, familyId) : [playerId]);
      const rows = whole ? await players.lockFamily(t, familyId) : [await players.lockOne(t, playerId)];
      const before = await this.pausesOf(t, familyId);

      const fresh = rows.filter((row) => !row.suspended);
      const worse = !isWorse(why)
        ? []
        : rows.filter(({ id }) => {
            const pause = before.get(id);
            return pause && (pause.together || !whole) && pause.why !== why;
          });
      if (!fresh.length && !worse.length) return NOBODY;
      // a danger stays one: the phones are logged out as well, and still nobody gets a letter
      const silent = worse.filter(({ id }) => before.get(id)?.why === 'danger');
      const renamed = worse.filter((row) => !silent.includes(row));

      if (fresh.length) await this.stop(t, fresh, why, whole);
      await t.query('UPDATE players SET paused_why = $2 WHERE id = ANY($1::UUID[])', [
        renamed.map(({ id }) => id),
        why,
      ]);
      if (why === 'takenOver') await this.lockOut(t, familyId, rows);
      // with a code a grown-up who is paused could come in once more, as somebody who is not
      else if (rows.some(({ role }) => role === 'adult')) await this.endCodes(t, familyId);

      const told = [...fresh, ...renamed];
      const letters = isTold(why) && told.length ? await this.tell(t, familyId, whole ? null : rows[0]!, why) : 0;
      for (const row of told) await this.note(t, staffId, entry, row, { why, letters });
      for (const row of silent) await this.note(t, staffId, entry, row, { why: 'danger', letters: 0, loggedOut: true });
      return { letters };
    });
  }

  /** null: about the whole family. */
  private async tell(t: Tx, familyId: string, about: PlayerRow | null, why: ToldReason): Promise<number> {
    if (!about) return this.write(t, familyId, (reader) => pausedMail(reader, { nickname: '', why, who: 'family' }));
    const playing = await t.query('SELECT 1 FROM players WHERE family_id = $1 AND NOT suspended LIMIT 1', [familyId]);
    return this.write(t, familyId, (reader, readerId) => {
      const who: PausedWho = about.role === 'kid' ? 'kid' : readerId === about.id ? 'adult' : 'otherAdult';
      const nickname = nameFor(reader, about.state.profile.nickname);
      return pausedMail(reader, { nickname, why, who, othersPlay: playing.length > 0 });
    });
  }

  /**
   * A line about a danger also holds the family: the export of everybody in it keeps silent for as long as the line is
   * there, also when the player it is about has left (export.ts).
   */
  private note(
    t: Tx,
    staff: string,
    { action, words }: Entry,
    { id, familyId }: PlayerRow,
    { why, ...more }: { why: PauseReason | null | undefined; letters: number; loggedOut?: true },
  ): Promise<void> {
    return this.p.audit.write(t, { staff }, action, id, {
      ...words,
      ...(why ? { why } : {}),
      ...(why === 'danger' ? { family: familyId } : {}),
      ...more,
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

  /** Everybody in the family who is paused at this moment. */
  private async pausesOf(
    t: Tx,
    familyId: string,
  ): Promise<Map<string, { why: PauseReason | null; together: boolean }>> {
    const rows = await t.query<{ id: string; why: PauseReason | null; together: boolean }>(
      `SELECT id, paused_why AS why, paused_with_family AS together FROM players WHERE family_id = $1 AND suspended`,
      [familyId],
    );
    return new Map(rows.map(({ id, why, together }) => [id, { why, together }]));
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
  private async lockOut(t: Tx, familyId: string, rows: PlayerRow[]): Promise<void> {
    const ids = rows.map(({ id }) => id);
    await t.query("UPDATE accounts SET password_hash = '' WHERE player_id = ANY($1::UUID[])", [ids]);
    await this.endCodes(t, familyId);
    for (const id of ids) await this.p.sessions.revokeAll(t, id);
  }

  private async endCodes(t: Tx, familyId: string): Promise<void> {
    await t.query('DELETE FROM pair_codes WHERE family_id = $1', [familyId]);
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
