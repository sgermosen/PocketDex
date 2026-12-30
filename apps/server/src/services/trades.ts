/**
 * Two people trade a Brumigo each. One lays one on a table, the other one answers, both nod, and for every child a
 * grown-up of its family says yes. Then both change hands in one transaction, or nothing happens at all.
 *
 * Whatever goes wrong with a trade goes wrong because something has changed since somebody looked. So
 *   - only the picture in the row is shown, asked about and nodded to, never the living one;
 *   - finish() compares it with the living one while nobody else can touch either of the two players;
 *   - nothing is reserved. Phones play offline: whoever has gone into the team meanwhile is a normal case, no attack.
 *
 * Whoever changes a trade holds both players first and then the row. A step that may ask grown-ups something holds the
 * families of the children before all of them.
 */
import type { AvatarLook, Creature, OfferedCreature, SpeciesId, TradeInfo } from '@game/core';
import { BALANCE, canTrade, DAY, offeredCreature, stillAsShown, tradesWith } from '@game/core';
import { createTranslator } from '@game/i18n';
import type { Queryable, Tx } from '../db/index.ts';
import { refuse, refuseGame } from '../http/errors.ts';
import { utcDay } from '../lib/clock.ts';
import { newId } from '../lib/ids.ts';
import { APPROVAL_TEXTS } from './approval-texts.ts';
import type { Approvals, Desk } from './approvals.ts';
import type { Base } from './base.ts';
import { iso } from './export.ts';
import type { Friends } from './friends.ts';
import { dayOf } from './guard.ts';
import type { LiveStore } from './live.ts';
import type { Notices } from './notices.ts';
import type { PlayerRow, Players } from './players.ts';
import type { PlayerSession } from './sessions.ts';
import type { Side, Trade, TradeRow } from './trades-table.ts';
import {
  isOver,
  lockTrade,
  OTHER,
  readTrade,
  readTradeOf,
  saveTrade,
  sideOf,
  statusOf,
  TRADE_COLUMNS,
  tradeInfo,
} from './trades-table.ts';

export interface NewTrade {
  to: string;
  giveUid: string;
  wants?: SpeciesId | undefined;
}

/** A trade and both players, held until the transaction ends. */
interface Table {
  trade: Trade;
  from: PlayerRow;
  to: PlayerRow;
}

const { tradeAsksPerDay, tradesOpen, tradesPerDay, tradeDays } = BALANCE.limits;
/** So long somebody can see what became of a trade. */
const SHOWN_DAYS = 7;
/** Trades in one reply. Those that are not over come first. */
const LIST_MAX = 100;

/** The own creature with this uid. A uid comes from outside, and "constructor" is none. */
const ownOne = ({ state }: PlayerRow, uid: string): Creature | null =>
  Object.hasOwn(state.creatures, uid) ? state.creatures[uid]! : null;

/** One child for each family that has to agree, in the order of the families. Of two siblings it is the one who began. */
function childrenAt({ from, to }: Table): PlayerRow[] {
  const byFamily = new Map([to, from].filter(({ role }) => role === 'kid').map((kid) => [kid.familyId, kid]));
  return [...byFamily.values()].sort((a, b) => (a.familyId < b.familyId ? -1 : 1));
}

export class Trades {
  private readonly base: Base;
  private readonly live: LiveStore;
  private readonly players: Players;
  private readonly friends: Friends;
  private readonly approvals: Approvals;
  private readonly notices: Notices;

  constructor(base: Base, live: LiveStore, players: Players, friends: Friends, approvals: Approvals, notices: Notices) {
    this.base = base;
    this.live = live;
    this.players = players;
    this.friends = friends;
    this.approvals = approvals;
    this.notices = notices;
    approvals.desks.set('trade', this.desk());
    friends.ending.push(async (t, a, b) => {
      const rows = await t.query<TradeRow>(
        `SELECT ${TRADE_COLUMNS} FROM trades t
         WHERE ((t.from_id = $1 AND t.to_id = $2) OR (t.from_id = $2 AND t.to_id = $1))
           AND t.ended_at IS NULL AND t.expires_at > $3 ORDER BY t.id FOR UPDATE`,
        [a, b, base.clock.now()],
      );
      for (const row of rows) await this.cancelled(t, readTrade(row));
    });
  }

  // ---------------------------------------------------------------- read

