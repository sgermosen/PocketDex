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
import { iso } from './export.ts';
import type { Families } from './families.ts';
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

type Side = 'a' | 'b';
const OTHER = { a: 'b', b: 'a' } as const satisfies Record<Side, Side>;

/** What one side has said. A grown-up is the own grown-up, so there both come together. */
interface Voice {
  playerId: string;
  saidAt: number | null;
  okAt: number | null;
  okBy: string | null;
}
interface Friendship {
  id: string;
  createdAt: number;
  since: number | null;
  a: Voice;
  b: Voice;
}
/** Two players whom we hold until the transaction ends, and what is between them. */
interface Pair {
  a: PlayerRow;
  b: PlayerRow;
  friendship: Friendship | null;
}

interface Stored {
  id: string;
  a_id: string;
  a_said_at: number | null;
  a_ok_at: number | null;
  a_ok_by: string | null;
  b_id: string;
  b_said_at: number | null;
  b_ok_at: number | null;
  b_ok_by: string | null;
  created_at: number;
  since: number | null;
}
const COLUMNS =
  'f.id, f.a_id, f.a_said_at, f.a_ok_at, f.a_ok_by, f.b_id, f.b_said_at, f.b_ok_at, f.b_ok_by, f.created_at, f.since';

const read = (r: Stored): Friendship => ({
  id: r.id,
  createdAt: r.created_at,
  since: r.since,
  a: { playerId: r.a_id, saidAt: r.a_said_at, okAt: r.a_ok_at, okBy: r.a_ok_by },
  b: { playerId: r.b_id, saidAt: r.b_said_at, okAt: r.b_ok_at, okBy: r.b_ok_by },
});
const silent = (playerId: string): Voice => ({ playerId, saidAt: null, okAt: null, okBy: null });
const complete = (v: Voice): boolean => v.saidAt !== null && v.okAt !== null;

/** a_id, b_id. The order of the texts is the order of PostgreSQL, because all ids here are in lower case. */
const inOrder = (one: string, two: string): [string, string] => (one < two ? [one, two] : [two, one]);

/**
 * What one side sees. null is nothing at all: the other side does not agree among itself yet, or the support team has
 * paused who asks. No answer of the server may tell the difference to "there is nobody".
 */
