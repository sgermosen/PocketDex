/**
 * Gifts: one of twelve pictures and, if somebody likes, a treat from the own bag. Only for the family and for friends.
 * One a day for each person and a few in all; the row per pair and day (db/migrations/011_gifts.sql) also makes a
 * request harmless that arrives twice.
 */
import type { EmoteId, GiftInfo, Grant } from '@game/core';
import { BALANCE, clockOfDay, dayKey } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { json } from '../db/index.ts';
import { refuse, refuseGame } from '../http/errors.ts';
import { newId } from '../lib/ids.ts';
import type { Base } from './base.ts';
import { iso } from './export.ts';
import type { Friends } from './friends.ts';
import type { LiveStore } from './live.ts';
import type { Notices } from './notices.ts';
import type { PlayerRow, Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';

export interface SendGift {
  to: string;
  emote: EmoteId;
  item?: string | undefined;
}

/** Unopened gifts in one reply. Whoever opens some makes room for the next. */
const LIST_MAX = 100;

/** The day of the sender. Whoever flies west comes back to yesterday, but not to new gifts. */
const dayOf = ({ guard }: PlayerRow, now: number): string => {
  const day = dayKey({ now, tz: guard.tz });
  return day > guard.day ? day : guard.day;
};

export class Gifts {
  private readonly base: Base;
  private readonly live: LiveStore;
  private readonly players: Players;
  private readonly friends: Friends;
  private readonly notices: Notices;

  constructor(base: Base, live: LiveStore, players: Players, friends: Friends, notices: Notices) {
    this.base = base;
    this.live = live;
    this.players = players;
    this.friends = friends;
    this.notices = notices;
    // after the end nothing arrives any more, also nothing that was on its way
    friends.ending.push(async (t, a, b) => {
      await t.query(
        'DELETE FROM gifts WHERE ((from_id = $1 AND to_id = $2) OR (from_id = $2 AND to_id = $1)) AND opened_at IS NULL',
        [a, b],
      );
    });
  }

  async send(session: PlayerSession, { to, emote, item }: SendGift): Promise<void> {
    const me = session.playerId;
    if (to === me) throw refuse('invalid', 'to: a gift is for somebody else');
    if (item !== undefined && this.live.content.itemById.get(item)?.kind !== 'treat')
      throw refuse('invalid', 'item: only treats can be given away');
    await this.base.db.tx(async (t) => {
      const rows = await this.players.lock(t, [me, to]);
      const sender = rows.get(me);
      const receiver = rows.get(to);
      if (!sender || !receiver || !(await this.friends.related(t, me, to))) throw refuse('notFound');
      if (receiver.suspended) throw refuseGame('notReady', 'This is not possible right now');
      const now = this.base.clock.now();
      const day = dayOf(sender, now);
      await this.needRoom(t, me, to, day);
      const grants: Grant[] = item === undefined ? [] : [{ type: 'item', id: item, qty: 1 }];
      if (item !== undefined) {
        if ((sender.state.bag[item] ?? 0) < 1) throw refuseGame('notEnoughItems', 'This treat is not in the bag');
        this.players.give(sender, { type: 'sys.revoke', grants, reason: 'gift' });
        await this.players.save(t, sender, { tell: true });
      }
      await t.query(
        'INSERT INTO gifts (id, from_id, to_id, emote, grants, day, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [newId(), me, to, emote, json(grants), day, now],
      );
      await this.notices.send(t, { topic: 'gift', players: [to] });
    });
  }

  private async needRoom(t: Tx, from: string, to: string, day: string): Promise<void> {
    const [row] = await t.query<{ all: number; same: number }>(
      'SELECT count(*) AS "all", count(*) FILTER (WHERE to_id = $2) AS same FROM gifts WHERE from_id = $1 AND day = $3',
      [from, to, day],
    );
    if (row!.same > 0 || row!.all >= BALANCE.limits.giftsPerDay)
      throw refuseGame('dailyCap', 'One gift a day for each person, and a few in all');
  }

  /** What waits to be opened, oldest first. */
  async list(session: PlayerSession): Promise<GiftInfo[]> {
    const rows = await this.base.db.query<{
      id: string;
      from_id: string;
      nickname: string;
      emote: EmoteId;
      grants: Grant[];
      day: string;
    }>(
      `SELECT g.id, g.from_id, p.nickname, g.emote, g.grants, g.day FROM gifts g JOIN players p ON p.id = g.from_id
       WHERE g.to_id = $1 AND g.opened_at IS NULL ORDER BY g.created_at, g.id LIMIT $2`,
      [session.playerId, LIST_MAX],
    );
    return rows.map(({ id, from_id, nickname, emote, grants, day }) => ({
      id,
      from: { playerId: from_id, nickname },
      emote,
      grants: this.known(grants),
      // noon: at what time another child plays is nobody's business
      createdAt: clockOfDay(day).now,
    }));
  }

  /** Gives the content once, however often it is opened. */
  async open(session: PlayerSession, id: string): Promise<void> {
    await this.base.db.tx(async (t) => {
      const me = await this.players.lockOne(t, session.playerId);
      const [gift] = await t.query<{ grants: Grant[]; opened_at: number | null }>(
        'SELECT grants, opened_at FROM gifts WHERE id = $1 AND to_id = $2 FOR UPDATE',
        [id, me.id],
      );
      if (!gift) throw refuse('notFound');
      if (gift.opened_at !== null) return;
      await t.query('UPDATE gifts SET opened_at = $2 WHERE id = $1', [id, this.base.clock.now()]);
      this.players.give(me, { type: 'sys.grant', grants: this.known(gift.grants), reason: 'gift' });
      await this.players.save(t, me, { tell: true });
    });
  }

  /** A treat that the game does not know any more must not keep the paper shut. */
  private known(grants: Grant[]): Grant[] {
    return grants.filter((g) => g.type !== 'item' || this.live.content.itemById.has(g.id));
  }

  /** For the export. When somebody else gave or opened something is not told here either, only the day. */
  async stored(db: Queryable, playerId: string): Promise<unknown[]> {
    const rows = await db.query<{
      sent: boolean;
      nickname: string;
      emote: EmoteId;
      grants: Grant[];
      day: string;
      created_at: number;
      opened_at: number | null;
    }>(
      `SELECT g.from_id = $1 AS sent, p.nickname, g.emote, g.grants, g.day, g.created_at, g.opened_at
       FROM gifts g JOIN players p ON p.id = CASE WHEN g.from_id = $1 THEN g.to_id ELSE g.from_id END
       WHERE g.from_id = $1 OR g.to_id = $1 ORDER BY g.day, g.id`,
      [playerId],
    );
    return rows.map(({ sent, nickname, emote, grants, day, created_at, opened_at }) =>
      sent
        ? { to: nickname, day, emote, grants, sentAt: iso(created_at) }
        : { from: nickname, day, emote, grants, openedAt: iso(opened_at) },
    );
  }
}
