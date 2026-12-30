/**
 * The yes of a parent for a child. A day later a second letter asks whether it was really the parent, and its link takes
 * the yes back with one button, without the app and without a password: whoever can read the mails to an address owns the
 * account, as for a new password. How long the proof of a yes is kept: docs/legal/DATA_MAP.md.
 */
import type { RouteReply } from '@game/core';
import { DAY } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import { childDeletedMail, consentMail, nameFor } from '../mail/index.ts';
import type { Accounts } from './accounts.ts';
import { normalEmail } from './accounts.ts';
import type { Base } from './base.ts';
import type { ConsentProof } from './consent-proofs.ts';
import { keepProof, PROOF_YEARS, proofsOf } from './consent-proofs.ts';
import { CONSENT_VERSIONS } from './consent-versions.ts';
import { each } from './farewell.ts';
import type { Reader } from './letters.ts';
import { mayHear, readerOf } from './letters.ts';
import type { Outbox } from './outbox.ts';

/** The page behind the link says it, too. */
export const CONSENT_LINK_DAYS = 30;
/**
 * In one run. All letters leave through one queue, one after the other, and somebody who waits for a link to a new
 * password must not stand behind thousands of these. The job comes often enough for every parent of a busy day.
 */
const LETTERS_AT_ONCE = 200;

/**
 * Every yes `c` for a child `k`, with every grown-up `g` of the family and the account `a`. Never with an address that
 * nobody has confirmed: there we have promised not to write again. $1 is whether an unconfirmed address is fine here.
 */
const YES_AND_GROWN_UPS = `consents c JOIN players k ON k.id = c.player_id JOIN players g ON g.family_id = k.family_id
  JOIN accounts a ON a.player_id = g.id AND (a.verified_at IS NOT NULL OR $1)`;
/** A child has one yes for each text that somebody agreed to, and the last one counts. */
const IS_LAST = `NOT EXISTS (
  SELECT 1 FROM consents n WHERE n.player_id = c.player_id AND (n.at, n.version) > (c.at, c.version))`;
/** Whose yes it was: of whoever said it or, when that one has left and no other yes came after it, of those who stay. */
const IS_THEIRS = `(c.given_by = g.id OR (c.given_by IS NULL AND ${IS_LAST}))`;

/** Whoever said this yes has left, or must not get a letter now because it could put somebody in danger. */
const HAS_NOBODY = `NOT EXISTS (SELECT 1 FROM players y WHERE y.id = c.given_by AND ${mayHear('y')})`;
/** Who reads about a yes: whoever said it and, when that is nobody, the others instead. */
const HEARS = `${mayHear('g')} AND (c.given_by = g.id OR (${HAS_NOBODY} AND ${IS_LAST}))`;
/** Whoever has asked to leave is only asked about a yes of their own: about all others they have decided already. */
const IS_ASKED = `${HEARS} AND (c.given_by = g.id OR a.delete_after IS NULL)`;