  /** Those that are not over, newest first, and then what became of the others in the last days. */
  async list(session: PlayerSession): Promise<TradeInfo[]> {
    const now = this.base.clock.now();
    const rows = await this.base.db.query<TradeRow & { from_name: string; to_name: string }>(
      `SELECT ${TRADE_COLUMNS}, f.nickname AS from_name, o.nickname AS to_name
       FROM trades t JOIN players f ON f.id = t.from_id JOIN players o ON o.id = t.to_id
       WHERE (t.from_id = $1 OR t.to_id = $1) AND COALESCE(t.ended_at, t.expires_at) > $2
       ORDER BY (t.ended_at IS NULL AND t.expires_at > $3) DESC, COALESCE(t.ended_at, t.created_at) DESC, t.id LIMIT $4`,
      [session.playerId, now - SHOWN_DAYS * DAY, now, LIST_MAX],
    );
    return rows.map((row) => tradeInfo(readTrade(row), { from: row.from_name, to: row.to_name }, now));
  }

  // ---------------------------------------------------------------- the steps

  /** Lays somebody on a new table. The same one for the same person again is a second touch: the table is there. */
  async create(session: PlayerSession, { to, giveUid, wants }: NewTrade): Promise<TradeInfo> {
    const me = session.playerId;
    if (to === me) throw refuse('invalid', 'to: a trade needs somebody else');
    if (wants !== undefined && !this.live.content.speciesById.has(wants))
      throw refuse('invalid', 'wants: there is nobody like that');
    return this.base.db.tx(async (t) => {
      const rows = await this.players.lock(t, [me, to]);
      const [mine, other] = [rows.get(me), rows.get(to)];
      if (!mine || !other) throw refuse('notFound');
      const now = this.base.clock.now();
      const open = await t.query<TradeRow>(
        `SELECT ${TRADE_COLUMNS} FROM trades t WHERE t.from_id = $1 AND t.ended_at IS NULL AND t.expires_at > $2`,
        [me, now],
      );
      const known = open.map(readTrade).find((o) => o.to.playerId === to && o.from.offer.uid === giveUid);
      if (known) return this.view({ trade: known, from: mine, to: other });
      const creature = await this.check(t, mine, other, giveUid);
      if (open.length >= tradesOpen) throw refuseGame('busy', 'Too many own offers are on a table');
      if (await this.askedEnough(t, me, to)) throw refuseGame('notReady', 'This is not possible right now');
      const trade: Trade = {
        id: newId(),
        from: { playerId: me, offer: offeredCreature(creature), nod: false, day: null },
        to: { playerId: to, offer: null, nod: false, day: null },
        shown: {},
        wants: wants ?? null,
        status: 'open',
        createdAt: now,
        expiresAt: now + tradeDays * DAY,
        endedAt: null,
      };
      return this.view({ trade: await this.put(t, trade), from: mine, to: other });
    });
  }

  /** Whoever was asked shows somebody, or somebody else. A nod was meant for what lay here before, so both go out. */
  answer(session: PlayerSession, id: string, giveUid: string): Promise<TradeInfo> {
    return this.atTheTable(session, id, async (t, { trade, from, to }, side) => {
      if (side !== 'to') throw refuse('notFound');
      if (this.isOver(trade) || trade.status === 'waitingParent') throw refuse('conflict');
      const lying = ownOne(to, giveUid);
      if (lying && trade.to.offer && stillAsShown(trade.to.offer, lying)) return trade;
      const offer = offeredCreature(await this.check(t, to, from, giveUid, trade.id));
      // a nod for the first picture may be on its way, and it names only the uid
      if ((trade.shown[offer.uid] ?? offer.speciesId) !== offer.speciesId)
        throw refuse('conflict', 'This one has become somebody else since it lay here. That needs a new table');
      return this.put(t, {
        ...trade,
        from: { ...trade.from, nod: false },
        to: { ...trade.to, offer, nod: false },
        shown: { ...trade.shown, [offer.uid]: offer.speciesId },
        status: 'answered',
      });
    });
  }

