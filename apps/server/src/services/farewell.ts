/**
 * Leaving. A family can go at any time and nothing personal stays behind, except the proof of a yes for a child
 * (consent-proofs.ts) and the bills that the tax office wants to see, which lose every link to the family. Deleting an
 * account has 14 days to change one's mind, whether it was asked for in the app or with a link out of a letter; families
 * who have not played for a year are asked first and then deleted; an address that nobody confirms is forgotten.
 */
import { DAY } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import { addDays, utcDay } from '../lib/clock.ts';
import { deletionMail } from '../mail/index.ts';
import type { Accounts } from './accounts.ts';
import type { Base } from './base.ts';
import { proofsOf } from './consent-proofs.ts';
import type { Consents, Member } from './consents.ts';
import type { Families } from './families.ts';
import type { FamilyNews } from './family-news.ts';
import { goneMail, inactivityMail, leavingMail, mayHear, readerOf } from './letters.ts';
import type { Notices } from './notices.ts';
import type { Outbox } from './outbox.ts';
import type { PlayerSession, Sessions } from './sessions.ts';
import { signal } from './signals.ts';

/** To change one's mind. */
export const GRACE_DAYS = 14;
/** The letter to a new address names this number: nobody opens the link for so long, and the address is forgotten. */
export const UNCONFIRMED_DAYS = 14;
const INACTIVE_DAYS = 365;
/** The warning arrives this long before. */
const WARNING_DAYS = 30;
/**
 * In one run of a job. A few networks are enough to register hundreds of strangers in an hour, and every address has to
 * go on the day that we have promised. Each takes some milliseconds, so a run stays far below the lease of its job.
 */
const MOST_AT_ONCE = 10_000;

/** For jobs: one that fails must not keep the others waiting. The job says so at the end and tries again next time. */
export async function each<T>(list: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  const errors: unknown[] = [];
  for (const item of list) await work(item).catch((error: unknown) => errors.push(error));
  if (errors.length) throw errors[0];
}

export class Farewell {
  private readonly base: Base;
  private readonly accounts: Accounts;
  private readonly consents: Consents;
  private readonly familyNews: FamilyNews;
  private readonly families: Families;
  private readonly sessions: Sessions;
  private readonly notices: Notices;
  private readonly outbox: Outbox;

  constructor(
    base: Base,
    accounts: Accounts,
    consents: Consents,
    familyNews: FamilyNews,
    families: Families,
    sessions: Sessions,
    notices: Notices,
    outbox: Outbox,
  ) {
    this.base = base;
    this.accounts = accounts;
    this.consents = consents;
    this.familyNews = familyNews;
    this.families = families;
    this.sessions = sessions;
    this.notices = notices;
    this.outbox = outbox;
  }

  // ---------------------------------------------------------------- a grown-up asks for it

  /** The last grown-up takes the whole family along; otherwise the others stay. */
  async askForDeletion(session: PlayerSession, password: string): Promise<{ deleteAfter: number }> {
    await this.accounts.needPassword(session.playerId, password);
    await this.accounts.mayWrite('deletion', session.playerId);
    return this.base.db.tx(async (t) => {
      await this.families.lock(t, session.familyId);
      return this.beginDeletion(t, session);
    });
  }

  /**
   * The same without the app, with a link that somebody has asked for with their address. It works until it is too old,
   * so a second tap on the button finds the same day. It does not confirm the address: it ends an account, it begins none.
   * Its letter needs no counter of its own: every link was counted when it was sent, and keep() ends it.
   */
  async leave(token: string): Promise<{ deleteAfter: number }> {
    const { db } = this.base;
    const { playerId, familyId } = await this.accounts.holderOf(db, 'leave', token);
    return db.tx(async (t) => {
      await t.query('SELECT 1 FROM families WHERE id = $1 FOR UPDATE', [familyId]);
      // keep() does not wait for the family, so the row of the account is held as well before the link is read again
      await t.query('SELECT 1 FROM accounts WHERE player_id = $1 FOR UPDATE', [playerId]);
      return this.beginDeletion(t, await this.accounts.holderOf(t, 'leave', token));
    });
  }

