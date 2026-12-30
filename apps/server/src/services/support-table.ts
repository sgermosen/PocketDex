/** What the pages of the support team show, and how somebody is found. Whatever changes something is in support.ts. */
import type {
  AdminFriend,
  AdminOrder,
  AdminPlayerDetail,
  AdminPlayerRow,
  GrownUpYes,
  MemberRole,
  Page,
  PauseReason,
  PlayerState,
  RiskRow,
} from '@game/core';
import type { Queryable } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import type { Lookup } from '../lib/crypto.ts';
import { normalEmail } from './accounts.ts';
import type { Base } from './base.ts';
import type { OrderRow } from './orders.ts';
import { ORDER_COLUMNS, orderInfo } from './orders.ts';
import type { Players } from './players.ts';
import { RISK_QUEUE_FROM } from './signals.ts';

const PAGE = 25;
/** Nobody can look at more than this at once. The others come up as soon as somebody has decided about these. */
export const QUEUE = 100;
/** The newest ones of one player. */
const SHOWN = { friends: 100, ledger: 120, orders: 100, signals: 200, queueSignals: 50 } as const;
/** Characters of an id that have to be known: with fewer, a search would find people whom nobody has asked for. */
const ID_START = 4;
const WHOLE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// ---------------------------------------------------------------- lists