  /** A nod to exactly the one that this player has seen on the other side. The second one of the two decides. */
  confirm(session: PlayerSession, id: string, getUid: string): Promise<TradeInfo> {
    return this.atTheTable(session, id, async (t, table, side) => {
      const { trade } = table;
      const [me, other] = [table[side], table[OTHER[side]]];
      if (trade[OTHER[side]].offer?.uid !== getUid) throw refuse('conflict');
      if (trade[side].nod) return trade;
      if (this.isOver(trade) || trade.status !== 'answered') throw refuse('conflict');
      if (await this.hasEnough(t, me)) throw refuseGame('dailyCap', 'Enough trades for one day');
      const nodded: Trade = { ...trade, [side]: { ...trade[side], nod: true } };
      if (!nodded[OTHER[side]].nod) return this.put(t, nodded);

      const children = childrenAt(table);
      // otherwise somebody nods on many tables first and lets all the others finish them
      if (!children.length && (await this.hasEnough(t, other)))
        throw refuseGame('notReady', 'This is not possible right now');
      if (!children.length) return this.finish(t, { ...table, trade: nodded });
      // nobody asks a grown-up about something that cannot happen any more
      if (!(await this.pair(t, table))) return this.cancelled(t, nodded);
      for (const kid of children) await this.approvals.ask(t, { kid, kind: 'trade', subject: id });
      const expiresAt = this.base.clock.now() + tradeDays * DAY;
      return this.put(t, { ...nodded, status: 'waitingParent', expiresAt });
    });
  }

  /** Either side, at any moment, without a reason. Only what has happened stays as it is. */
  async cancel(session: PlayerSession, id: string): Promise<void> {
    await this.atTheTable(session, id, async (t, { trade }) => {
      if (trade.status === 'done') throw refuse('conflict');
      return this.isOver(trade) ? trade : this.cancelled(t, trade);
    });
  }

  /**
   * Somebody is paused: whatever lies on a table with one of them goes home, as after a no. Every step on a trade holds
   * both players first, so it is enough that the caller holds these.
   */
  async clear(t: Tx, playerIds: string[]): Promise<void> {
    const rows = await t.query<TradeRow>(
      `SELECT ${TRADE_COLUMNS} FROM trades t
       WHERE (t.from_id = ANY($1::UUID[]) OR t.to_id = ANY($1::UUID[]))
         AND t.ended_at IS NULL AND t.expires_at > $2 ORDER BY t.id FOR UPDATE`,
      [playerIds, this.base.clock.now()],
    );
    for (const row of rows) await this.cancelled(t, readTrade(row));
  }

  // ---------------------------------------------------------------- what is possible, always with both players locked

  /** May `me` show this one to `other`? Also not on another table than `here`. Every no tells only what `me` may know. */
  private async check(t: Tx, me: PlayerRow, other: PlayerRow, uid: string, here?: string): Promise<Creature> {
    // paused since this request began
    if (me.suspended) throw refuse('suspended');
    const relation = await this.friends.related(t, me.id, other.id);
    if (!relation) throw refuse('notFound');
    if (!tradesWith(me.state.safety, relation))
      throw refuseGame('forbidden', 'The rules of the family do not allow it');
    if (other.suspended || !tradesWith(other.state.safety, relation))
      throw refuseGame('notReady', 'This is not possible right now');
    const creature = ownOne(me, uid);
    if (!creature) throw refuse('notFound');
    if (!canTrade(me.state, creature)) throw refuseGame('forbidden', 'This one stays at home');
    // a uid is unique for one player only, so each side is asked for itself
    const elsewhere = await t.query(
      `SELECT 1 FROM trades WHERE ((from_id = $1 AND from_offer ->> 'uid' = $2) OR (to_id = $1 AND to_offer ->> 'uid' = $2))
         AND ended_at IS NULL AND expires_at > $3 AND id IS DISTINCT FROM $4`,
      [me.id, uid, this.base.clock.now(), here ?? null],
    );
    if (elsewhere.length) throw refuse('conflict', 'This one lies on another table');
    if (await this.hasEnough(t, me)) throw refuseGame('dailyCap', 'Enough trades for one day');
    return creature;
  }

  /**
   * Counted here and not in player_days: that book has a page only for days on which somebody has played, and a trade
   * also reaches people who have not.
   */
  private async hasEnough(t: Tx, { id, guard }: PlayerRow): Promise<boolean> {
    const [row] = await t.query<{ n: number }>(
      'SELECT count(*) AS n FROM trades WHERE (from_id = $1 AND from_day = $2) OR (to_id = $1 AND to_day = $2)',
      [id, dayOf(guard, this.base.clock.now())],
    );
    return row!.n >= tradesPerDay;
  }