export interface Member {
  playerId: string;
  familyId: string;
}
/** Without an end: it stands until today. */
export type KnownYes = Omit<ConsentProof, 'endedAt'> & { endedAt: number | null };
type Look = RouteReply<'POST /v1/auth/consent'>;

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
      `SELECT c.player_id AS kid, c.version, k.family_id AS family FROM ${YES_AND_GROWN_UPS}
       WHERE c.told_at IS NULL AND c.at <= $2 AND ${IS_ASKED}
       GROUP BY c.player_id, c.version, k.id ORDER BY c.at LIMIT ${LETTERS_AT_ONCE}`,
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
    for (const { id, yours, stillThere, reader } of readers) {
      const link = await this.accounts.link(t, 'consent', id, CONSENT_LINK_DAYS * DAY, kid.playerId);
      await this.outbox.add(
        t,
        consentMail(reader, { link, ...yes, version, yours, stillThere, ...(operator ? { operator } : {}) }),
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
         SELECT DISTINCT ON (c.player_id) c.player_id, c.version FROM ${YES_AND_GROWN_UPS}
         WHERE a.email_hash = $2 AND ${IS_ASKED} ORDER BY c.player_id, c.at DESC, c.version DESC)`,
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

  /** Who is asked about the yes to this version of the text. Without a version: who hears that the last one has ended. */
  private async readers(
    t: Queryable,
    kidId: string,
    version?: string,
  ): Promise<Array<{ id: string; yours: boolean; stillThere: boolean; reader: Reader }>> {
    const [which, params] =
      version === undefined ? [`${HEARS} AND ${IS_LAST}`, []] : [`${IS_ASKED} AND c.version = $3`, [version]];
    const rows = await t.query<{ id: string; yours: boolean; stillThere: boolean }>(
      `SELECT g.id, c.given_by IS NOT DISTINCT FROM g.id AS yours, c.given_by IS NOT NULL AS "stillThere"
       FROM ${YES_AND_GROWN_UPS} WHERE c.player_id = $2 AND ${which} ORDER BY g.id`,
      [this.anyAddress, kidId, ...params],
    );
    const readers = [];
    for (const row of rows) readers.push({ ...row, reader: readerOf(await this.accounts.account(t, row.id)) });
    return readers;
  }

  private get anyAddress(): boolean {
    return this.base.config.emailVerification === 'optional';
  }

  // ---------------------------------------------------------------- the end of a yes

  /**
   * Before somebody is erased, or everybody of a family. Whatever yes ends with them, its proof stays: a child takes the
   * rows along, and a grown-up the name behind them. Children who stay without the one who had said yes for them need
   * somebody else who stands behind it, so the second letter goes out once more, to the others. The caller holds the family.
   */
  async end(t: Tx, leaving: readonly string[]): Promise<void> {
    await this.prove(t, 'c.player_id = ANY($2::UUID[]) OR c.given_by = ANY($2::UUID[])', [leaving]);
    await t.query(
      `UPDATE consents c SET told_at = NULL
       WHERE c.given_by = ANY($1::UUID[]) AND NOT c.player_id = ANY($1::UUID[]) AND ${IS_LAST}`,
      [leaving],
    );
  }

  /** Each yes `c` that is ending leaves a line, whoever may hear of it now. The first one of `values` is $2. */
  private async prove(t: Tx, which: string, values: readonly unknown[]): Promise<void> {
    if (PROOF_YEARS === 0) return;
    const { clock, lookup } = this.base;
    const yeses = await t.query<{ id: string; version: string; at: number; own: boolean }>(
      `SELECT g.id, c.version, c.at, c.given_by IS NOT NULL AS own FROM ${YES_AND_GROWN_UPS}
       WHERE ${IS_THEIRS} AND (${which})`,
      [this.anyAddress, ...values],
    );
    for (const { id, ...yes } of yeses) {
      const { email } = await this.accounts.account(t, id);
      await keepProof(t, lookup, email, { ...yes, endedAt: clock.now() });
    }
  }

  /** What stands, and what has ended in the last years. For a person of our team who answers "I never agreed". */
  async everyYesOf(address: string): Promise<KnownYes[]> {
    const { db, lookup } = this.base;
    const standing = await db.query<KnownYes>(
      `SELECT c.version, c.at, NULL AS "endedAt", c.given_by IS NOT NULL AS own FROM ${YES_AND_GROWN_UPS}
       WHERE a.email_hash = $2 AND ${IS_THEIRS} ORDER BY c.at, c.version`,
      [this.anyAddress, lookup.hash('email', normalEmail(address))],
    );
    return [...standing, ...(await proofsOf(db, lookup, address))];
  }

  // ---------------------------------------------------------------- the page behind the link

  /** What the page shows first. The name is the one of the letter, also when the browser speaks another language. */
  async look(token: string): Promise<Look> {
    const { nickname, locale, at, from } = await this.behind(this.base.db, token);
    return { nickname: nameFor({ locale }, nickname), at, from, version: CONSENT_VERSIONS[0] };
  }

  /**
   * A grown-up says yes for a child whose first yes has left with somebody else. `version` is the text that the page has
   * shown: during an update two servers with different ones stand side by side. This yes comes out of the mailbox itself,
   * so no letter asks once more whether it was really this one.
   */
  async renew(token: string, version: string): Promise<void> {
    const { db, clock } = this.base;
    const { familyId } = await this.behind(db, token);
    await db.tx(async (t) => {
      await t.query('SELECT 1 FROM families WHERE id = $1 FOR UPDATE', [familyId]);
      const { holderId, kidId, from } = await this.behind(t, token);
      // a second tap, or the other grown-up was quicker
      if (from !== 'nobody') return;
      // for the same text it takes the place of the first yes. Whoever has left has a line of that one already
      await this.prove(t, 'c.player_id = $2 AND c.version = $3 AND c.given_by IS NOT NULL', [kidId, version]);
      await t.query(
        `INSERT INTO consents (player_id, version, given_by, at, told_at) VALUES ($1, $2, $3, $4, $4)
         ON CONFLICT (player_id, version) DO UPDATE SET given_by = $3, at = $4, told_at = $4`,
        [kidId, version, holderId, clock.now()],
      );
    });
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
    from: Look['from'];
  }> {
    const { playerId, familyId, about } = await this.accounts.holderOf(db, 'consent', token);
    const [yes] = await db.query<{ kidId: string; nickname: string; locale: string; at: number; from: Look['from'] }>(
      `SELECT k.id AS "kidId", k.nickname, g.state -> 'profile' ->> 'locale' AS locale, c.at,
              CASE WHEN c.given_by = g.id THEN 'you' WHEN ${HAS_NOBODY} THEN 'nobody' ELSE 'somebody' END AS "from"
       FROM players g JOIN players k ON k.family_id = g.family_id AND k.role = 'kid' JOIN consents c ON c.player_id = k.id
       WHERE g.id = $1 AND k.id = $2 ORDER BY c.at DESC, c.version DESC LIMIT 1`,
      [playerId, about],
    );
    if (!yes) throw refuse('token');
    return { holderId: playerId, familyId, ...yes };
  }
}