/** Where the last row of a page stands: the time when it began, and its id. */
export const CURSOR = /^\d{1,15}\.[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

interface List {
  /** SELECT and FROM. */
  from: string;
  /** A condition with $1, and its value. */
  only?: [condition: string, value: string] | undefined;
  cursor?: string | undefined;
}

/** Newest first. Whoever comes while a person is reading moves nothing, so no row is missing and none comes twice. */
async function page<R extends { id: string; created_at: number }, T>(
  db: Queryable,
  { from, only, cursor }: List,
  show: (row: R) => T,
): Promise<Page<T>> {
  const conditions = only ? [only[0]] : [];
  const values = only ? [only[1]] : [];
  if (cursor !== undefined) {
    const [at, id] = cursor.split('.') as [string, string];
    conditions.push(`(created_at, id) < ($${values.push(at)}::BIGINT, $${values.push(id)}::UUID)`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const found = await db.query<R>(`${from} ${where} ORDER BY created_at DESC, id DESC LIMIT ${PAGE + 1}`, values);
  const rows = found.slice(0, PAGE);
  const last = rows.at(-1);
  return {
    rows: rows.map(show),
    ...(last && found.length > PAGE ? { next: `${last.created_at}.${last.id}` } : {}),
  };
}

// ---------------------------------------------------------------- orders

type OrderLine = OrderRow & { note: string | null };
const ORDERS = `SELECT ${ORDER_COLUMNS}, note FROM orders`;

/** With the note: a family that has paid and got nothing asks for the reason. */
const adminOrder = (row: OrderLine): AdminOrder => ({
  ...orderInfo(row),
  ...(row.note === null ? {} : { note: row.note }),
});

export const findOrders = ({ db }: Base, status?: string, cursor?: string): Promise<Page<AdminOrder>> =>
  page(db, { from: ORDERS, only: status ? ['status = $1', status] : undefined, cursor }, adminOrder);

export async function readOrder({ db }: Base, id: string): Promise<AdminOrder> {
  const [row] = await db.query<OrderLine>(`${ORDERS} WHERE id = $1`, [id]);
  if (!row) throw refuse('notFound');
  return adminOrder(row);
}

// ---------------------------------------------------------------- players

interface PlayerLine {
  id: string;
  family_id: string;
  role: MemberRole;
  nickname: string;
  level: number;
  created_at: number;
  last_day: string | null;
  suspended: boolean;
  paused_at: number | null;
  paused_why: PauseReason | null;
  paused_with_family: boolean;
  points: number;
}
/** Signals `s` of a player `p` that nobody has called harmless yet. */
const OPEN_SIGNAL = 's.player_id = p.id AND s.at > COALESCE(p.risk_cleared_at, 0)';
const PLAYERS = `SELECT p.id, p.family_id, p.role, p.nickname, p.level, p.created_at, p.last_day, p.suspended,
  p.paused_at, p.paused_why, p.paused_with_family,
  COALESCE((SELECT sum(s.points) FROM signals s WHERE ${OPEN_SIGNAL}), 0) AS points FROM players p`;

const playerRow = (r: PlayerLine): AdminPlayerRow => ({
  playerId: r.id,
  familyId: r.family_id,
  role: r.role,
  nickname: r.nickname,
  level: r.level,
  createdAt: r.created_at,
  ...(r.last_day === null ? {} : { lastDay: r.last_day }),
  suspended: r.suspended,
  ...(r.suspended && r.paused_at !== null
    ? {
        pause: {
          at: r.paused_at,
          ...(r.paused_why === null ? {} : { why: r.paused_why }),
          ...(r.paused_with_family ? { family: true as const } : {}),
        },
      }
    : {}),
  risk: Math.min(100, r.points),
});

/** Whom somebody means. Nothing that a child has typed is looked through, and an address only as a whole. */
function meaning(typed: string, lookup: Lookup): [condition: string, value: string] {
  // a parent writes to us, but mostly about a child
  if (typed.includes('@'))
    return [
      'p.family_id = (SELECT q.family_id FROM accounts a JOIN players q ON q.id = a.player_id WHERE a.email_hash = $1)',
      lookup.hash('email', normalEmail(typed)),
    ];
  const text = typed.toLowerCase();
  // our own pages ask with whole ids, once for every line that they show
  if (WHOLE_ID.test(text)) return ['(p.id = $1 OR p.family_id = $1)', text];
  const conditions = ['strpos(lower(p.nickname), $1) > 0'];
  if (text.length >= ID_START && /^[0-9a-f-]+$/.test(text))
    conditions.push('starts_with(p.id::TEXT, $1)', 'starts_with(p.family_id::TEXT, $1)');
  return [`(${conditions.join(' OR ')})`, text];
}

/** One player or one family, and nobody else. */
export const isWholeId = (typed: string): boolean => WHOLE_ID.test(typed.toLowerCase());

export const findPlayers = ({ db, lookup }: Base, typed?: string, cursor?: string): Promise<Page<AdminPlayerRow>> =>
  page(db, { from: PLAYERS, only: typed ? meaning(typed, lookup) : undefined, cursor }, playerRow);

interface FriendLine {
  id: string;
  nickname: string;
  since: number | null;
  created_at: number;
  here_at: number | null;
  here_id: string | null;
  here_name: string | null;
  there_at: number | null;
  there_id: string | null;
  there_name: string | null;
}
const grownUpYes = (at: number | null, id: string | null, name: string | null): GrownUpYes | undefined =>
  at === null ? undefined : { at, ...(id === null || name === null ? {} : { by: { playerId: id, nickname: name } }) };

/** A parent writes "somebody bothers my child". Friends first, so that requests of others can never hide one. */
async function readFriends(db: Queryable, id: string): Promise<AdminFriend[]> {
  const rows = await db.query<FriendLine>(
    `SELECT o.id, o.nickname, f.since, f.created_at, f.here_at, h.id AS here_id, h.nickname AS here_name,
       f.there_at, t.id AS there_id, t.nickname AS there_name
     FROM (
       SELECT b_id AS other, since, created_at, a_ok_at AS here_at, a_ok_by AS here_by, b_ok_at AS there_at, b_ok_by AS there_by
       FROM friendships WHERE a_id = $1
       UNION ALL
       SELECT a_id, since, created_at, b_ok_at, b_ok_by, a_ok_at, a_ok_by FROM friendships WHERE b_id = $1) f
     JOIN players o ON o.id = f.other
     LEFT JOIN players h ON h.id = f.here_by
     LEFT JOIN players t ON t.id = f.there_by
     ORDER BY f.since DESC NULLS LAST, f.created_at DESC, o.id LIMIT ${SHOWN.friends}`,
    [id],
  );
  const living = rows.map((r): AdminFriend => {
    const yesHere = grownUpYes(r.here_at, r.here_id, r.here_name);
    const yesThere = grownUpYes(r.there_at, r.there_id, r.there_name);
    return {
      playerId: r.id,
      nickname: r.nickname,
      status: r.since === null ? 'waiting' : 'friend',
      since: r.since ?? r.created_at,
      ...(yesHere ? { yesHere } : {}),
      ...(yesThere ? { yesThere } : {}),
    };
  });
  return [...living, ...(await readEnded(db, id))];
}

/** Whoever has bothered somebody ends the friendship first. The newest ones, below all that is still there. */
async function readEnded(db: Queryable, id: string): Promise<AdminFriend[]> {
  const rows = await db.query<{
    id: string;
    nickname: string;
    since: number;
    ended_at: number;
    by_id: string | null;
    by_name: string | null;
  }>(
    `SELECT o.id, o.nickname, f.since, f.ended_at, w.id AS by_id, w.nickname AS by_name
     FROM ended_friendships f
     JOIN players o ON o.id = CASE WHEN f.a_id = $1 THEN f.b_id ELSE f.a_id END
     LEFT JOIN players w ON w.id = f.ended_by
     WHERE f.a_id = $1 OR f.b_id = $1
     ORDER BY f.ended_at DESC, f.id LIMIT ${SHOWN.friends}`,
    [id],
  );
  return rows.map((r) => ({
    playerId: r.id,
    nickname: r.nickname,
    status: 'ended',
    since: r.since,
    ended: {
      at: r.ended_at,
      ...(r.by_id === null || r.by_name === null ? {} : { by: { playerId: r.by_id, nickname: r.by_name } }),
    },
  }));
}

/** The only text in it that a child types. It belongs to the family: here it can be seen that there is one. */
const withoutPetNames = (state: PlayerState): PlayerState => ({
  ...state,
  creatures: Object.fromEntries(
    Object.entries(state.creatures).map(([uid, c]) => [uid, c.nickname ? { ...c, nickname: '*' } : c]),
  ),
});

/** All that the page of one player shows. Neither the address of a grown-up nor the name of the family is in it. */
export async function readPlayer({ db, clock }: Base, players: Players, id: string): Promise<AdminPlayerDetail> {
  const [line] = await db.query<PlayerLine>(`${PLAYERS} WHERE p.id = $1`, [id]);
  if (!line) throw refuse('notFound');
  const { state } = await players.read(db, id);
  const orders = await db.query<OrderLine>(
    `${ORDERS} WHERE player_id = $1 ORDER BY created_at DESC, id DESC LIMIT ${SHOWN.orders}`,
    [id],
  );
  const ledger = await db.query<AdminPlayerDetail['ledger'][number]>(
    `SELECT at, currency, delta, reason FROM ledger WHERE player_id = $1 ORDER BY id DESC LIMIT ${SHOWN.ledger}`,
    [id],
  );
  const signals = await db.query<AdminPlayerDetail['signals'][number]>(
    `SELECT at, rule, points, detail FROM signals WHERE player_id = $1 ORDER BY id DESC LIMIT ${SHOWN.signals}`,
    [id],
  );
  const phones = await db.query<Omit<AdminPlayerDetail['devices'][number], 'lastDay'> & { last_day: string }>(
    `SELECT d.id, d.platform, d.trust, d.last_day FROM devices d WHERE EXISTS (
       SELECT 1 FROM sessions s WHERE s.device_id = d.id AND s.player_id = $1 AND s.expires_at > $2)
     ORDER BY d.last_day DESC, d.id`,
    [id, clock.now()],
  );
  const [household] = await db.query<AdminPlayerDetail['household']>(
    `SELECT count(*) AS players, count(*) FILTER (WHERE NOT suspended) AS playing,
       bool_or(suspended AND paused_with_family) AS paused FROM players WHERE family_id = $1`,
    [line.family_id],
  );
  return {
    ...playerRow(line),
    household: household!,
    state: withoutPetNames(state),
    friends: await readFriends(db, id),
    orders: orders.map(adminOrder),
    ledger,
    signals,
    devices: phones.map(({ last_day, ...phone }) => ({ ...phone, lastDay: last_day })),
  };
}

/**
 * Everybody whose signals a person should look at, most points first, and behind them everybody who is paused, the longest
 * pause first: our terms promise an answer within 14 days, and nobody may be forgotten.
 */
export async function riskQueue({ db }: Base): Promise<RiskRow[]> {
  const rows = await db.query<PlayerLine & Pick<RiskRow, 'signals'>>(
    `SELECT q.*, (
       SELECT COALESCE(json_agg(json_build_object('at', n.at, 'rule', n.rule, 'points', n.points, 'detail', n.detail) ORDER BY n.id DESC), '[]')
       FROM (SELECT s.* FROM signals s JOIN players p ON ${OPEN_SIGNAL}
             WHERE s.player_id = q.id ORDER BY s.id DESC LIMIT ${SHOWN.queueSignals}) n) AS signals
     FROM ((${PLAYERS} WHERE p.id IN (
             SELECT s.player_id FROM signals s JOIN players p ON ${OPEN_SIGNAL}
             WHERE NOT p.suspended GROUP BY s.player_id HAVING sum(s.points) >= $1)
           ORDER BY points DESC, p.id LIMIT ${QUEUE})
           UNION ALL (${PLAYERS} WHERE p.suspended ORDER BY p.paused_at, p.id LIMIT ${QUEUE})) q
     ORDER BY q.suspended, CASE WHEN q.suspended THEN q.paused_at ELSE -q.points END, q.id`,
    [RISK_QUEUE_FROM],
  );
  return rows.map((row) => ({ ...playerRow(row), signals: row.signals }));
}
