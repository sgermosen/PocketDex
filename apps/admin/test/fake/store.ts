/** Everything that the fake server remembers, and small helpers to change it. */

import { rawContent } from '@game/content';
import type { AdminRouteId, AuditRow, LiveConfig, PendingGrant, StaffMember } from '@game/core';
import { adminMay, DAY, DEFAULT_LIVE, HOUR, MINUTE, Rng } from '@game/core';
import type { FakeAssets } from './assets.ts';
import { makeAssets } from './assets.ts';
import type { FakeMetrics } from './metrics.ts';
import { makeMetrics } from './metrics.ts';
import type { World } from './world.ts';
import { makeWorld, uuid } from './world.ts';

export interface FakeStaff extends StaffMember {
  password: string;
  /** Secret of the linked authenticator app. */
  secret?: string;
  /** Secret of an app that was not confirmed yet. */
  newSecret?: string;
  recoveryCodes: string[];
  mustChangePassword: boolean;
  wrongTries: number;
  lockedUntil: number;
}

export interface FakeSession {
  token: string;
  secret: string;
  staffId: string;
  expiresAt: number;
}

export interface Store extends World {
  now: () => number;
  rng: Rng;
  staff: FakeStaff[];
  sessions: Map<string, FakeSession>;
  nonces: Set<string>;
  pending: PendingGrant[];
  live: LiveConfig;
  audit: AuditRow[];
  metrics: FakeMetrics;
  assets: FakeAssets;
  startedAt: number;
}

export interface Account {
  email: string;
  role: StaffMember['role'];
  fresh?: boolean;
}

/** Changes that somebody has published earlier, so that the live pages are not empty. */
function firstLive(now: number): LiveConfig {
  const resting = rawContent.species.find((s) => s.rarity === 'uncommon');
  return {
    ...DEFAULT_LIVE,
    version: 14,
    multipliers: { light: 1, buttons: 1.25, xp: 1, spawn: 1 },
    disabledSpecies: resting ? [resting.id] : [],
    announcements: [
      {
        id: 'holiday-hours',
        title: 'Happy holidays!',
        body: 'Our helpers take a little rest until 2 January. The globes stay open all the time.',
        from: now - 2 * DAY,
        to: now + 9 * DAY,
      },
    ],
    apps: { ios: { newest: '1.2.0', oldest: '1.0.0' } },
    flags: { sellShortcuts: true },
  };
}

export function log(store: Store, actor: string, action: string, target?: string, detail?: unknown): void {
  store.audit.unshift({
    id: String(store.audit.length + 1),
    at: store.now(),
    actor,
    action,
    ...(target ? { target } : {}),
    ...(detail === undefined ? {} : { detail }),
  });
}

function firstAudit(store: Store): void {
  const { rng } = store;
  const now = store.now();
  const team = store.staff.filter((s) => !s.mustChangePassword);
  const whoMay = (route: Exclude<AdminRouteId, 'POST /admin/api/login'>): readonly FakeStaff[] =>
    team.filter((s) => adminMay(s.role, route));
  const helpers = whoMay('GET /admin/api/players/:id');
  const editors = whoMay('PUT /admin/api/live');
  const rows: AuditRow[] = [];
  for (let at = now - 40 * MINUTE; rows.length < 118; at -= Math.round(rng.range(0.2, 9) * HOUR)) {
    const player = rng.pick(store.players);
    const make = rng.weighted<() => Pick<AuditRow, 'action' | 'target' | 'detail'>>([
      [() => ({ action: 'login' }), 9],
      [() => ({ action: 'player.view', target: player.state.id }), 8],
      [
        () => ({
          action: 'player.grant',
          target: player.state.id,
          detail: {
            grants: [{ type: 'buttons', amount: rng.pick([100, 200, 250]) }],
            reason: 'Lost a quest reward after the update',
            status: 'granted',
          },
        }),
        4,
      ],
      [
        () => ({ action: 'risk.clear', target: player.state.id, detail: { note: 'Shared phone of a youth centre' } }),
        2,
      ],
      [
        () => ({
          action: 'order.refund',
          target: rng.pick(store.orders).id,
          detail: { reason: 'Bought twice by accident' },
        }),
        2,
      ],
      [() => ({ action: 'live.publish', target: 'live', detail: { version: rng.int(6, 14) } }), 1],
      [() => ({ action: 'login.failed', detail: { reason: 'code' } }), 1],
    ])();
    const able = make.action.startsWith('login') ? team : make.action === 'live.publish' ? editors : helpers;
    if (!able.length) continue;
    const actor = rng.pick(able).email;
    rows.push({ id: '', at, actor, ...make });
  }
  store.audit = rows.map((row, i) => ({ ...row, id: String(rows.length - i) }));
}

function firstGrants(store: Store): void {
  const [a, b] = store.players.filter((p) => p.role === 'adult' && !p.signals.length);
  // Asked for by two different people, so that everybody finds one that is not their own.
  const helpers = store.staff.filter((s) => s.role !== 'viewer' && !s.mustChangePassword);
  const [first, second] = [helpers.at(-1), helpers.at(-2) ?? helpers.at(-1)];
  store.pending = [
    {
      id: uuid(store.rng),
      playerId: a!.state.id,
      requestedBy: second!.email,
      createdAt: store.now() - 3 * HOUR,
      reason: 'Album page stayed empty after the festival, confirmed in the log',
      grants: [
        { type: 'buttons', amount: 1200 },
        { type: 'item', id: 'firefly-jar', qty: 3 },
      ],
    },
    {
      id: uuid(store.rng),
      playerId: b!.state.id,
      requestedBy: first!.email,
      createdAt: store.now() - 26 * HOUR,
      reason: 'Keeper Pass was paid but never arrived',
      grants: [{ type: 'pass', days: 30 }],
    },
  ];
}

export function makeStore(options: {
  accounts: readonly Account[];
  password: string;
  now?: () => number;
  families?: number;
}): Store {
  const now = options.now ?? Date.now;
  const startedAt = now();
  const rng = new Rng(4711);
  const world = makeWorld(startedAt, options.families);
  const staff = options.accounts.map(
    (a, i): FakeStaff => ({
      id: uuid(rng),
      email: a.email,
      role: a.role,
      otp: !a.fresh,
      disabled: false,
      createdAt: startedAt - (190 - i * 31) * DAY,
      password: options.password,
      ...(a.fresh ? {} : { secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP' }),
      recoveryCodes: a.fresh ? [] : ['ABCD-EFGH'],
      mustChangePassword: a.fresh ?? false,
      wrongTries: 0,
      lockedUntil: 0,
    }),
  );
  const store: Store = {
    ...world,
    now,
    rng,
    staff,
    sessions: new Map(),
    nonces: new Set(),
    pending: [],
    live: firstLive(startedAt),
    audit: [],
    metrics: makeMetrics(startedAt),
    assets: makeAssets(startedAt),
    startedAt: startedAt - 3 * DAY - 4 * HOUR,
  };
  firstGrants(store);
  firstAudit(store);
  return store;
}
