/** Everything that we know about a family, as one JSON text that people and programs can read. */
import type { MemberRole, PlayerState } from '@game/core';
import type { Queryable } from '../db/index.ts';
import type { Accounts } from './accounts.ts';
import type { Base } from './base.ts';
import type { Families } from './families.ts';
import type { PlayerSession, Sessions } from './sessions.ts';

/** Another area adds what it stores about a player: `farewell` deletes it, `export` has to show it. */
export type Exporter = (db: Queryable, playerId: string) => Promise<unknown>;

const iso = (at: number | null): string | null => (at === null ? null : new Date(at).toISOString());

export class Export {
  /** Name in the file -> reader. */
  readonly exporters = new Map<string, Exporter>();
  private readonly base: Base;
  private readonly accounts: Accounts;
  private readonly families: Families;
  private readonly sessions: Sessions;

  constructor(base: Base, accounts: Accounts, families: Families, sessions: Sessions) {
    this.base = base;
    this.accounts = accounts;
    this.families = families;
    this.sessions = sessions;
  }

  /** The own data and that of the children. Another grown-up appears only with what the family sees anyway. */
  async run(session: PlayerSession): Promise<Record<string, unknown>> {
    const { db, clock } = this.base;
    const account = await this.accounts.account(db, session.playerId);
    const info = await this.families.info(db, session.familyId);
    const [family] = await db.query<{ created_at: number; last_day: string; purchases: boolean; cap_cents: number }>(
      'SELECT created_at, last_day, purchases, cap_cents FROM families WHERE id = $1',
      [session.familyId],
    );
    const orders = await db.query<
      Record<string, unknown> & { created_at: number; paid_at: number | null; refunded_at: number | null }
    >(
      'SELECT id, player_id, offer_id, price_cents, provider, status, transaction_id, created_at, paid_at, refunded_at FROM orders WHERE family_id = $1 ORDER BY created_at',
      [session.familyId],
    );
    const members = await db.query<{ id: string; role: MemberRole }>(
      'SELECT id, role FROM players WHERE family_id = $1 AND (id = $2 OR role = $3) ORDER BY created_at, id',
      [session.familyId, session.playerId, 'kid'],
    );
    return {
      about:
        'Everything that is stored about this family. There are no names of children, no birthdays, no addresses and no places, because the game never collects them.',
      exportedAt: iso(clock.now()),
      account: {
        email: account.email,
        emailVerified: account.verified,
        createdAt: iso(account.createdAt),
        locale: account.locale,
        deleteAfter: iso(account.deleteAfter),
      },
      family: {
        ...info,
        createdAt: iso(family!.created_at),
        lastDay: family!.last_day,
        purchases: family!.purchases ? 'on' : 'off',
        monthlyCapCents: family!.cap_cents,
      },
      devices: await this.sessions.list(session),
      orders: orders.map(({ created_at, paid_at, refunded_at, ...o }) => ({
        ...o,
        created_at: iso(created_at),
        paid_at: iso(paid_at),
        refunded_at: iso(refunded_at),
      })),
      players: await Promise.all(members.map((m) => this.player(db, m.id))),
    };
  }

  private async player(db: Queryable, id: string): Promise<Record<string, unknown>> {
    const [row] = await db.query<{
      role: MemberRole;
      friend_code: string;
      created_at: number;
      last_day: string | null;
      imported_at: number | null;
      suspended: boolean;
      state: PlayerState;
    }>('SELECT role, friend_code, created_at, last_day, imported_at, suspended, state FROM players WHERE id = $1', [
      id,
    ]);
    const consents = await db.query<{ version: string; at: number }>(
      'SELECT version, at FROM consents WHERE player_id = $1 ORDER BY at',
      [id],
    );
    const days = await db.query(
      'SELECT day, meters, active_ms, purified, talks, outings, trades FROM player_days WHERE player_id = $1 ORDER BY day',
      [id],
    );
    const ledger = await db.query<{ at: number; currency: string; delta: number; reason: string }>(
      'SELECT at, currency, delta, reason FROM ledger WHERE player_id = $1 ORDER BY id',
      [id],
    );
    const signals = await db.query<{ at: number; rule: string; detail: string }>(
      'SELECT at, rule, detail FROM signals WHERE player_id = $1 ORDER BY id',
      [id],
    );
    const more: Record<string, unknown> = {};
    for (const [name, read] of this.exporters) more[name] = await read(db, id);
    const { role, friend_code, created_at, last_day, imported_at, suspended, state } = row!;
    return {
      playerId: id,
      role,
      friendCode: friend_code,
      createdAt: iso(created_at),
      lastDay: last_day,
      importedAt: iso(imported_at),
      suspended,
      consents: consents.map((c) => ({ version: c.version, at: iso(c.at) })),
      state,
      days,
      ledger: ledger.map((l) => ({ ...l, at: iso(l.at) })),
      checks: signals.map((s) => ({ ...s, at: iso(s.at) })),
      ...more,
    };
  }
}
