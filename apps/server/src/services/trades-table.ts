/** A trade as it stands in the database (migrations/012_trades.sql), and what the two at the table see of it. */
import type { OfferedCreature, SpeciesId, TradeInfo } from '@game/core';
import { clockOfDay } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { json } from '../db/index.ts';
import { utcDay } from '../lib/clock.ts';

export type Side = 'from' | 'to';
export const OTHER = { from: 'to', to: 'from' } as const satisfies Record<Side, Side>;

/** One of the two. The offer is a picture: how this Brumigo looked when it was laid down. */
export interface Seat<Offer = OfferedCreature | null> {
  playerId: string;
  offer: Offer;
  nod: boolean;
  /** Local day on which both changed hands. */
  day: string | null;
}
export interface Trade {
  id: string;
  from: Seat<OfferedCreature>;
  to: Seat;
  /** uid -> species of everybody whom the second one has shown here. */
  shown: Record<string, SpeciesId>;
  wants: SpeciesId | null;
  status: TradeInfo['status'];
  createdAt: number;
  expiresAt: number;
  endedAt: number | null;
}

export interface TradeRow {
  id: string;
  from_id: string;
  from_offer: OfferedCreature;
  from_nod: boolean;
  from_day: string | null;
  to_id: string;
  to_offer: OfferedCreature | null;
  to_nod: boolean;
  to_day: string | null;
  to_shown: Record<string, SpeciesId>;
  wants: SpeciesId | null;
  status: TradeInfo['status'];
  created_at: number;
  expires_at: number;
  ended_at: number | null;
}
/** Of `trades t`. */
export const TRADE_COLUMNS =
  't.id, t.from_id, t.from_offer, t.from_nod, t.from_day, t.to_id, t.to_offer, t.to_nod, t.to_day, t.to_shown, t.wants, t.status, t.created_at, t.expires_at, t.ended_at';

export const readTrade = (r: TradeRow): Trade => ({
  id: r.id,
  from: { playerId: r.from_id, offer: r.from_offer, nod: r.from_nod, day: r.from_day },
  to: { playerId: r.to_id, offer: r.to_offer, nod: r.to_nod, day: r.to_day },
  shown: r.to_shown,
  wants: r.wants,
  status: r.status,
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  endedAt: r.ended_at,
});

export const sideOf = ({ from, to }: Trade, playerId: string): Side | null =>
  from.playerId === playerId ? 'from' : to.playerId === playerId ? 'to' : null;

/** Done, taken back, or out of time: that counts from the moment on in which it is true, not when a job writes it down. */
export const isOver = ({ endedAt, expiresAt }: Trade, now: number): boolean => endedAt !== null || expiresAt <= now;
export const statusOf = (trade: Trade, now: number): TradeInfo['status'] =>
  trade.endedAt === null && isOver(trade, now) ? 'expired' : trade.status;

const noonOf = (at: number): number => clockOfDay(utcDay(at)).now;

/** Made from the row alone. The state of the other player holds pet names and exact times. */
export function tradeInfo(trade: Trade, nicknames: Record<Side, string>, now: number): TradeInfo {
  const seat = <Offer>({ playerId, offer, nod }: Seat<Offer>, nickname: string) => ({
    playerId,
    nickname,
    offer,
    confirmed: nod,
  });
  return {
    id: trade.id,
    from: seat(trade.from, nicknames.from),
    to: seat(trade.to, nicknames.to),
    ...(trade.wants ? { wants: trade.wants } : {}),
    status: statusOf(trade, now),
    createdAt: noonOf(trade.createdAt),
    expiresAt: noonOf(trade.expiresAt),
  };
}

export async function readTradeOf(db: Queryable, id: string): Promise<Trade | null> {
  const [row] = await db.query<TradeRow>(`SELECT ${TRADE_COLUMNS} FROM trades t WHERE t.id = $1`, [id]);
  return row ? readTrade(row) : null;
}

/** After both players, never before them. */
export async function lockTrade(t: Tx, id: string): Promise<Trade | null> {
  const [row] = await t.query<TradeRow>(`SELECT ${TRADE_COLUMNS} FROM trades t WHERE t.id = $1 FOR UPDATE`, [id]);
  return row ? readTrade(row) : null;
}

export async function saveTrade(t: Tx, trade: Trade): Promise<void> {
  const { from, to } = trade;
  await t.query(
    `INSERT INTO trades (id, from_id, to_id, from_offer, wants, created_at,
       to_offer, to_shown, from_nod, to_nod, status, expires_at, ended_at, from_day, to_day)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     ON CONFLICT (id) DO UPDATE SET to_offer = EXCLUDED.to_offer, to_shown = EXCLUDED.to_shown,
       from_nod = EXCLUDED.from_nod, to_nod = EXCLUDED.to_nod, status = EXCLUDED.status, expires_at = EXCLUDED.expires_at,
       ended_at = EXCLUDED.ended_at, from_day = EXCLUDED.from_day, to_day = EXCLUDED.to_day`,
    [
      trade.id,
      from.playerId,
      to.playerId,
      json(from.offer),
      trade.wants,
      trade.createdAt,
      to.offer && json(to.offer),
      json(trade.shown),
      from.nod,
      to.nod,
      trade.status,
      trade.expiresAt,
      trade.endedAt,
      from.day,
      to.day,
    ],
  );
}
