/**
 * What the support team can do for one player. Whoever is changed is locked first, and the line in the audit log is
 * written by the same transaction. What the pages only show is in support-table.ts.
 */
import type {
  AdminGrantRequest,
  AdminOrder,
  AdminPlayerDetail,
  AdminPlayerRow,
  Grant,
  Page,
  PendingGrant,
  RiskRow,
  RouteBody,
  RouteReply,
} from '@game/core';
import { BALANCE, HOUR, needsSecondPerson } from '@game/core';
import type { Queryable, Tx } from '../db/index.ts';
import { json } from '../db/index.ts';
import { refuse } from '../http/errors.ts';
import { utcDay } from '../lib/clock.ts';
import { newId } from '../lib/ids.ts';
import type { AuditLog } from './audit.ts';
import type { Base } from './base.ts';
import { dangerIn, iso } from './export.ts';
import type { LiveStore } from './live.ts';
import type { Pauses, Told } from './pauses.ts';
import type { PlayerRow, Players } from './players.ts';
import type { Settlement } from './settlement.ts';
import type { StaffSession } from './staff-door.ts';
import { forbidden } from './staff-door.ts';
import { addressesOf } from './staff-table.ts';
import { findOrders, findPlayers, QUEUE, readOrder, readPlayer, riskQueue } from './support-table.ts';

interface GrantRow {
  id: string;
  player_id: string;
  requested_by: string;
  grants: Grant[];
  reason: string;
  created_at: number;
}

/** Why the page of a player gets opened, in the words of the export. The log knows no other reason. */
const LOOKED = 'Our support team looked at this account, to help or to check something unusual';
const isLook = ({ action }: { action: string }): boolean => action === 'player.view';

export interface SupportParts {
  base: Base;
  live: LiveStore;
  players: Players;
  settlement: Settlement;
  audit: AuditLog;
  pauses: Pauses;
}

export class Support {
  private readonly p: SupportParts;

  constructor(parts: SupportParts) {
    this.p = parts;
  }

  // ---------------------------------------------------------------- look

  find(typed?: string, cursor?: string): Promise<Page<AdminPlayerRow>> {
    return findPlayers(this.p.base, typed, cursor);
  }

  /**
   * That somebody has looked is written down before the answer leaves, once an hour for each colleague and player, and
   * again when a new day has begun: the export names every day.
   */
  async open({ staffId }: StaffSession, playerId: string): Promise<AdminPlayerDetail> {
    const { base, players, audit } = this.p;
    const detail = await readPlayer(base, players, playerId);
    await base.db.tx(async (t) => {
      // a second request of the same colleague waits here, and finds the line of the first one afterwards
      await t.query('SELECT 1 FROM staff WHERE id = $1 FOR NO KEY UPDATE', [staffId]);
      const now = base.clock.now();
      const known = await t.query(
        "SELECT 1 FROM audit WHERE target = $1 AND at > $2 AND at >= $3 AND staff_id = $4 AND action = 'player.view' LIMIT 1",
        [playerId, now - HOUR, Date.parse(utcDay(now)), staffId],
      );
      if (!known.length) await audit.write(t, { staff: staffId }, 'player.view', playerId);
    });
    return detail;
  }

  // ---------------------------------------------------------------- give

  /** Small things arrive at once. What is large, or becomes large with everything of today, waits for a second person. */
  give(
    { staffId }: StaffSession,
    playerId: string,
    { grants, reason }: AdminGrantRequest,
  ): Promise<RouteReply<'POST /admin/api/players/:id/grant'>> {
    const { base, live, players, audit } = this.p;
    return base.db.tx(async (t) => {
      const row = await players.lockOne(t, playerId);
      const before = await this.givenAlone(t, row.id);
      // tried in both cases: a wrong id shows now, and not after a second person has agreed
      this.apply(row, grants, reason);
      const status = needsSecondPerson([...before, ...grants], live.content) ? 'pending' : 'granted';
      if (status === 'granted') await players.save(t, row, { tell: true });
      else
        await t.query(
          'INSERT INTO pending_grants (id, player_id, requested_by, grants, reason, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [newId(), row.id, staffId, json(grants), reason, base.clock.now()],
        );
      await audit.write(t, { staff: staffId }, 'player.grant', row.id, { grants, reason, status });
      return { status };
    });
  }

  /** By anybody of the team: otherwise two colleagues could each give a half without looking at the whole. */
  private async givenAlone(t: Tx, playerId: string): Promise<Grant[]> {
    const lines = await t.query<{ grants: Grant[] }>(
      `SELECT detail -> 'grants' AS grants FROM audit
       WHERE target = $1 AND at > $2 AND action = 'player.grant' AND detail ->> 'status' = 'granted'`,
      [playerId, this.p.base.clock.now() - BALANCE.support.hours * HOUR],
    );
    return lines.flatMap((line) => line.grants);
  }

  /** Every no of the rules is one about the request: the page takes `notFound` for a player who has gone. */
  private apply(row: PlayerRow, grants: Grant[], reason: string): void {
    const result = this.p.players.apply(row, { type: 'sys.grant', grants, reason: `support:${reason}` });
    if (!result.ok) throw refuse('invalid', result.message);
  }

  /** What waits for a second person, newest first. */
  async waiting(): Promise<PendingGrant[]> {
    const { base } = this.p;
    const rows = await base.db.query<GrantRow>(
      `SELECT id, player_id, requested_by, grants, reason, created_at FROM pending_grants
       ORDER BY created_at DESC, id DESC LIMIT ${QUEUE}`,
    );
    const addresses = await addressesOf(
      base,
      rows.map((row) => row.requested_by),
    );
    return rows.map(({ id, player_id, requested_by, grants, reason, created_at }) => ({
      id,
      playerId: player_id,
      requestedBy: addresses.get(requested_by) ?? requested_by,
      createdAt: created_at,
      grants,
      reason,
    }));
  }

