/** Puts all services together. Another area adds its own ones here: one field, one line in createServices. */
import type { AdminRole, StoreProvider } from '@game/core';
import type { Adapters, StoreVerifier } from '../adapters.ts';
import type { ServerConfig } from '../config.ts';
import type { Db } from '../db/index.ts';
import { Attempts, Limiter } from '../http/limits.ts';
import { ourWords } from '../http/our-words.ts';
import type { SealedColumn } from '../jobs/keys.ts';
import { SEALED_COLUMNS } from '../jobs/keys.ts';
import { JobRunner } from '../jobs/runner.ts';
import { Background } from '../lib/background.ts';
import type { ServerClock } from '../lib/clock.ts';
import { Lookup, Vault } from '../lib/crypto.ts';
import { Passwords } from '../lib/passwords.ts';
import { Accounts } from './accounts.ts';
import { Approvals } from './approvals.ts';
import { Assets } from './assets.ts';
import { AtlasCache } from './atlas.ts';
import { AuditLog } from './audit.ts';
import type { Base } from './base.ts';
import { Consents } from './consents.ts';
import { Devices } from './devices.ts';
import { Export } from './export.ts';
import { Families } from './families.ts';
import { FamilyNews } from './family-news.ts';
import { Farewell } from './farewell.ts';
import { Friends } from './friends.ts';
import { Gifts } from './gifts.ts';
import { GuestImport } from './import.ts';
import { Lines } from './lines.ts';
import { LiveStore } from './live.ts';
import { Notices } from './notices.ts';
import { AdminNumbers } from './numbers.ts';
import { OldApps } from './old-apps.ts';
import { Orders } from './orders.ts';
import { Outbox } from './outbox.ts';
import { Parties } from './parties.ts';
import { Pauses } from './pauses.ts';
import { Players } from './players.ts';
import { Quiet } from './quiet.ts';
import type { PlayerSession } from './sessions.ts';
import { Sessions } from './sessions.ts';
import { Settlement } from './settlement.ts';
import { Staff } from './staff.ts';
import { Support } from './support.ts';
import { Sync } from './sync.ts';
import { Trades } from './trades.ts';

/** What the area of the operations console offers to others. */
export interface StaffAccounts {
  /**
   * Creates an account. For a colleague who is known it sets a new one-time password and forgets the authenticator app.
   * `by` is written into the audit log.
   */
  add(person: { email: string; role: AdminRole }, by: string): Promise<{ oneTimePassword: string }>;
}

export interface Services {
  base: Base;
  limiter: Limiter;
  attempts: Attempts;
  background: Background;
  notices: Notices;
  live: LiveStore;
  /** Which apps are too old to play along. */
  oldApps: OldApps;
  passwords: Passwords;
  devices: Devices;
  sessions: Sessions;
  players: Players;
  /** Tells everybody how full the jar of the family is. Call `look` after the commit. */
  familyNews: FamilyNews;
  families: Families;
  outbox: Outbox;
  accounts: Accounts;
  /** The yes of a parent for a child: the second letter, and taking it back. */
  consents: Consents;
  farewell: Farewell;
  /** Other areas register here what they store about a player: `exporter.exporters.set('friends', ...)`. */
  exporter: Export;
  sync: Sync;
  guestImport: GuestImport;
  stores: ReadonlyMap<StoreProvider, StoreVerifier>;
  orders: Orders;
  settlement: Settlement;
  assets: Assets;
  atlas: AtlasCache;
  /** Public places where nobody waits, written down with `game quiet`. */
  quiet: Quiet;
  jobs: JobRunner;
  /** Encrypted columns, so that a new data key reaches all of them. */
  sealedColumns: SealedColumn[];
  approvals: Approvals;
  friends: Friends;
  gifts: Gifts;
  trades: Trades;
  /** Questions that wait for this grown-up: as many as `GET /v1/approvals` shows. */
  pendingApprovals: (session: PlayerSession) => Promise<number>;
  /** May these two families sit at one table? The same family, or a friendship between them. */
  familiesMayMeet: (familyA: string, familyB: string) => Promise<boolean>;
  /** Phones that are listening right now, in this process. */
  lines: Lines;
  /** The tables at which they sit, in this process. */
  parties: Parties;
  /** Who did what in the operations console. */
  audit: AuditLog;
  /** The people behind it. `staff.guard` stands behind `access` of all its routes. */
  staff: Staff;
  /** What they can do for one family. */
  support: Support;
  /** How everybody together is doing. */
  numbers: AdminNumbers;
}