  /** A no stays a no for a while: nobody lays one table after the other before the same person. */
  private async askedEnough(t: Tx, me: string, other: string): Promise<boolean> {
    const [row] = await t.query<{ n: number }>(
      'SELECT count(*) AS n FROM trades WHERE from_id = $1 AND to_id = $2 AND created_at > $3',
      [me, other, this.base.clock.now() - DAY],
    );
    return row!.n >= tradeAsksPerDay;
  }

  /** The two who are about to move, when everything is still as it was shown and allowed. Otherwise null. */
  private async pair(t: Tx, { trade, from, to }: Table): Promise<Record<Side, Creature> | null> {
    const relation = await this.friends.related(t, from.id, to.id);
    const ready = (player: PlayerRow, offer: OfferedCreature | null): Creature | null => {
      const creature = offer && ownOne(player, offer.uid);
      const allowed = relation && !player.suspended && tradesWith(player.state.safety, relation);
      return allowed && creature && canTrade(player.state, creature) && stillAsShown(offer, creature) ? creature : null;
    };
    const both = { from: ready(from, trade.from.offer), to: ready(to, trade.to.offer) };
    return both.from && both.to ? { from: both.from, to: both.to } : null;
  }

  /** Both move at the same moment, or everybody stays at home. The second is no error: it has to be written down, too. */
  private async finish(t: Tx, table: Table): Promise<Trade> {
    const { trade, from, to } = table;
    const pair = await this.pair(t, table);
    if (!pair) return this.cancelled(t, trade);
    this.players.give(from, { type: 'sys.trade', giveUid: pair.from.uid, receive: pair.to });
    this.players.give(to, { type: 'sys.trade', giveUid: pair.to.uid, receive: pair.from });
    await this.players.save(t, from, { tell: true });
    await this.players.save(t, to, { tell: true });
    const now = this.base.clock.now();
    return this.put(t, {
      ...trade,
      from: { ...trade.from, day: dayOf(from.guard, now) },
      to: { ...trade.to, day: dayOf(to.guard, now) },
      status: 'done',
      endedAt: now,
    });
  }

  // ---------------------------------------------------------------- hold and write

  private isOver(trade: Trade): boolean {
    return isOver(trade, this.base.clock.now());
  }

  private view({ trade, from, to }: Table): TradeInfo {
    const nicknames = { from: from.state.profile.nickname, to: to.state.profile.nickname };
    return tradeInfo(trade, nicknames, this.base.clock.now());
  }

  /** One step on a trade that is there. For everybody who does not sit at it, it is not. */
  private atTheTable(
    session: PlayerSession,
    id: string,
    step: (t: Tx, table: Table, side: Side) => Promise<Trade>,
  ): Promise<TradeInfo> {
    return this.base.db.tx(async (t) => {
      const seen = await readTradeOf(t, id);
      const side = seen && sideOf(seen, session.playerId);
      if (!side) throw refuse('notFound');
      // only a nod asks the families something, but one order for all is easier to trust
      const families = await t.query<{ family_id: string }>(
        "SELECT DISTINCT family_id FROM players WHERE id = ANY($1::UUID[]) AND role = 'kid' ORDER BY family_id",
        [[seen.from.playerId, seen.to.playerId]],
      );
      for (const { family_id } of families) await this.approvals.hold(t, family_id);
      const table = await this.lock(t, seen);
      if (!table) throw refuse('notFound');
      return this.view({ ...table, trade: await step(t, table, side) });
    });
  }

  /** `by`: the grown-up who is about to sign. null: a player has been deleted since, and the trade with it. */
  private async lock(t: Tx, { id, from, to }: Trade, by: string[] = []): Promise<Table | null> {
    const rows = await this.players.lock(t, [from.playerId, to.playerId, ...by]);
    const trade = await lockTrade(t, id);
    const both = { from: rows.get(from.playerId), to: rows.get(to.playerId) };
    return trade && both.from && both.to ? { trade, from: both.from, to: both.to } : null;
  }

  /** Writes it down and calls both phones. */
  private async put(t: Tx, trade: Trade): Promise<Trade> {
    await saveTrade(t, trade);
    await this.notices.send(t, { topic: 'trade', players: [trade.from.playerId, trade.to.playerId] });
    return trade;
  }

  /** Nobody is asked any more, and nobody hears why. */
  private async cancelled(t: Tx, trade: Trade): Promise<Trade> {
    await this.approvals.drop(t, 'trade', trade.id);
    return this.put(t, { ...trade, status: 'cancelled', endedAt: this.base.clock.now() });
  }