  /** Nobody says yes to the own request. A no is always possible: that is how somebody takes it back. */
  async decide({ staffId }: StaffSession, requestId: string, approve: boolean): Promise<void> {
    const { base, players, audit } = this.p;
    await base.db.tx(async (t) => {
      const read = (lock = '') =>
        t.query<GrantRow>(`SELECT * FROM pending_grants WHERE id = $1 ${lock}`, [requestId]).then(([found]) => {
          if (!found) throw refuse('notFound', 'Somebody has decided about this already');
          return found;
        });
      const row = await players.lockOne(t, (await read()).player_id);
      const { grants, reason, requested_by: requestedBy } = await read('FOR UPDATE');
      if (approve) {
        if (requestedBy === staffId) throw forbidden('A second person has to approve this');
        this.apply(row, grants, reason);
        await players.save(t, row, { tell: true });
      }
      await t.query('DELETE FROM pending_grants WHERE id = $1', [requestId]);
      const action = approve ? 'grant.approve' : 'grant.reject';
      await audit.write(t, { staff: staffId }, action, row.id, { grants, reason, requestedBy });
    });
  }

  // ---------------------------------------------------------------- pause, see pauses.ts

  suspend(
    who: StaffSession,
    playerId: string,
    request: RouteBody<'POST /admin/api/players/:id/suspend'>,
  ): Promise<Told> {
    const { pauses } = this.p;
    const words = { reason: request.reason };
    return request.suspended
      ? pauses.begin(who, playerId, request.why, { action: 'player.suspend', words })
      : pauses.end(who, playerId, { action: 'player.resume', words });
  }

  suspendFamily(
    who: StaffSession,
    playerId: string,
    request: RouteBody<'POST /admin/api/players/:id/suspend-family'>,
  ): Promise<Told> {
    return this.p.pauses.family(who, playerId, request);
  }

  // ---------------------------------------------------------------- suspicions

  suspicions(): Promise<RiskRow[]> {
    return riskQueue(this.p.base);
  }

  /** Harmless: all points until now are forgotten. The signals stay, so that the next person can read them. */
  async settle(who: StaffSession, playerId: string, request: RouteBody<'POST /admin/api/risk/:id'>): Promise<Told> {
    const { base, players, audit, pauses } = this.p;
    const words = { note: request.note };
    if (request.decision === 'suspend')
      return pauses.begin(who, playerId, request.why, { action: 'risk.suspend', words });
    await base.db.tx(async (t) => {
      const row = await players.lockOne(t, playerId);
      await t.query('UPDATE players SET risk_cleared_at = $2 WHERE id = $1', [row.id, base.clock.now()]);
      await audit.write(t, { staff: who.staffId }, 'risk.clear', row.id, words);
    });
    return { letters: 0 };
  }

  // ---------------------------------------------------------------- orders

  orders(status?: string, cursor?: string): Promise<Page<AdminOrder>> {
    return findOrders(this.p.base, status, cursor);
  }

  /** The order only notes that it was us. Why, that is in the log and in the export. */
  async refund({ staffId }: StaffSession, orderId: string, reason: string): Promise<AdminOrder> {
    const { base, settlement, audit } = this.p;
    await settlement.refund(orderId, 'refunded by support', (t) =>
      audit.write(t, { staff: staffId }, 'order.refund', orderId, { reason }),
    );
    return readOrder(base, orderId);
  }

  // ---------------------------------------------------------------- for the export

  /**
   * What the team has done for this player and why, without a word about who it was. A gift that a second person has
   * to look at says so: it has not arrived. A family may also know on which days somebody has only looked, and what
   * for (European Court of Justice, C-579/21).
   *
   * After a pause because somebody could be in danger there are neither the words of the colleague nor these days: either
   * could show to one person of the family that another one has asked us for help (Art. 15(4) GDPR). The first lines of
   * every export say that we leave out such things, so that they betray nothing about this one.
   */
  async stored(db: Queryable, playerId: string): Promise<object> {
    const waiting = await db.query<Pick<GrantRow, 'created_at' | 'grants' | 'reason'>>(
      'SELECT created_at, grants, reason FROM pending_grants WHERE player_id = $1 ORDER BY created_at, id',
      [playerId],
    );
    const lines = await db.query<{ at: number; action: string; reason: string | null; status: string | null }>(
      `SELECT at, action, detail ->> 'status' AS status,
         CASE WHEN detail ->> 'why' = 'danger' THEN NULL ELSE COALESCE(detail ->> 'reason', detail ->> 'note') END AS reason
       FROM audit
       WHERE target = ANY ($1::TEXT || ARRAY(SELECT id::TEXT FROM orders WHERE player_id = $1::UUID)) ORDER BY id`,
      [playerId],
    );
    const quiet = await dangerIn(db, playerId);
    const days = new Set(quiet ? [] : lines.filter(isLook).map(({ at }) => utcDay(at)));
    return {
      waiting: waiting.map(({ created_at, ...request }) => ({ at: iso(created_at), ...request })),
      done: lines
        .filter((line) => !isLook(line))
        .map(({ at, action, status, reason }) => ({
          at: iso(at),
          action,
          reason,
          ...(status === null ? {} : { status }),
        })),
      looked: [...days].map((day) => ({ day, why: LOOKED })),
    };
  }
}
