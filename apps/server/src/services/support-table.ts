/** What the pages of the support team show, and how somebody is found. Whatever changes something is in support.ts. */
import type { AdminOrder, AdminPlayerDetail, AdminPlayerRow, MemberRole, Page, PlayerState, RiskRow } from '@game/core';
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
const SHOWN = { ledger: 120, orders: 100, signals: 200, queueSignals: 50 } as const;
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
  points: number;
}
/** Signals `s` of a player `p` that nobody has called harmless yet. */
const OPEN_SIGNAL = 's.player_id = p.id AND s.at > COALESCE(p.risk_cleared_at, 0)';
const PLAYERS = `SELECT p.id, p.family_id, p.role, p.nickname, p.level, p.created_at, p.last_day, p.suspended,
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

export const findPlayers = ({ db, lookup }: Base, typed?: string, cursor?: string): Promise<Page<AdminPlayerRow>> =>
  page(db, { from: PLAYERS, only: typed ? meaning(typed, lookup) : undefined, cursor }, playerRow);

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
  return {
    ...playerRow(line),
    state: withoutPetNames(state),
    orders: orders.map(adminOrder),
    ledger,
    signals,
    devices: phones.map(({ last_day, ...phone }) => ({ ...phone, lastDay: last_day })),
  };
}

/** Everybody whose signals a person should look at, most points first. Whoever is paused is settled for now. */
export async function riskQueue({ db }: Base): Promise<RiskRow[]> {
  const rows = await db.query<PlayerLine & Pick<RiskRow, 'signals'>>(
    `SELECT q.*, (
       SELECT json_agg(json_build_object('at', n.at, 'rule', n.rule, 'points', n.points, 'detail', n.detail) ORDER BY n.id DESC)
       FROM (SELECT s.* FROM signals s JOIN players p ON ${OPEN_SIGNAL}
             WHERE s.player_id = q.id ORDER BY s.id DESC LIMIT ${SHOWN.queueSignals}) n) AS signals
     FROM (${PLAYERS} WHERE p.id IN (
             SELECT s.player_id FROM signals s JOIN players p ON ${OPEN_SIGNAL}
             WHERE NOT p.suspended GROUP BY s.player_id HAVING sum(s.points) >= $1)
           ORDER BY points DESC, p.id LIMIT ${QUEUE}) q
     ORDER BY q.points DESC, q.id`,
    [RISK_QUEUE_FROM],
  );
  return rows.map((row) => ({ ...playerRow(row), signals: row.signals }));
}