function statusFor(f: Friendship | null, side: Side, othersPaused: boolean): FriendInfo['status'] | null {
  if (!f) return null;
  if (f.since !== null) return 'friend';
  if (f[side].saidAt !== null) return f[side].okAt === null ? 'waitingParent' : 'outgoing';
  return complete(f[OTHER[side]]) && !othersPaused ? 'incoming' : null;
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

  /** The same family, or two families with a friendship between them. */
  async familiesMayMeet(one: string, two: string): Promise<boolean> {
    if (one === two) return true;
    const [row] = await this.base.db.query<{ yes: boolean }>(
      `SELECT EXISTS (
         SELECT 1 FROM players p JOIN players q ON q.family_id = $2
         JOIN friendships f ON f.a_id = LEAST(p.id, q.id) AND f.b_id = GREATEST(p.id, q.id)
         WHERE p.family_id = $1 AND f.since IS NOT NULL) AS yes`,
      [one, two],
    );
    return row!.yes;
  }

  // ---------------------------------------------------------------- read

  /** The family first, then everybody else, oldest first. `whose`: a grown-up looks at the list of an own child. */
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

  /** Everybody whom this player can see. The limit cuts only requests of others, never somebody who is wanted here. */
  private async around(
    db: Queryable,
    playerId: string,
  ): Promise<Array<{ other: Person; status: FriendInfo['status']; own: Voice; since: number | null }>> {
    const rows = await db.query<Stored & Omit<Person, 'playerId'> & { suspended: boolean }>(
      `SELECT ${COLUMNS}, o.nickname, o.avatar, o.level, o.suspended
       FROM friendships f JOIN players o ON o.id = CASE WHEN f.a_id = $1 THEN f.b_id ELSE f.a_id END
       WHERE f.a_id = $1 OR f.b_id = $1
       ORDER BY (CASE WHEN f.a_id = $1 THEN f.a_said_at ELSE f.b_said_at END) IS NULL, f.created_at, f.id LIMIT $2`,
      [playerId, 2 * friendsMax],
    );
    return rows
      .sort((x, y) => x.created_at - y.created_at)
      .flatMap((row) => {
        const f = read(row);
        const side = f.a.playerId === playerId ? 'a' : 'b';
        const status = statusFor(f, side, row.suspended);
        const other = { ...row, playerId: f[OTHER[side]].playerId };
        return status ? [{ other, status, own: f[side], since: f.since }] : [];
      });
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
    const write = () =>
      db.tx(async (t) => {
        const pair = await this.hold(t, session, other.id);
        if (!pair || pair[OTHER[pair.side]].suspended) throw refuse('code');
        return { isNew: !pair.friendship, view: await this.say(t, pair, { asking: true }) };
      });
    const [known] = await db.query('SELECT 1 FROM friendships WHERE a_id = $1 AND b_id = $2', inOrder(me, other.id));
    if (known) return (await write()).view;
    // null stays counted, everything else is taken off again: a second tap at the same moment or a full list must not
    // lock out a friend for a week. A hash, because the counter outlives both players when they are deleted
    const key = `friend:ask:${lookup.hash('friend', `${me} ${other.id}`)}`;
    let view: FriendInfo | undefined;
    await this.attempts.guess([[key, LIMITS.samePerson]], async () => {
      const result = await write();
      view = result.view;
      return result.isNew ? null : view;
    });
    return view!;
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

  /**
   * Holds the player of this session and another one. A child's yes becomes a question to its family, and a row of
   * the family is locked before any player.
   */
  private async hold(t: Tx, me: PlayerSession, otherId: string): Promise<(Pair & { side: Side }) | null> {
    if (me.role === 'kid') await this.families.lock(t, me.familyId);
    const pair = await this.lock(t, me.playerId, otherId);
    return pair && { ...pair, side: pair.a.id === me.playerId ? 'a' : 'b' };
  }

  /** `by`: the grown-up who is about to sign. null: one of the two does not exist. */
  private async lock(t: Tx, one: string, two: string, by: string[] = []): Promise<Pair | null> {
    const ids = inOrder(one, two);
    const rows = await this.players.lock(t, [...ids, ...by]);
    const [a, b] = ids.map((id) => rows.get(id));
    if (!a || !b) return null;
    const [row] = await t.query<Stored>(
      `SELECT ${COLUMNS} FROM friendships f WHERE f.a_id = $1 AND f.b_id = $2 FOR UPDATE`,
      ids,
    );
    return { a, b, friendship: row ? read(row) : null };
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
    const { a, b } = after;
    await t.query(
      `INSERT INTO friendships (id, created_at, since, a_id, a_said_at, a_ok_at, a_ok_by, b_id, b_said_at, b_ok_at, b_ok_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       ON CONFLICT (id) DO UPDATE SET since = EXCLUDED.since,
         a_said_at = EXCLUDED.a_said_at, a_ok_at = EXCLUDED.a_ok_at, a_ok_by = EXCLUDED.a_ok_by,
         b_said_at = EXCLUDED.b_said_at, b_ok_at = EXCLUDED.b_ok_at, b_ok_by = EXCLUDED.b_ok_by`,
      [
        after.id,
        after.createdAt,
        after.since,
        ...[a, b].flatMap(({ playerId, saidAt, okAt, okBy }) => [playerId, saidAt, okAt, okBy]),
      ],
    );
    await this.tell(t, pair, after);
    return after;
  }

  /** No thank you, taking back and ending are the same: gone for both, without a word and without a reason. */
  async end(session: PlayerSession, otherId: string, whose?: string): Promise<void> {
    const me = await this.whose(session, whose);
    await this.base.db.tx(async (t) => {
      const pair = await this.lock(t, me, otherId);
      // what this player cannot see is not there: a second touch must not throw away a new request
      if (pair && this.seen(pair, pair.a.id === me ? 'a' : 'b')) await this.remove(t, pair);
    });
  }

  private async remove(t: Tx, pair: Pair): Promise<void> {
    const { id } = pair.friendship!;
    await t.query('DELETE FROM friendships WHERE id = $1', [id]);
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
        const [row] = await db.query<Person & { kid: string }>(
          `SELECT o.id AS "playerId", o.nickname, o.avatar, o.level, k.nickname AS kid
           FROM friendships f JOIN players k ON k.id = $2
           JOIN players o ON o.id = CASE WHEN f.a_id = k.id THEN f.b_id ELSE f.a_id END
           WHERE f.id = $1 AND NOT o.suspended`,
          [subject, kidId],
        );
        if (!row) return null;
        const { playerId, nickname, avatar } = row;
        const { nickname: shown } = createTranslator(language);
        const title = shown(nickname);
        const detail = APPROVAL_TEXTS[language].friend({ kid: shown(row.kid), other: title });
        return { title, detail, other: { playerId, nickname, avatar } };
      },
      lock: async (t, { kidId, subject }, by) => {
        const pair = await lock(t, subject, by);
        return !!pair && !pair[pair.a.id === kidId ? 'b' : 'a'].suspended;
      },
      decide: async (t, { kidId, subject }, yes, by) => {
        const pair = (await lock(t, subject, by))!;
        if (!yes) return this.remove(t, pair);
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
}