  // ---------------------------------------------------------------- the yes of a grown-up

  /** A child needs it also when its own mother sits on the other side: one rule without exceptions. */
  private desk(): Desk {
    const lock = async (t: Tx, id: string, by: string): Promise<Table | null> => {
      const seen = await readTradeOf(t, id);
      return seen && this.lock(t, seen, [by]);
    };
    return {
      describe: async (db, { kidId, subject }, language) => {
        const [row] = await db.query<
          TradeRow & { kid: string; playerId: string; nickname: string; avatar: AvatarLook }
        >(
          `SELECT ${TRADE_COLUMNS}, k.nickname AS kid, o.id AS "playerId", o.nickname, o.avatar
           FROM trades t JOIN players k ON k.id = $2 AND k.id IN (t.from_id, t.to_id)
           JOIN players o ON o.id = CASE WHEN t.from_id = k.id THEN t.to_id ELSE t.from_id END
           WHERE t.id = $1 AND t.status = 'waitingParent' AND t.expires_at > $3`,
          [subject, kidId, this.base.clock.now()],
        );
        if (!row) return null;
        const trade = readTrade(row);
        const side = sideOf(trade, kidId)!;
        const [give, get] = [trade[side].offer!, trade[OTHER[side]].offer!];
        const { speciesById } = this.live.contentIn(language);
        const nameOf = ({ speciesId }: OfferedCreature): string => speciesById.get(speciesId)?.name ?? speciesId;
        const { nickname } = createTranslator(language);
        const { playerId, avatar } = row;
        const title = nickname(row.nickname);
        const words = { kid: nickname(row.kid), other: title, give: nameOf(give), get: nameOf(get) };
        return {
          title,
          detail: APPROVAL_TEXTS[language].trade(words),
          other: { playerId, nickname: row.nickname, avatar },
          trade: { give, get },
        };
      },
      lock: async (t, { subject }, by) => {
        const table = await lock(t, subject, by);
        return table !== null && table.trade.status === 'waitingParent' && !this.isOver(table.trade);
      },
      decide: async (t, { subject }, yes, by) => {
        // held since lock(), so only the time can have changed: whoever came in the last moment has come in time
        const table = (await lock(t, subject, by))!;
        if (!yes) await this.cancelled(t, table.trade);
        else if (await this.allAgree(t, table)) await this.finish(t, table);
      },
    };
  }

  /** There has to be a yes for every family. That no question is open is not enough: one may have gone. */
  private async allAgree(t: Tx, table: Table): Promise<boolean> {
    const rows = await t.query<{ family_id: string }>(
      "SELECT family_id FROM approvals WHERE kind = 'trade' AND subject = $1 AND answer",
      [table.trade.id],
    );
    const agreed = new Set(rows.map((r) => r.family_id));
    return childrenAt(table).every(({ familyId }) => agreed.has(familyId));
  }

  // ---------------------------------------------------------------- export

  /** What this player has laid down and what lay there for it. When the other one did something is told as a day. */
  async stored(db: Queryable, playerId: string): Promise<unknown[]> {
    const rows = await db.query<TradeRow & { nickname: string }>(
      `SELECT ${TRADE_COLUMNS}, o.nickname
       FROM trades t JOIN players o ON o.id = CASE WHEN t.from_id = $1 THEN t.to_id ELSE t.from_id END
       WHERE t.from_id = $1 OR t.to_id = $1 ORDER BY t.created_at, t.id`,
      [playerId],
    );
    const picture = (offer: OfferedCreature | null) => {
      if (!offer) return null;
      const { uid: _, ...rest } = offer;
      return rest;
    };
    return rows.map((row) => {
      const trade = readTrade(row);
      const side = sideOf(trade, playerId)!;
      const { offer, nod, day } = trade[side];
      return {
        with: row.nickname,
        day: utcDay(trade.createdAt),
        ...(side === 'from'
          ? { beganAt: iso(trade.createdAt), wishedFor: trade.wants }
          : { showed: Object.values(trade.shown).sort() }),
        gave: picture(offer),
        got: picture(trade[OTHER[side]].offer),
        nodded: nod,
        status: statusOf(trade, this.base.clock.now()),
        endedOn: trade.endedAt === null ? null : utcDay(trade.endedAt),
        movedOn: day,
      };
    });
  }
}
