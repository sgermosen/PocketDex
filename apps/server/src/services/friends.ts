/**
 * Friends in other families. A friendship needs four times yes: both players want it, and a grown-up on each side
 * agrees (db/migrations/010_friends.sql). There is no search and no list of strangers. Nobody is told about a no, and
 * nobody hears that somebody waits.
 *
 * Whoever changes something between two players holds both of them first and asks afterwards what they are to each
 * other. So nothing slips through while a friendship ends:
 *
 *   const rows = await players.lock(t, [a, b]);
 *   if (!(await friends.related(t, a, b))) throw refuse('notFound');
 */
import type { AvatarLook, FriendInfo } from '@game/core';
import { BALANCE } from '@game/core';
import { createTranslator } from '@game/i18n';
import type { Queryable, Tx } from '../db/index.ts';
import { parentOnly, refuse, refuseGame } from '../http/errors.ts';
import type { Attempts } from '../http/limits.ts';
import { utcDay } from '../lib/clock.ts';
import { cleanCode } from '../lib/codes.ts';
import { newId } from '../lib/ids.ts';
import { APPROVAL_TEXTS } from './approval-texts.ts';
import type { Approvals, Desk } from './approvals.ts';
import type { Base } from './base.ts';
import { dangerIn, iso } from './export.ts';
import type { Families } from './families.ts';
import type { Friendship, FriendshipRow, Side, Voice } from './friends-table.ts';
import {
  complete,
  FRIENDSHIP_COLUMNS,
  inOrder,
  lockFriendship,
  OTHER,
  readFriendship,
  rememberEnded,
  saveFriendship,
  seenSince,
  silent,
  statusFor,
} from './friends-table.ts';
import type { Notices } from './notices.ts';
import type { PlayerRow, Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';

const { friendsMax, friendRequestsOpen, friendAsksPerWeek } = BALANCE.limits;

/** Wrong codes, and how often one player may ask another one. Counted in the database for all processes. */
const LIMITS = {
  codePlayer: { max: 10, windowS: 60 * 60 },
  codeNetwork: { max: 60, windowS: 60 * 60 },
  samePerson: { max: friendAsksPerWeek, windowS: 7 * 24 * 60 * 60 },
} as const;

/** Two players whom we hold until the transaction ends, and what is between them. */
interface Pair {
  a: PlayerRow;
  b: PlayerRow;
  friendship: Friendship | null;
}

interface Person {
  playerId: string;
  nickname: string;
  avatar: AvatarLook;
  level: number;
}
const entry = (who: Person, status: FriendInfo['status'], family = false): FriendInfo => ({
  playerId: who.playerId,
  nickname: who.nickname,
  avatar: who.avatar,
  // the privacy notice promises it to friends, not to somebody who only knows the code
  level: status === 'friend' ? who.level : 0,
  family,
  status,
});

export class Friends {
  /**
   * Other areas clean up here when two players part. Called with both players locked; not when a player is deleted,
   * because there the foreign keys take everything along.
   */
  readonly ending: Array<(t: Tx, a: string, b: string) => Promise<void>> = [];
  private readonly base: Base;
  private readonly players: Players;
  private readonly families: Families;
  private readonly approvals: Approvals;
  private readonly attempts: Attempts;
  private readonly notices: Notices;

  constructor(
    base: Base,
    players: Players,
    families: Families,
    approvals: Approvals,
    attempts: Attempts,
    notices: Notices,
  ) {
    this.base = base;
    this.players = players;
    this.families = families;
    this.approvals = approvals;
    this.attempts = attempts;
    this.notices = notices;
    approvals.desks.set('friend', this.desk());
  }

  // ---------------------------------------------------------------- for other areas

  /** What two players are to each other. null also when one of them does not exist. */
  async related(db: Queryable, one: string, two: string): Promise<'family' | 'friend' | null> {
    const [row] = await db.query<{ family: boolean; friend: boolean }>(
      `SELECT a.family_id = b.family_id AS family,
              EXISTS (SELECT 1 FROM friendships WHERE a_id = a.id AND b_id = b.id AND since IS NOT NULL) AS friend
       FROM players a, players b WHERE a.id = $1 AND b.id = $2`,
      inOrder(one, two),
    );
    return row?.family ? 'family' : row?.friend ? 'friend' : null;
  }

  /** The same family, or two families with a friendship between them. One with somebody who is paused opens nothing. */
  async familiesMayMeet(one: string, two: string): Promise<boolean> {
    if (one === two) return true;
    const [row] = await this.base.db.query<{ yes: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM players p JOIN players q ON q.family_id = $2
         JOIN friendships f ON f.a_id = LEAST(p.id, q.id) AND f.b_id = GREATEST(p.id, q.id)
         WHERE p.family_id = $1 AND f.since IS NOT NULL AND NOT p.suspended AND NOT q.suspended) AS yes`,
      [one, two],
    );
    return row!.yes;
  }

  // ---------------------------------------------------------------- read

  /** The family first, then the others as this player got to see them. `whose`: a grown-up looks at an own child. */
  async list(session: PlayerSession, whose?: string): Promise<FriendInfo[]> {
    const { db } = this.base;
    const me = await this.whose(session, whose);
    const family = await this.families.members(db, session.familyId);
    return [
      ...family.filter((m) => m.playerId !== me).map((m) => entry(m, 'friend', true)),
      ...(await this.around(db, me)).map(({ other, status }) => entry(other, status)),
    ];
  }

  /** The own id or, for a grown-up, the one of a child in the own family. */
  private async whose(session: PlayerSession, playerId = session.playerId): Promise<string> {
    if (playerId === session.playerId) return playerId;
    if (session.role !== 'adult') throw parentOnly();
    const [kid] = await this.base.db.query("SELECT 1 FROM players WHERE id = $1 AND family_id = $2 AND role = 'kid'", [
      playerId,
      session.familyId,
    ]);
    if (!kid) throw refuse('notFound');
    return playerId;
  }

  /**
   * Everybody whom this player can see. The limit cuts only requests of others, never somebody who is wanted here, and
   * first of all those that nobody here can see yet: a crowd of them must not hide a friend.
   */
  private async around(
    db: Queryable,
    playerId: string,
  ): Promise<Array<{ other: Person; status: FriendInfo['status']; own: Voice; since: number | null }>> {
    const rows = await db.query<FriendshipRow & Omit<Person, 'playerId'> & { suspended: boolean }>(
      `SELECT ${FRIENDSHIP_COLUMNS}, o.nickname, o.avatar, o.level, o.suspended
       FROM friendships f JOIN players o ON o.id = CASE WHEN f.a_id = $1 THEN f.b_id ELSE f.a_id END
       WHERE f.a_id = $1 OR f.b_id = $1
       ORDER BY (CASE WHEN f.a_id = $1 THEN f.a_said_at ELSE f.b_said_at END) IS NULL,
                (CASE WHEN f.a_id = $1 THEN f.b_ok_at ELSE f.a_ok_at END) IS NULL, f.created_at, f.id LIMIT $2`,
      [playerId, 2 * friendsMax],
    );
    return rows
      .flatMap((row) => {
        const f = readFriendship(row);
        const side = f.a.playerId === playerId ? 'a' : 'b';
        const status = statusFor(f, side, row.suspended);
        const other = { ...row, playerId: f[OTHER[side]].playerId };
        return status ? [{ other, status, own: f[side], since: f.since, seenAt: seenSince(f, side) }] : [];
      })
      .sort((x, y) => x.seenAt - y.seenAt);
  }

  // ---------------------------------------------------------------- yes

  /** Somebody typed or scanned a code. Asking somebody who asks me already, seen or not, is a yes to the same thing. */
  async ask(session: PlayerSession, typed: string, network: string): Promise<FriendInfo> {
    const { db, lookup } = this.base;
    const me = session.playerId;
    if (session.role === 'adult') await this.families.needVerified(db, me);
    const other = await this.byCode(me, cleanCode(typed), network);
    if (other.familyId === session.familyId) {
      const relative = (await this.list(session)).find((f) => f.playerId === other.id);
      if (!relative) throw refuse('code');
      return relative;
    }
    /** null: this player sees nothing between the two yet, and this call must not begin it. */
    const attempt = (mayBegin: boolean) =>
      db.tx(async (t) => {
        const pair = await this.hold(t, session, other.id);
        if (!pair || pair[OTHER[pair.side]].suspended) throw refuse('code');
        // a request that nobody here can see counts like none: one ask more than usual would betray it
        const isNew = !this.seen(pair, pair.side);
        if (isNew && !mayBegin) return null;
        return { isNew, view: await this.say(t, pair, { asking: isNew }) };
      });
    let answer = await attempt(false);
    if (answer) return answer.view;
    // null stays counted, everything else is taken off again: a second tap at the same moment or a full list must not
    // lock out a friend for a week. A hash, because the counter outlives both players when they are deleted
    const key = `friend:ask:${lookup.hash('friend', `${me} ${other.id}`)}`;
    await this.attempts.guess([[key, LIMITS.samePerson]], async () => {
      answer = await attempt(true);
      return answer!.isNew ? null : answer;
    });
    return answer!.view;
  }

  private async byCode(me: string, code: string, network: string): Promise<{ id: string; familyId: string }> {
    const { db } = this.base;
    const [own] = await db.query('SELECT 1 FROM players WHERE id = $1 AND friend_code = $2', [me, code]);
    if (own) throw refuse('invalid', 'This is the own code');
    const found = await this.attempts.guess(
      [
        [`friend:${me}`, LIMITS.codePlayer],
        [`friend:net:${network}`, LIMITS.codeNetwork],
      ],
      async () => {
        const [row] = await db.query<{ id: string; familyId: string }>(
          'SELECT id, family_id AS "familyId" FROM players WHERE friend_code = $1 AND NOT suspended',
          [code],
        );
        return row ?? null;
      },
    );
    if (!found) throw refuse('code');
    return found;
  }

  /** Yes to somebody who asks me. */
  async accept(session: PlayerSession, otherId: string): Promise<FriendInfo> {
    const { db } = this.base;
    if (session.role === 'adult') await this.families.needVerified(db, session.playerId);
    return db.tx(async (t) => {
      const pair = await this.hold(t, session, otherId);
      if (!pair || !this.seen(pair, pair.side)) throw refuse('notFound');
      return this.say(t, pair, { asking: false });
    });
  }

  /** Counts only what this player has said, so no answer betrays that somebody else waits. */
  private async needRoom(db: Queryable, playerId: string, { asking }: { asking: boolean }): Promise<void> {
    const [row] = await db.query<{ all: number; open: number }>(
      `SELECT count(*) AS "all", count(*) FILTER (WHERE since IS NULL) AS open FROM friendships
       WHERE (a_id = $1 AND a_said_at IS NOT NULL) OR (b_id = $1 AND b_said_at IS NOT NULL)`,
      [playerId],
    );
    if (row!.all >= friendsMax) throw refuseGame('lifetimeCap', 'This list of friends is full');
    if (asking && row!.open >= friendRequestsOpen) throw refuseGame('busy', 'Too many requests are open');
  }

  // ---------------------------------------------------------------- change, always with both players locked

  /** Holds the player of this session and another one. A child's yes becomes a question to its family. */
  private async hold(t: Tx, me: PlayerSession, otherId: string): Promise<(Pair & { side: Side }) | null> {
    if (me.role === 'kid') await this.approvals.hold(t, me.familyId);
    const pair = await this.lock(t, me.playerId, otherId);
    const side = pair?.a.id === me.playerId ? 'a' : 'b';
    // paused since this request began
    if (pair?.[side].suspended) throw refuse('suspended');
    return pair && { ...pair, side };
  }

  /** `by`: the grown-up who is about to sign. null: one of the two does not exist. */
  private async lock(t: Tx, one: string, two: string, by: string[] = []): Promise<Pair | null> {
    const ids = inOrder(one, two);
    const rows = await this.players.lock(t, [...ids, ...by]);
    const [a, b] = ids.map((id) => rows.get(id));
    return a && b ? { a, b, friendship: await lockFriendship(t, ids) } : null;
  }

  private seen(pair: Pair, side: Side): FriendInfo['status'] | null {
    return statusFor(pair.friendship, side, pair[OTHER[side]].suspended);
  }

  /** This player wants it. Saying it twice changes nothing. */
  private async say(
    t: Tx,
    { side, ...pair }: Pair & { side: Side },
    { asking }: { asking: boolean },
  ): Promise<FriendInfo> {
    const me = pair[side];
    let { friendship } = pair;
    if (!friendship || friendship[side].saidAt === null) {
      await this.needRoom(t, me.id, { asking });
      const now = this.base.clock.now();
      const grownUp = me.role === 'adult';
      friendship = await this.write(t, pair, side, { saidAt: now, ...(grownUp ? { okAt: now, okBy: me.id } : {}) });
      if (!grownUp) await this.approvals.ask(t, { kid: me, kind: 'friend', subject: friendship.id });
    }
    const other = pair[OTHER[side]];
    const { nickname, avatar } = other.state.profile;
    const status = statusFor(friendship, side, other.suspended)!;
    return entry({ playerId: other.id, nickname, avatar, level: other.state.level }, status);
  }

  private async write(t: Tx, pair: Pair, side: Side, voice: Partial<Voice>): Promise<Friendship> {
    const now = this.base.clock.now();
    const before = pair.friendship ?? {
      id: newId(),
      createdAt: now,
      since: null,
      a: silent(pair.a.id),
      b: silent(pair.b.id),
    };
    const after: Friendship = { ...before, [side]: { ...before[side], ...voice } };
    after.since = complete(after.a) && complete(after.b) ? now : null;
    await saveFriendship(t, after);
    await this.tell(t, pair, after);
    return after;
  }

  /** No thank you, taking back and ending are the same: gone for both, without a word and without a reason. */
  async end(session: PlayerSession, otherId: string, whose?: string): Promise<void> {
    const me = await this.whose(session, whose);
    if (me !== session.playerId) await this.families.needVerified(this.base.db, session.playerId);
    await this.base.db.tx(async (t) => {
      const pair = await this.lock(t, me, otherId);
      // what this player cannot see is not there: a second touch must not throw away a new request
      if (pair && this.seen(pair, pair.a.id === me ? 'a' : 'b')) await this.remove(t, pair, session.playerId);
    });
  }

  private async remove(t: Tx, pair: Pair, by: string): Promise<void> {
    const { id, since } = pair.friendship!;
    await t.query('DELETE FROM friendships WHERE id = $1', [id]);
    if (since !== null)
      await rememberEnded(t, { id, a: pair.a.id, b: pair.b.id, since, at: this.base.clock.now(), by });
    await this.approvals.drop(t, 'friend', id);
    for (const work of this.ending) await work(t, pair.a.id, pair.b.id);
    await this.tell(t, pair, null);
  }

  /** Only those who see something else than before. A request that still waits for grown-ups stays between them. */
  private async tell(t: Tx, pair: Pair, after: Friendship | null): Promise<void> {
    const players = (['a', 'b'] as const)
      .filter((side) => this.seen(pair, side) !== this.seen({ ...pair, friendship: after }, side))
      .map((side) => pair[side].id);
    if (players.length) await this.notices.send(t, { topic: 'friend', players });
  }

  // ---------------------------------------------------------------- the yes of a grown-up

  private desk(): Desk {
    /** The friendship behind a question, with everybody who has to do with it locked. null: it is gone. */
    const lock = async (t: Tx, subject: string, by: string): Promise<Pair | null> => {
      const [who] = await t.query<{ a_id: string; b_id: string }>('SELECT a_id, b_id FROM friendships WHERE id = $1', [
        subject,
      ]);
      const pair = who && (await this.lock(t, who.a_id, who.b_id, [by]));
      return pair?.friendship?.id === subject ? pair : null;
    };
    return {
      describe: async (db, { kidId, subject }, language) => {
        const [row] = await db.query<Omit<Person, 'level'> & { kid: string }>(
          `SELECT o.id AS "playerId", o.nickname, o.avatar, k.nickname AS kid
           FROM friendships f JOIN players k ON k.id = $2
           JOIN players o ON o.id = CASE WHEN f.a_id = k.id THEN f.b_id ELSE f.a_id END
           WHERE f.id = $1 AND NOT o.suspended`,
          [subject, kidId],
        );
        if (!row) return null;
        const { kid, ...other } = row;
        const { nickname } = createTranslator(language);
        const title = nickname(other.nickname);
        return { title, detail: APPROVAL_TEXTS[language].friend({ kid: nickname(kid), other: title }), other };
      },
      lock: async (t, { kidId, subject }, by) => {
        const pair = await lock(t, subject, by);
        return !!pair && !pair[pair.a.id === kidId ? 'b' : 'a'].suspended;
      },
      decide: async (t, { kidId, subject }, yes, by) => {
        const pair = (await lock(t, subject, by))!;
        if (!yes) return this.remove(t, pair, by);
        const voice = { okAt: this.base.clock.now(), okBy: by };
        await this.write(t, pair, pair.a.id === kidId ? 'a' : 'b', voice);
      },
    };
  }

  // ---------------------------------------------------------------- export

  /** Only what this player sees anyway. When another child said yes is nobody's business: "since" is a day. */
  async stored(db: Queryable, playerId: string): Promise<unknown[]> {
    return (await this.around(db, playerId)).map(({ other, status, own, since }) => ({
      nickname: other.nickname,
      status,
      since: since === null ? null : utcDay(since),
      saidYesAt: iso(own.saidAt),
      grownUpSaidYesAt: iso(own.okAt),
      grownUp: own.okBy,
    }));
  }

  /**
   * Friendships that have ended: only from which day until which. Who has ended it is about the other family, and so we
   * leave it out, like the name (Art. 15(4) GDPR). Whoever asks us sees that there is a line, and what it is for.
   * Nothing at all in a family that we have paused because somebody could be in danger: the days alone would show there
   * who has cut a contact.
   */
  async storedEnded(db: Queryable, playerId: string): Promise<unknown[]> {
    if (await dangerIn(db, playerId)) return [];
    const rows = await db.query<{ since: number; ended_at: number }>(
      'SELECT since, ended_at FROM ended_friendships WHERE a_id = $1 OR b_id = $1 ORDER BY since, id',
      [playerId],
    );
    return rows.map(({ since, ended_at }) => ({ since: utcDay(since), until: utcDay(ended_at) }));
  }
}
