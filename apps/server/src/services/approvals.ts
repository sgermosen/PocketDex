/**
 * Questions that only a grown-up may answer. Every kind of question has a desk: it knows what the grown-up reads, what
 * has to be locked, and what a yes or a no does. The first answer counts, whoever of the grown-ups gives it.
 *
 *   approvals.desks.set('trade', { describe, lock, decide });
 *   await approvals.ask(t, { kid, kind: 'trade', subject });      // in the transaction of whoever needs the yes
 */
import type { ApprovalInfo, ApprovalKind } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import { noonOf, utcDay } from '../lib/clock.ts';
import { newId } from '../lib/ids.ts';
import { approvalMail } from '../mail/index.ts';
import type { MailLanguage } from '../mail/texts.ts';
import { mailLanguage } from '../mail/texts.ts';
import type { Accounts } from './accounts.ts';
import type { Base } from './base.ts';
import { iso } from './export.ts';
import type { Families } from './families.ts';
import type { Notices } from './notices.ts';
import type { Outbox } from './outbox.ts';
import type { PlayerRow } from './players.ts';
import type { PlayerSession } from './sessions.ts';

export interface Question {
  id: string;
  familyId: string;
  kidId: string;
  kind: ApprovalKind;
  /** Id of the friendship or the trade that waits for the answer. */
  subject: string;
}

export interface Desk {
  /** What the grown-up reads, in this language. null: there is nothing to decide any more, or not now. */
  describe(
    db: Queryable,
    question: Question,
    language: MailLanguage,
  ): Promise<Pick<ApprovalInfo, 'title' | 'detail' | 'other' | 'trade'> | null>;
  /**
   * Locks the two players and the grown-up `by` with one players.lock, then the row behind `subject`. The family is
   * held already. false when describe() would give null.
   */
  lock(t: Tx, question: Question, by: string): Promise<boolean>;
  /** What the answer does. Runs once, after lock(); the answer itself is written already. */
  decide(t: Tx, question: Question, yes: boolean, by: string): Promise<void>;
}

const COLUMNS = 'q.id, q.family_id AS "familyId", q.kid_id AS "kidId", q.kind, q.subject';
/** Every question is looked up by itself, also for the number in GET /v1/me. */
const LIST_MAX = 100;

export class Approvals {
  readonly desks = new Map<ApprovalKind, Desk>();
  private readonly base: Base;
  private readonly accounts: Accounts;
  private readonly families: Families;
  private readonly outbox: Outbox;
  private readonly notices: Notices;

  constructor(base: Base, accounts: Accounts, families: Families, outbox: Outbox, notices: Notices) {
    this.base = base;
    this.accounts = accounts;
    this.families = families;
    this.outbox = outbox;
    this.notices = notices;
  }

  // ---------------------------------------------------------------- for the areas that need a yes

  /**
   * Before players.lock for everybody who may ask or answer: a question points to the family, and in the wrong order
   * two requests wait for each other. No stronger than the foreign key itself, because the seeds of a new day need
   * the family while they hold a player (services/seeds.ts).
   */
  async hold(t: Tx, familyId: string): Promise<void> {
    await t.query('SELECT 1 FROM families WHERE id = $1 FOR KEY SHARE', [familyId]);
  }

  /** Asks the grown-ups of this child. Asking again changes nothing. The caller holds the family and the players. */
  async ask(t: Tx, { kid, kind, subject }: { kid: PlayerRow; kind: ApprovalKind; subject: string }): Promise<void> {
    const { count } = await t.query(
      `INSERT INTO approvals (id, family_id, kid_id, kind, subject, created_at) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (kind, subject, family_id) DO NOTHING`,
      [newId(), kid.familyId, kid.id, kind, subject, this.base.clock.now()],
    );
    if (count === 0) return;
    await this.notices.send(t, { topic: 'approval', family: kid.familyId });
    await this.write(t, kid, kind);
  }

  /** At most one mail a day for each grown-up, however much is asked. The game shows all questions. */
  private async write(t: Tx, kid: PlayerRow, kind: ApprovalKind): Promise<void> {
    // nobody has shown that an unconfirmed address belongs to this family
    const readers = await t.query<{ player_id: string }>(
      `WITH due AS (
         SELECT a.player_id FROM accounts a JOIN players p ON p.id = a.player_id
         WHERE p.family_id = $1 AND NOT p.suspended AND a.verified_at IS NOT NULL AND a.asked_on IS DISTINCT FROM $2::DATE
         ORDER BY a.player_id FOR UPDATE OF a)
       UPDATE accounts a SET asked_on = $2 FROM due WHERE a.player_id = due.player_id RETURNING a.player_id`,
      [kid.familyId, utcDay(this.base.clock.now())],
    );
    for (const { player_id } of readers) {
      const { email, locale } = await this.accounts.account(t, player_id);
      await this.outbox.add(t, approvalMail({ to: email, locale }, { nickname: kid.state.profile.nickname, kind }));
    }
  }

  /** Nobody has to answer any more. What was answered stays for 90 days. */
  async drop(t: Tx, kind: ApprovalKind, subject: string): Promise<void> {
    const gone = await t.query<{ family_id: string }>(
      'DELETE FROM approvals WHERE kind = $1 AND subject = $2 AND answered_at IS NULL RETURNING family_id',
      [kind, subject],
    );
    for (const { family_id } of gone) await this.notices.send(t, { topic: 'approval', family: family_id });
  }