export function createServices(
  config: ServerConfig,
  db: Db,
  adapters: Adapters,
  clock: ServerClock,
  log: Base['log'],
): Services {
  const base: Base = {
    config,
    db,
    clock,
    log,
    vault: new Vault(config.keys.data),
    lookup: new Lookup(config.keys.lookup),
  };
  const limiter = new Limiter(clock, config.limitScale);
  const attempts = new Attempts(db, clock, config.limitScale);
  const background = new Background((error) => log.error({ err: error }, 'background work failed'));
  const notices = new Notices(db);
  const live = new LiveStore(base, notices);
  const passwords = new Passwords(config.keys.peppers, config.scrypt);
  const devices = new Devices(base, adapters.integrity, limiter);
  const sessions = new Sessions(base, notices);
  const players = new Players(base, live, notices);
  const familyNews = new FamilyNews(base, players, live, background);
  const families = new Families(base, players, familyNews, notices);
  const outbox = new Outbox(base, adapters.mailer);
  const accounts = new Accounts({
    base,
    passwords,
    attempts,
    background,
    devices,
    sessions,
    players,
    familyNews,
    families,
    outbox,
    notices,
  });
  const consents = new Consents(base, accounts, outbox, (t, kid) => farewell.eraseMember(t, kid));
  const farewell: Farewell = new Farewell(base, accounts, consents, familyNews, families, sessions, notices, outbox);
  const exporter = new Export(base, accounts, families, sessions);
  const stores = new Map(adapters.stores.map((s) => [s.provider, s]));
  const settlement = new Settlement(base, live, players, background, stores);
  const orders = new Orders(base, live, players, families, settlement, stores);
  const approvals = new Approvals(base, accounts, families, outbox, notices);
  const friends = new Friends(base, players, families, approvals, attempts, notices);
  const audit = new AuditLog(base);
  const trades = new Trades(base, live, players, friends, approvals, notices);
  const pauses = new Pauses({
    base,
    players,
    accounts,
    families,
    sessions,
    approvals,
    trades,
    audit,
    notices,
    outbox,
  });
  const quiet = new Quiet(base);
  const familiesMayMeet: Services['familiesMayMeet'] = (a, b) => friends.familiesMayMeet(a, b);
  const isOurWord = ourWords(() => live.content);
  const lines = new Lines({ base, sessions, notices, limiter, background, isOurWord });
  const table = { base, lines, players, live, attempts, limiter, background, mayMeet: familiesMayMeet };

  return {
    base,
    limiter,
    attempts,
    background,
    notices,
    live,
    oldApps: new OldApps(base, live),
    passwords,
    devices,
    sessions,
    players,
    familyNews,
    families,
    outbox,
    accounts,
    consents,
    farewell,
    exporter,
    stores,
    settlement,
    orders,
    sync: new Sync(base, players, live, families),
    guestImport: new GuestImport(base, players, live, familyNews),
    assets: new Assets(base),
    atlas: new AtlasCache(base, adapters.atlas, quiet),
    quiet,
    jobs: new JobRunner(base),
    sealedColumns: [...SEALED_COLUMNS],
    audit,
    staff: new Staff({ base, attempts, background, audit }),
    support: new Support({ base, live, players, settlement, audit, pauses, limiter }),
    numbers: new AdminNumbers(base, live),
    approvals,
    friends,
    gifts: new Gifts(base, live, players, friends, notices),
    trades,
    pendingApprovals: async (session) => (await approvals.open(session)).length,
    familiesMayMeet,
    lines,
    parties: new Parties(table),
  };
}