  /** The caller holds the family and knows that this is really the wish of the grown-up. Asking twice changes nothing. */
  private async beginDeletion(t: Tx, { playerId, familyId }: Member): Promise<{ deleteAfter: number }> {
    const account = await this.accounts.account(t, playerId);
    if (account.deleteAfter !== null) return { deleteAfter: account.deleteAfter };
    const deleteAfter = this.base.clock.now() + GRACE_DAYS * DAY;
    const reader = readerOf(account);
    const { staying, awake } = await this.others(t, familyId, playerId);
    await this.outbox.add(t, staying ? leavingMail(reader, { deleteAfter }) : deletionMail(reader, { deleteAfter }));
    await t.query('UPDATE accounts SET delete_after = $2 WHERE player_id = $1', [playerId, deleteAfter]);
    if (!awake) await this.askSupport(t, { playerId, familyId }, staying > 0);
    return { deleteAfter };
  }

  /**
   * Children stay, but nobody who may decide about them; or somebody who is paused takes the whole family along, with
   * everything that the pause is about. A person of our team looks at it before the 14 days are over. The words stand in
   * the export of this grown-up, too.
   */
  private async askSupport(t: Tx, { playerId, familyId }: Member, familyStays: boolean): Promise<void> {
    const [row] = await t.query<{ paused: boolean; kids: number }>(
      `SELECT p.suspended AS paused, (SELECT count(*) FROM players WHERE family_id = $2 AND role = 'kid') AS kids
       FROM players p WHERE p.id = $1`,
      [playerId, familyId],
    );
    const why = familyStays
      ? row!.kids > 0 && 'no other grown-up can decide about the children at the moment'
      : row!.paused && 'the account is paused, and the whole family would go';
    if (why) await signal(t, playerId, 'leaving', why, this.base.clock.now());
  }

  async keep(session: PlayerSession): Promise<void> {
    await this.base.db.tx(async (t) => {
      const [account] = await t.query<{ delete_after: number | null }>(
        'SELECT delete_after FROM accounts WHERE player_id = $1 FOR UPDATE',
        [session.playerId],
      );
      if (!account) throw refuse('session');
      // whoever keeps the account does not want an old letter to begin it all again
      await this.accounts.endLinks(t, 'leave', session.playerId);
      if (account.delete_after === null) return;
      await t.query('UPDATE accounts SET delete_after = NULL WHERE player_id = $1', [session.playerId]);
      await t.query("DELETE FROM signals WHERE player_id = $1 AND rule = 'leaving'", [session.playerId]);
      // the days of an address that nobody has confirmed may be over by now: they begin again, with a link that works
      if (this.mustConfirm) await this.accounts.renewLink(t, session.playerId);
    });
  }

  /**
   * Grown-ups of the family besides this one: all of them, and those on whom a letter can count. Who has asked to leave
   * is not one of them, and neither is somebody whose address is not confirmed: we may forget them any day. `awake` are
   * those of them who are not paused, so they can do everything for the children.
   */
  private async others(
    t: Queryable,
    familyId: string,
    playerId: string,
  ): Promise<{ all: number; staying: number; awake: number }> {
    const stays = 'a.delete_after IS NULL AND (a.verified_at IS NOT NULL OR NOT $3)';
    const [row] = await t.query<{ all: number; staying: number; awake: number }>(
      `SELECT count(*) AS "all", count(*) FILTER (WHERE ${stays}) AS staying,
              count(*) FILTER (WHERE ${stays} AND NOT p.suspended) AS awake
       FROM accounts a JOIN players p ON p.id = a.player_id WHERE p.family_id = $1 AND p.id <> $2`,
      [familyId, playerId, this.mustConfirm],
    );
    return row!;
  }

  private get mustConfirm(): boolean {
    return this.base.config.emailVerification === 'required';
  }

