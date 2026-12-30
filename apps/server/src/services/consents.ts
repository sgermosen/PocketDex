/**
 * The yes of a parent for a child. A day later a second letter asks whether it was really the parent, and its link takes
 * the yes back with one button, without the app and without a password: whoever can read the mails to an address owns the
 * account, as for a new password. How long the proof of a yes is kept: docs/legal/DATA_MAP.md.
 */
import { DAY } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import { childDeletedMail, consentMail, nameFor } from '../mail/index.ts';
import type { Accounts } from './accounts.ts';
import { normalEmail } from './accounts.ts';
import type { Base } from './base.ts';
import { each } from './farewell.ts';
import type { Reader } from './letters.ts';
import { readerOf } from './letters.ts';
import type { Outbox } from './outbox.ts';

/** The page behind the link says it, too. */
export const CONSENT_LINK_DAYS = 30;
/**
 * In one run. All letters leave through one queue, one after the other, and somebody who waits for a link to a new
 * password must not stand behind thousands of these. The job comes often enough for every parent of a busy day.
 */
const LETTERS_AT_ONCE = 200;

/**
 * Every yes `c` for a child `k` with the grown-ups `g` who hear about it: who said it or, when that one has left, those
 * who are still there. Never with an address that nobody has confirmed: there we have promised not to write again. $1 is
 * whether an unconfirmed address is fine here.
 */
const YES_AND_READERS = `consents c JOIN players k ON k.id = c.player_id
  JOIN players g ON g.family_id = k.family_id AND g.id = COALESCE(c.given_by, g.id)
  JOIN accounts a ON a.player_id = g.id AND (a.verified_at IS NOT NULL OR $1)`;

export interface Member {
  playerId: string;
  familyId: string;
}

export class Consents {
  private readonly base: Base;
  private readonly accounts: Accounts;
  private readonly outbox: Outbox;
  private readonly erase: (t: Tx, kid: Member) => Promise<void>;

  /** `erase` is Farewell.eraseMember. It comes as a function, because farewell.ts needs this service as well. */
  constructor(base: Base, accounts: Accounts, outbox: Outbox, erase: (t: Tx, kid: Member) => Promise<void>) {
    this.base = base;
    this.accounts = accounts;
    this.outbox = outbox;
    this.erase = erase;
  }

  // ---------------------------------------------------------------- letters

  /** Job: the second letter, a day after the yes. A child that is gone by then has taken its row along. */
  async remind(): Promise<string> {
    const { db, clock } = this.base;
    const due = await db.query<{ kid: string; version: string; family: string }>(
      `SELECT c.player_id AS kid, c.version, k.family_id AS family FROM ${YES_AND_READERS}
       WHERE c.told_at IS NULL AND c.at <= $2 GROUP BY c.player_id, c.version, k.id ORDER BY c.at LIMIT ${LETTERS_AT_ONCE}`,
      [this.anyAddress, clock.now() - DAY],
    );
    let letters = 0;
    await each(due, async ({ kid, version, family }) => {
      letters += await db.tx((t) => this.remindOf(t, { playerId: kid, familyId: family }, version));
    });
    return `${letters} second letters about a yes`;
  }

  private async remindOf(t: Tx, kid: Member, version: string): Promise<number> {
    // The family, then the child, like everywhere: in this very second somebody may delete it or leave, or the child asks
    // its grown-ups something. Each link below holds the account of its reader and wants the child, for `about`
    await t.query('SELECT 1 FROM families WHERE id = $1 FOR KEY SHARE', [kid.familyId]);
    await t.query('SELECT 1 FROM players WHERE id = $1 FOR KEY SHARE', [kid.playerId]);
    const readers = await this.readers(t, kid.playerId, version);
    if (!readers.length) return 0;
    // with several servers this decides who writes
    const [yes] = await t.query<{ at: number; nickname: string }>(
      `UPDATE consents c SET told_at = $3 FROM players k
       WHERE c.player_id = $1 AND c.version = $2 AND c.told_at IS NULL AND k.id = c.player_id RETURNING c.at, k.nickname`,
      [kid.playerId, version, this.base.clock.now()],
    );
    if (!yes) return 0;
    const { operator } = this.base.config;
    for (const { id, yours, reader } of readers) {
      const link = await this.accounts.link(t, 'consent', id, CONSENT_LINK_DAYS * DAY, kid.playerId);
      await this.outbox.add(
        t,
        consentMail(reader, { link, ...yes, version, yours, ...(operator ? { operator } : {}) }),
      );
    }
    return readers.length;
  }

