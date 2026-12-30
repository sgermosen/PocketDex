/**
 * A family may read everything that we store about it. Whoever adds a column to one of these tables shows it in
 * services/export.ts, or writes down here why not. What friends, gifts, trades and our support add has tests of its own.
 */
import { afterAll, beforeAll, expect, it } from 'vitest';
import { signal } from '../../src/services/signals.ts';
import { buy, buyer, pass } from '../shop/support.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

/** Where the file has another word than the database. */
const CALLED: Record<string, string> = {
  'accounts.email_enc': 'email',
  'accounts.verified_at': 'emailVerifiedAt',
  'accounts.verify_sent_at': 'confirmationSentAt',
  'accounts.terms_at': 'termsAcceptedAt',
  'families.name_enc': 'name',
  'families.cap_cents': 'monthlyCapCents',
  'families.next_cap_cents': 'nextMonthlyCapCents',
  'families.next_cap_at': 'nextMonthlyCapFrom',
  'players.id': 'playerId',
  'players.guard': 'clock',
  'consents.told_at': 'secondLetterAt',
  'devices.id': 'number',
  'devices.failures': 'failedProofs',
  'devices.attested_at': 'provedAt',
};

const LEFT_OUT: Record<string, string[]> = {
  'a password or a key': [
    ...['accounts.password_hash', 'sessions.token_hash', 'sessions.secret_enc'],
    ...['devices.key_id', 'devices.public_key', 'devices.counter', 'orders.receipt_enc'],
  ],
  'only finds the row, or says to whom it belongs': [
    ...['accounts.player_id', 'accounts.email_hash', 'players.family_id', 'orders.family_id'],
    ...['consents.player_id', 'player_days.player_id', 'sessions.device_id'],
    ...['ledger.id', 'ledger.player_id', 'signals.id', 'signals.player_id'],
  ],
  'a copy of what the saved game says': ['players.nickname', 'players.age_band', 'players.avatar', 'players.level'],
  'counts what phone and server have told each other': ['players.rev', 'players.live_version'],
  'stands in the part of the friends, or of our support': ['accounts.asked_on', 'players.risk_cleared_at'],
  'each player says it for themselves': ['players.paused_with_family'],
  'the same for everybody': ['signals.points', 'sessions.expires_at'],
  'empty as soon as somebody signs in': ['families.warned_at'],
  'nobody writes it any more': ['player_days.trades'],
};

it('shows a family every column that the database has about it', async () => {
  const parent = await buyer(world);
  const kid = await world.kid(parent);
  world.clock.advance(5 * 60_000);
  await kid.play({ type: 'outing.start', together: true }, { type: 'tick', activeMs: 60_000 });
  await buy(world, parent, pass(world).id, kid.id);
  await signal(world.db, kid.id, 'time', '4 hours in one', world.clock.now());
  await world.db.query('UPDATE players SET suspended = TRUE, paused_at = $2 WHERE id = $1', [
    kid.id,
    world.clock.now(),
  ]);

  type Row = Record<string, unknown>;
  const file = (await parent.ok('GET /v1/account/export')) as Record<'account' | 'family', Row> &
    Record<'orders' | 'devices', Row[]> & { players: Array<Row & Record<string, Row[]>> };
  const child = file.players.find(({ playerId }) => playerId === (kid.id as unknown))!;
  const parts: Record<string, Row | undefined> = {
    accounts: file.account,
    families: file.family,
    orders: file.orders[0],
    sessions: file.devices[0],
    players: child,
    consents: child.consents?.[0],
    devices: child.phones?.[0],
    player_days: child.days?.[0],
    ledger: child.ledger?.[0],
    signals: child.checks?.[0],
  };
  const columns = await world.db.query<{ part: string; name: string }>(
    `SELECT table_name AS part, column_name AS name FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = ANY($1) ORDER BY table_name, ordinal_position`,
    [Object.keys(parts)],
  );
  const leftOut = Object.values(LEFT_OUT).flat();
  const inOurWords = (name: string): string => name.replace(/_(.)/g, (_, letter: string) => letter.toUpperCase());
  const missing = columns
    .filter(({ part, name }) => {
      const words = [CALLED[`${part}.${name}`], name, inOurWords(name)];
      return !words.some((word) => word !== undefined && word in (parts[part] ?? {}));
    })
    .map(({ part, name }) => `${part}.${name}`);
  expect(missing.sort()).toEqual(leftOut.sort());
});
