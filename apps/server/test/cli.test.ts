import { createPublicKey, verify } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AdminRole } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readKey, signed } from '../../../packages/creature-factory/src/node/signing.ts';
import type { Setting } from '../src/cli/command.ts';
import { UsageError } from '../src/cli/command.ts';
import { addOwner, readEmail } from '../src/cli/create-admin.ts';
import { runCli } from '../src/cli/index.ts';
import { freshKeys } from '../src/cli/keys.ts';
import { findMismatches } from '../src/cli/reconcile.ts';
import { DEMO_EMAIL, seedDemo } from '../src/cli/seed-demo.ts';
import { loadConfig } from '../src/config.ts';
import { openDb } from '../src/db/index.ts';
import type { World } from './support/world.ts';
import { START, startWorld } from './support/world.ts';

const HOUR = 3_600_000;

function terminal(env?: Record<string, string>): Setting & { out: string; err: string } {
  const t = {
    out: '',
    err: '',
    config: () => {
      if (!env) throw new Error('This command must not need any settings');
      return loadConfig(env);
    },
    say: (text: string) => void (t.out += `${text}\n`),
    complain: (text: string) => void (t.err += `${text}\n`),
  };
  return t;
}

describe('the command line', () => {
  it('lists its commands and refuses unknown ones', async () => {
    const good = terminal();
    expect(await runCli([], good)).toBe(0);
    for (const name of [
      'keys',
      'migrate',
      'reconcile',
      'create-admin',
      'second-letter',
      'consent-proof',
      'maps',
      'seed-demo',
    ])
      expect(good.out).toContain(name);
    const bad = terminal();
    expect(await runCli(['drop-everything'], bad)).toBe(2);
    expect(bad.err).toContain('There is no command "drop-everything"');
    expect(bad.out).toBe('');
  });

  it('keys prints secrets that a production server accepts, new ones every time', async () => {
    const t = terminal();
    expect(await runCli(['keys'], t)).toBe(0);
    const lines = t.out.split('\n').filter((l) => l && !l.startsWith('#'));
    const printed = Object.fromEntries(lines.map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    const load = (env: Record<string, string>) => {
      try {
        loadConfig({ APP_ENV: 'production', ...env });
      } catch (error) {
        return (error as Error).message;
      }
      return '';
    };
    expect(load({})).toMatch(/DATA_KEYS[\s\S]*LOOKUP_KEY[\s\S]*PASSWORD_PEPPERS/);
    expect(load(printed)).not.toMatch(/DATA_KEYS|LOOKUP_KEY|PASSWORD_PEPPERS/);
    const again = freshKeys();
    for (const [name, value] of Object.entries(again)) expect(printed[name]).not.toBe(value);
    expect(new Set(Object.values(again)).size).toBe(5);
  });

  it('keys prints a pair: the asset build signs with one half, the app checks with the 32 bytes of the other', () => {
    const { ASSET_SIGNING_KEY, ASSET_PUBLIC_KEY } = freshKeys();
    const { payload, signature } = signed('a list of files', readKey(ASSET_SIGNING_KEY));
    const raw = Buffer.from(ASSET_PUBLIC_KEY, 'base64');
    expect(raw).toHaveLength(32);
    const known = createPublicKey({ key: { kty: 'OKP', crv: 'Ed25519', x: raw.toString('base64url') }, format: 'jwk' });
    expect(verify(null, Buffer.from(payload), known, Buffer.from(signature, 'base64'))).toBe(true);
  });

  it('works on the database of this machine from start to end', { timeout: 90_000 }, async () => {
    const folder = mkdtempSync(join(tmpdir(), 'game-cli-'));
    const env = { APP_ENV: 'development', DATA_DIR: folder, ADMIN_DIR: join(folder, 'none') };
    const run = async (...argv: string[]) => {
      const t = terminal(env);
      return { code: await runCli(argv, t), out: t.out, err: t.err };
    };
    try {
      expect(await run('reconcile')).toMatchObject({ code: 1, err: expect.stringContaining('migrate') });
      expect(await run('migrate')).toMatchObject({ code: 0, out: expect.stringContaining('001_accounts.sql') });
      expect(await run('migrate')).toMatchObject({ code: 0, out: 'The database is up to date\n' });
      const demo = await run('seed-demo');
      expect(demo).toMatchObject({ code: 0, err: '' });
      expect(demo.out).toMatch(/demo@example\.com, password \S{16}\n[\s\S]*pairing code [A-Z0-9]{8}/);
      expect(await run('reconcile')).toEqual({ code: 0, out: '3 players checked, everything adds up\n', err: '' });
      // a parent of two children has answered our letter
      expect(await run('second-letter', DEMO_EMAIL)).toMatchObject({
        code: 0,
        out: expect.stringMatching(/^Letters: 2\./),
      });
      expect(await run('second-letter', 'nobody@example.com')).toMatchObject({ code: 1, out: '' });
      expect(await run('second-letter')).toMatchObject({ code: 2, err: expect.stringContaining('<email>') });
      // and says that they have never agreed: who is it about stands nowhere
      const proof = await run('consent-proof', DEMO_EMAIL);
      expect(proof).toMatchObject({ code: 0, err: '' });
      expect(proof.out).toMatch(
        /^(Text \d{4}-\d\d-\d\d: yes on \d{4}-\d\d-\d\d, stands until today\n){2}\nDays are in UTC/,
      );
      expect(await run('consent-proof', 'nobody@example.com')).toEqual({
        code: 0,
        out: expect.stringContaining('Nothing is known'),
        err: '',
      });
      expect(await run('consent-proof')).toMatchObject({ code: 2, err: expect.stringContaining('<email>') });

      const db = await openDb(loadConfig(env));
      const [kid] = await db.query<{ id: string }>("SELECT id FROM players WHERE role = 'kid' LIMIT 1");
      await db.query("UPDATE players SET state = jsonb_set(state, '{wallet,buttons}', '999999') WHERE id = $1", [
        kid!.id,
      ]);
      await db.close();
      const found = await run('reconcile');
      expect(found.code).toBe(1);
      expect(found.err).toMatch(new RegExp(`${kid!.id} {2}buttons: \\d+ in the ledger, 999999 owned`));
      expect(found.err).toContain('1 of 3 players do not add up');
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('seed-demo is refused in production', async () => {
    const production = loadConfig({ APP_ENV: 'development' });
    const t = { ...terminal(), config: () => ({ ...production, env: 'production' as const }) };
    let complaint = '';
    t.complain = (text) => void (complaint += text);
    expect(await runCli(['seed-demo'], t)).toBe(2);
    expect(complaint).toContain('no demo families in production');
  });
});

describe('create-admin', () => {
  it('wants exactly one address', async () => {
    expect(readEmail([' Me@Example.COM '])).toBe('me@example.com');
    for (const args of [[], ['nobody'], ['a@example.com', 'b@example.com']]) {
      expect(() => readEmail(args)).toThrow(UsageError);
      const t = terminal();
      expect(await runCli(['create-admin', ...args], t)).toBe(2);
      expect(t.err).toContain('Usage: create-admin <email>');
    }
  });

  it('asks the area of the console for an owner', async () => {
    const asked: unknown[] = [];
    const staff = {
      add: async (person: { email: string; role: AdminRole }, by: string) => {
        asked.push(person, by);
        return { oneTimePassword: 'once' };
      },
    };
    expect(await addOwner({ staff }, 'me@example.com')).toBe('once');
    expect(asked).toEqual([{ email: 'me@example.com', role: 'owner' }, 'command line']);
    expect(await addOwner({}, 'me@example.com')).toBeNull();
  });
});

describe('the demo family', () => {
  let world: World;
  const clock = {
    get at() {
      return world.clock.now();
    },
    set at(time: number) {
      world.clock.set(time);
    },
  };
  beforeAll(async () => {
    world = await startWorld();
  });
  afterAll(() => world.close());

  it.each([0, -480, 840])('can be visited like every other family (%i minutes from UTC)', async (tz) => {
    const until = START + 5 * HOUR;
    const demo = await seedDemo(world.services, clock, { until, tz });
    expect(world.clock.now()).toBe(until);
    expect(world.mails).toEqual([]);

    const phone = world.phone();
    phone.session = await phone.ok('POST /v1/auth/login', {
      body: { email: DEMO_EMAIL, password: demo.password, deviceId: phone.deviceId, work: await phone.work() },
    });
    const { family, emailVerified } = await phone.ok('GET /v1/me');
    expect(emailVerified).toBe(true);
    expect(family.members.map((m) => m.role).sort()).toEqual(['adult', 'kid', 'kid']);
    for (const m of family.members) expect(m.level).toBeGreaterThan(3);
    const { state } = await phone.ok('GET /v1/player');
    expect(Object.keys(state.creatures).length).toBeGreaterThan(10);
    expect(state.team).toHaveLength(3);
    expect(state.outing).toBeNull();

    const report = await phone.ok('GET /v1/family/report', { query: { days: '6' } });
    for (const { days } of report.members) {
      expect(days.filter((d) => d.meters > 500 && d.minutes >= 10 && d.purified > 0)).toHaveLength(4);
      expect(days.at(-1)).toMatchObject({ meters: 0 });
    }

    const kid = world.phone();
    kid.session = await kid.ok('POST /v1/auth/pair', {
      body: { code: demo.children[0]!.pairCode, deviceId: kid.deviceId },
    });
    expect((await kid.ok('GET /v1/me')).me.nickname).toBe(demo.children[0]!.nickname);
    expect(await findMismatches(world.db)).toEqual({ players: 3, mismatches: [] });
  });

  it('replaces only the old demo family', async () => {
    const parent = await world.parent();
    await seedDemo(world.services, clock, { until: world.clock.now() + HOUR, tz: 60 });
    expect(await world.db.query('SELECT count(*) AS n FROM families')).toEqual([{ n: 2 }]);
    expect((await parent.ok('GET /v1/me')).family.members).toHaveLength(1);
  });
});