  /**
   * A child's place, at once. Nobody can undo it, so it does not hang on an invitation that no one has answered yet: like
   * for a new child, the address has to be confirmed. The parent who said yes for this child hears of it in any case.
   */
  async removeKid(session: PlayerSession, kidId: string, password: string): Promise<void> {
    await this.accounts.needPassword(session.playerId, password);
    await this.base.db.tx(async (t) => {
      await this.families.lock(t, session.familyId);
      await this.families.needVerified(t, session.playerId);
      await this.families.needSay(t, session);
      const [kid] = await t.query<{ role: string; nickname: string }>(
        'SELECT role, nickname FROM players WHERE id = $1 AND family_id = $2',
        [kidId, session.familyId],
      );
      if (!kid) throw refuse('notFound');
      if (kid.role !== 'kid') throw refuse('invalid', 'Grown-ups delete their own account themselves');
      const { familyId } = session;
      await this.consents.tellDeleted(t, { playerId: kidId, nickname: kid.nickname });
      await this.eraseMember(t, { playerId: kidId, familyId });
    });
  }

  // ---------------------------------------------------------------- the end

  /** One leaves, the family stays. The caller holds the family and has made sure that this is allowed. */
  async eraseMember(t: Tx, { playerId, familyId }: Member): Promise<void> {
    await this.consents.end(t, [playerId]);
    await this.erasePlayer(t, playerId);
    await this.notices.send(t, { topic: 'family', family: familyId });
    t.afterCommit(() => this.familyNews.look(familyId));
  }

  /** The foreign keys take everything else along. */
  private async erasePlayer(t: Tx, playerId: string): Promise<void> {
    await t.query("SELECT set_config('game.erase', 'on', TRUE)");
    await this.sessions.revokeAll(t, playerId);
    // receipts name the account at the store; the number of the payment is all that the books need
    await t.query('UPDATE orders SET receipt_enc = NULL WHERE ordered_by = $1', [playerId]);
    await t.query('DELETE FROM players WHERE id = $1', [playerId]);
  }

  async eraseFamily(t: Tx, familyId: string): Promise<void> {
    await t.query("SELECT set_config('game.erase', 'on', TRUE)");
    // by id like everywhere (players.ts): a DELETE takes them as they lie on the disk, and two would wait in a circle
    const members = await t.query<{ id: string }>(
      'SELECT id FROM players WHERE family_id = $1 ORDER BY id FOR UPDATE',
      [familyId],
    );
    await this.consents.end(
      t,
      members.map(({ id }) => id),
    );
    await this.notices.send(t, { ended: { family: familyId } });
    await t.query('UPDATE orders SET receipt_enc = NULL WHERE family_id = $1', [familyId]);
    await t.query('DELETE FROM families WHERE id = $1', [familyId]);
  }

  /** Job: accounts whose 14 days are over. */
  async deleteDue(): Promise<string> {
    const { families, members } = await this.eraseAll('a.delete_after <= $1', this.base.clock.now());
    return `${families} families and ${members} single accounts deleted`;
  }

  /** Job: addresses that nobody has confirmed. Without a letter, because the first one says that no other will come. */
  async forgetUnconfirmed(): Promise<string> {
    if (!this.mustConfirm) return 'nobody has to confirm an address here';
    const { families, members } = await this.eraseAll(
      // who has asked for the deletion got a letter with a later day, and deleteDue() keeps to it
      'a.verified_at IS NULL AND a.delete_after IS NULL AND a.verify_sent_at <= $1',
      this.base.clock.now() - UNCONFIRMED_DAYS * DAY,
    );
    return `${families} families and ${members} single accounts forgotten, nobody had confirmed their address`;
  }