  /** Questions about these players come or go, because somebody is paused or plays again. The answer stays with the desk. */
  async lookAgain(t: Tx, playerIds: string[]): Promise<void> {
    const rows = await t.query<{ family_id: string }>(
      `SELECT DISTINCT q.family_id FROM approvals q JOIN friendships f ON f.id = q.subject
       WHERE q.kind = 'friend' AND q.answered_at IS NULL
         AND (CASE WHEN f.a_id = q.kid_id THEN f.b_id ELSE f.a_id END) = ANY($1::UUID[]) ORDER BY q.family_id`,
      [playerIds],
    );
    for (const { family_id } of rows) await this.notices.send(t, { topic: 'approval', family: family_id });
  }

  // ---------------------------------------------------------------- for the grown-ups

  /** Open questions of the own family, oldest first; whoever answers makes room for the next. A child has none. */
  async open(session: Pick<PlayerSession, 'playerId' | 'familyId' | 'role'>): Promise<ApprovalInfo[]> {
    if (session.role !== 'adult') return [];
    const { db } = this.base;
    const questions = await db.query<Question & { created_at: number; nickname: string }>(
      `SELECT ${COLUMNS}, q.created_at, k.nickname FROM approvals q JOIN players k ON k.id = q.kid_id
       WHERE q.family_id = $1 AND q.answered_at IS NULL ORDER BY q.created_at, q.id LIMIT $2`,
      [session.familyId, LIST_MAX],
    );
    if (!questions.length) return [];
    const [reader] = await db.query<{ locale: string }>(
      "SELECT state -> 'profile' ->> 'locale' AS locale FROM players WHERE id = $1",
      [session.playerId],
    );
    const infos: ApprovalInfo[] = [];
    for (const { created_at, nickname, ...question } of questions) {
      const { id, kind, kidId } = question;
      const words = await this.desks.get(kind)?.describe(db, question, mailLanguage(reader?.locale));
      if (words) infos.push({ id, kind, kid: { playerId: kidId, nickname }, ...words, createdAt: noonOf(created_at) });
    }
    return infos;
  }

  /**
   * One answer for each question. The same again is fine, because a phone may have missed the reply; the opposite is
   * a conflict. Locks: the family, what the desk needs, the question.
   */
  async answer(session: Pick<PlayerSession, 'playerId' | 'familyId'>, id: string, yes: boolean): Promise<void> {
    const { playerId, familyId } = session;
    await this.base.db.tx(async (t) => {
      await this.hold(t, familyId);
      const [question] = await t.query<Question>(
        `SELECT ${COLUMNS} FROM approvals q WHERE q.id = $1 AND q.family_id = $2`,
        [id, familyId],
      );
      const desk = question && this.desks.get(question.kind);
      if (!desk) throw refuse('notFound');
      // a no as well: it is the last word, and the grown-ups who are really there could not take it back
      await this.families.needVerified(t, playerId);
      const there = await desk.lock(t, question, playerId);
      // the grown-up may have been deleted since the request began, and then nobody is there who could sign
      const [row] = await t.query<{ answer: boolean | null; suspended: boolean }>(
        'SELECT q.answer, g.suspended FROM approvals q JOIN players g ON g.id = $2 WHERE q.id = $1 FOR UPDATE OF q',
        [id, playerId],
      );
      if (row && row.answer !== null) {
        if (row.answer === yes) return;
        throw refuse('conflict', 'Somebody has already answered');
      }
      if (!row || !there) throw refuse('notFound');
      // paused since this request began
      if (row.suspended) throw refuse('suspended');
      await t.query('UPDATE approvals SET answered_at = $2, answer = $3, answered_by = $4 WHERE id = $1', [
        id,
        this.base.clock.now(),
        yes,
        playerId,
      ]);
      await desk.decide(t, question, yes, playerId);
      await this.notices.send(t, { topic: 'approval', family: familyId });
    });
  }

  // ---------------------------------------------------------------- export

  /**
   * Every question about this child, and what a grown-up has said. The last nod to a trade may be the one of the other
   * child, and so only the day of such a question is told. For a friendship nobody but the own child has done something.
   */
  async stored(db: Queryable, playerId: string): Promise<unknown[]> {
    const rows = await db.query<{
      kind: ApprovalKind;
      created_at: number;
      answered_at: number | null;
      answer: boolean | null;
      answered_by: string | null;
    }>(
      `SELECT kind, created_at, answered_at, answer, answered_by FROM approvals
       WHERE kid_id = $1 ORDER BY created_at, id`,
      [playerId],
    );
    return rows.map((r) => ({
      kind: r.kind,
      ...(r.kind === 'trade' ? { askedOn: utcDay(r.created_at) } : { askedAt: iso(r.created_at) }),
      answer: r.answer === null ? null : r.answer ? 'yes' : 'no',
      answeredAt: iso(r.answered_at),
      answeredBy: r.answered_by,
    }));
  }

  /** The day of the last mail about a question. Children get none. */
  async lastMail(db: Queryable, playerId: string): Promise<string | null> {
    const [row] = await db.query<{ asked_on: string | null }>('SELECT asked_on FROM accounts WHERE player_id = $1', [
      playerId,
    ]);
    return row?.asked_on ?? null;
  }
}