  /**
   * A parent has answered the second letter, or comes when its link is too old: the job writes it once more. It goes to
   * the address of the account and never to the one above the answer, which anybody can invent. Returns for how many
   * children.
   */
  async writeAgain(address: string): Promise<number> {
    const { db, lookup } = this.base;
    const { count } = await db.query(
      `UPDATE consents SET told_at = NULL WHERE (player_id, version) IN (
         SELECT DISTINCT ON (c.player_id) c.player_id, c.version FROM ${YES_AND_READERS}
         WHERE a.email_hash = $2 ORDER BY c.player_id, c.at DESC, c.version DESC)`,
      [this.anyAddress, lookup.hash('email', normalEmail(address))],
    );
    return count;
  }

  /**
   * Before a grown-up deletes a child. The caller holds the family. `except`: who does it with the link of a letter, and
   * reads on the page that it is done.
   */
  async tellDeleted(t: Tx, kid: { playerId: string; nickname: string }, except?: string): Promise<void> {
    for (const { id, reader } of await this.readers(t, kid.playerId))
      if (id !== except)
        await this.outbox.add(t, childDeletedMail(reader, { nickname: kid.nickname, at: this.base.clock.now() }));
  }

  /** Who hears about the yes to this version of the text, without a version: about the last one. */
  private async readers(
    t: Queryable,
    kidId: string,
    version?: string,
  ): Promise<Array<{ id: string; yours: boolean; reader: Reader }>> {
    const rows = await t.query<{ id: string; yours: boolean }>(
      `SELECT g.id, c.given_by IS NOT NULL AS yours FROM ${YES_AND_READERS}
       WHERE c.player_id = $2 AND c.version = COALESCE(
         $3, (SELECT version FROM consents WHERE player_id = $2 ORDER BY at DESC, version DESC LIMIT 1))
       ORDER BY g.id`,
      [this.anyAddress, kidId, version ?? null],
    );
    const readers = [];
    for (const row of rows) readers.push({ ...row, reader: readerOf(await this.accounts.account(t, row.id)) });
    return readers;
  }

  private get anyAddress(): boolean {
    return this.base.config.emailVerification === 'optional';
  }

  // ---------------------------------------------------------------- the page behind the link

  /** What the page shows first. The name is the one of the letter, also when the browser speaks another language. */
  async look(token: string): Promise<{ nickname: string; at: number; yours: boolean }> {
    const { nickname, locale, at, yours } = await this.behind(this.base.db, token);
    return { nickname: nameFor({ locale }, nickname), at, yours };
  }

  /** The profile of the child goes at once, and every link that speaks of it. */
  async takeBack(token: string): Promise<void> {
    const { db } = this.base;
    const { familyId } = await this.behind(db, token);
    await db.tx(async (t) => {
      await t.query('SELECT 1 FROM families WHERE id = $1 FOR UPDATE', [familyId]);
      // read again behind the lock: somebody taps twice, or deletes the profile in the app in this very second
      const { kidId, nickname, holderId } = await this.behind(t, token);
      // when the parent who said yes has gone, each of the others has such a link
      await this.tellDeleted(t, { playerId: kidId, nickname }, holderId);
      await this.erase(t, { playerId: kidId, familyId });
    });
  }

  /** The last yes for the child that this link speaks of. Whatever does not fit together is a link that does not work. */
  private async behind(
    db: Queryable,
    token: string,
  ): Promise<{
    holderId: string;
    kidId: string;
    familyId: string;
    nickname: string;
    locale: string;
    at: number;
    yours: boolean;
  }> {
    const { playerId, familyId, about } = await this.accounts.holderOf(db, 'consent', token);
    const [yes] = await db.query<{ kidId: string; nickname: string; locale: string; at: number; yours: boolean }>(
      `SELECT k.id AS "kidId", k.nickname, g.state -> 'profile' ->> 'locale' AS locale, c.at,
              c.given_by IS NOT DISTINCT FROM g.id AS yours
       FROM players g JOIN players k ON k.family_id = g.family_id AND k.role = 'kid' JOIN consents c ON c.player_id = k.id
       WHERE g.id = $1 AND k.id = $2 ORDER BY c.at DESC, c.version DESC LIMIT 1`,
      [playerId, about],
    );
    if (!yes) throw refuse('token');
    return { holderId: playerId, familyId, ...yes };
  }
}