  /**
   * Erases the accounts for which `over` is true, each in a transaction of its own. The rest waits for the next run.
   * Who asked first goes first: when two leave together, the second one was told that the family goes along.
   */
  private async eraseAll(over: string, time: number): Promise<{ families: number; members: number }> {
    const { db } = this.base;
    const found = await db.query<{ player_id: string; family_id: string }>(
      `SELECT a.player_id, p.family_id FROM accounts a JOIN players p ON p.id = a.player_id
       WHERE ${over} ORDER BY a.delete_after LIMIT ${MOST_AT_ONCE}`,
      [time],
    );
    const erased = { families: 0, members: 0 };
    await each(found, async ({ player_id: playerId, family_id: familyId }) => {
      const what = await db.tx((t) => this.eraseOne(t, { playerId, familyId }, over, time));
      if (what) erased[what]++;
    });
    return erased;
  }

  /** The last grown-up takes the whole family along. null: there is nothing to erase any more. */
  private async eraseOne(
    t: Tx,
    { playerId, familyId }: Member,
    over: string,
    time: number,
  ): Promise<'families' | 'members' | null> {
    await t.query('SELECT 1 FROM families WHERE id = $1 FOR UPDATE', [familyId]);
    // Somebody changes their mind or opens the link in this very second. Neither waits for the lock of the family, so
    // the row of the account is locked as well: from here on it stays as it is
    const [account] = await t.query<{ delete_after: number | null }>(
      `SELECT a.delete_after FROM accounts a WHERE a.player_id = $2 AND ${over} FOR UPDATE`,
      [time, playerId],
    );
    if (!account) return null;
    // Whoever asked for it hears when it is done. infra/backup/forget.sql marks with 0 who had left before a restore
    const reader = account.delete_after ? readerOf(await this.accounts.account(t, playerId)) : null;
    const { all, staying } = await this.others(t, familyId, playerId);
    const last = all === 0;
    if (last) await this.eraseFamily(t, familyId);
    else {
      // a child who has played on this phone would stay on it. The own phone of the child goes on
      await this.sessions.endKidsBeside(t, [playerId]);
      await this.eraseMember(t, { playerId, familyId });
    }
    if (reader) {
      const proofs = (await proofsOf(t, this.base.lookup, reader.to)).length > 0;
      await this.outbox.add(t, goneMail(reader, { family: last, othersStay: staying > 0, proofs }));
    }
    return last ? 'families' : 'members';
  }

  /** Job: asks families who have been away for eleven months, and deletes them a month later. */
  async deleteInactive(): Promise<string> {
    const { db, clock } = this.base;
    const now = clock.now();
    const today = utcDay(now);
    const quiet = await db.query<{ id: string }>(
      `SELECT id FROM families WHERE warned_at IS NULL AND last_day <= $1 LIMIT ${MOST_AT_ONCE}`,
      [addDays(today, WARNING_DAYS - INACTIVE_DAYS)],
    );
    await each(quiet, ({ id }) =>
      db.tx(async (t) => {
        const { count } = await t.query('UPDATE families SET warned_at = $2 WHERE id = $1 AND warned_at IS NULL', [
          id,
          now,
        ]);
        if (count === 0) return;
        const adults = await t.query<{ id: string }>(
          `SELECT p.id FROM players p JOIN accounts a ON a.player_id = p.id WHERE p.family_id = $1 AND ${mayHear('p')}`,
          [id],
        );
        for (const adult of adults) {
          const reader = readerOf(await this.accounts.account(t, adult.id));
          await this.outbox.add(t, inactivityMail(reader, { deleteAfter: now + WARNING_DAYS * DAY }));
        }
      }),
    );
    const gone = await db.query<{ id: string }>(
      `SELECT id FROM families WHERE warned_at <= $1 AND last_day <= $2 LIMIT ${MOST_AT_ONCE}`,
      [now - WARNING_DAYS * DAY, addDays(today, -INACTIVE_DAYS)],
    );
    await each(gone, ({ id }) =>
      db.tx(async (t) => {
        const [still] = await t.query('SELECT 1 FROM families WHERE id = $1 AND warned_at IS NOT NULL FOR UPDATE', [
          id,
        ]);
        if (still) await this.eraseFamily(t, id);
      }),
    );
    return `${quiet.length} families asked, ${gone.length} deleted after a year without playing`;
  }
}
