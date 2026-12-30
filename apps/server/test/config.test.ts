/** The server starts on a laptop with nothing at all, and nowhere else with anything less than a real configuration. */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEnv } from 'node:util';
import { describe, expect, it } from 'vitest';
import type { ConfigError } from '../src/config.ts';
import { EXAMPLE_SECRETS, loadConfig, projectRoot } from '../src/config.ts';
import { createStoreVerifiers } from '../src/store/index.ts';

const key = () => randomBytes(32).toString('base64');
const PEM = '-----BEGIN PRIVATE KEY-----\nMIGHAgEAMBMG\n-----END PRIVATE KEY-----';
const ACCOUNT = JSON.stringify({ client_email: 'game@example.iam.gserviceaccount.com', private_key: PEM });

const production = (): Record<string, string> => ({
  APP_ENV: 'production',
  PUBLIC_URL: 'https://play.example.com/',
  ADMIN_ORIGIN: 'https://play.example.com',
  DATABASE_URL: 'postgres://game@db/game',
  DATA_KEYS: `d1:${key()}`,
  LOOKUP_KEY: key(),
  PASSWORD_PEPPERS: `p1:${key()}`,
  INTEGRITY_MODE: 'enforce',
  STORE_PROVIDERS: 'apple,google',
  APPLE_TEAM_ID: 'ABCDE12345',
  APPLE_BUNDLE_ID: 'org.example.game',
  APPLE_APP_ID: '1234567890',
  APPLE_API_ISSUER_ID: '00000000-0000-0000-0000-000000000000',
  APPLE_API_KEY_ID: 'ABC1234567',
  APPLE_API_PRIVATE_KEY: PEM,
  GOOGLE_PACKAGE_NAME: 'org.example.game',
  GOOGLE_CERT_SHA256: 'AA:BB:CC',
  GOOGLE_SERVICE_ACCOUNT: ACCOUNT,
  GOOGLE_PUBSUB_AUDIENCE: 'https://play.example.com',
  GOOGLE_PUBSUB_ACCOUNT: 'play-push@example.iam.gserviceaccount.com',
  MAIL_PROVIDER: 'smtp',
  MAIL_FROM: 'Mirabrilla <hello@mirabrilla.test>',
  SMTP_URL: 'smtps://user%40example.com:p%2Fw@mail.example.com',
  OPERATOR_NAME: 'Ada Otter',
  OPERATOR_ADDRESS: 'Lantern Lane 5, 12345 Willowbrook',
  OPERATOR_PHONE: '+1 555 0100',
  PRIVACY_EMAIL: 'privacy@mirabrilla.test',
});

/** Reasons not to start with these settings. */
function problems(environment: Record<string, string | undefined>): string[] {
  try {
    loadConfig(environment);
    return [];
  } catch (error) {
    return (error as ConfigError).problems;
  }
}

describe('on a laptop', () => {
  it('nothing has to be configured', () => {
    const config = loadConfig({});
    expect(config).toMatchObject({
      env: 'development',
      local: true,
      port: 8787,
      publicUrl: 'http://localhost:8787',
      integrity: { mode: 'dev' },
      store: { providers: ['sandbox'] },
      emailVerification: 'optional',
      operator: null,
      trustProxy: 0,
    });
    expect(config.databaseUrl).toBeUndefined();
    expect(config.assetsDir).toBe(join(projectRoot(), 'build/assets'));
  });

  it('empty lines in .env mean "not set"', () => {
    expect(loadConfig({ PORT: '', DATABASE_URL: ' ', STORE_PROVIDERS: '' })).toMatchObject({
      port: 8787,
      store: { providers: ['sandbox'] },
    });
  });

  it('mistakes are named one by one', () => {
    expect(
      problems({ PORT: 'x', DATABASE_URL: 'mysql://x', INTEGRITY_MODE: 'off', TRUST_PROXY: 'a;b' }).map(
        (p) => p.split(':')[0],
      ),
    ).toEqual(['PORT', 'TRUST_PROXY', 'DATABASE_URL', 'INTEGRITY_MODE']);
    expect(problems({ DATA_KEYS: 'x:short' })).toEqual(['DATA_KEYS: key "x" must have 32 bytes']);
    expect(problems({ ATLAS_PROVIDER: 'overpass' })[0]).toContain('ATLAS_OVERPASS_URL');
    expect(problems({ STORE_PROVIDERS: 'apple' })[0]).toContain('APPLE_TEAM_ID');
  });

  it('the documented example starts too', () => {
    const text = readFileSync(join(projectRoot(), '.env.example'), 'utf8');
    const example = Object.fromEntries(
      [...text.matchAll(/^#?\s?([A-Z][A-Z0-9_]+)=(.*)$/gm)].map((m) => [m[1]!, m[2]!]),
    );
    const active = Object.fromEntries([...text.matchAll(/^([A-Z][A-Z0-9_]+)=(.*)$/gm)].map((m) => [m[1]!, m[2]!]));
    expect(problems(active)).toEqual([]);
    // every variable that the server reads is explained there
    const known = [
      ...readFileSync(join(projectRoot(), 'apps/server/src/config.ts'), 'utf8').matchAll(/^ {2}([A-Z][A-Z0-9_]+): /gm),
    ].map((m) => m[1]!);
    expect(known.length).toBeGreaterThan(35);
    for (const name of known) expect(example, name).toHaveProperty(name);
    for (const secret of EXAMPLE_SECRETS) expect(text).toContain(secret);
  });
});

describe('who runs the game', () => {
  const names = ['OPERATOR_NAME', 'OPERATOR_ADDRESS', 'OPERATOR_PHONE', 'PRIVACY_EMAIL'];
  const file = (address: string): string =>
    `OPERATOR_NAME=Ada Otter\nOPERATOR_ADDRESS=${address}\nOPERATOR_PHONE=+1 555 0100\nPRIVACY_EMAIL=privacy@mirabrilla.test\n`;

  it('is one line in the order of the letter, also with a # in the address', () => {
    expect(loadConfig(parseEnv(file('"Calle 5 #12, 68000 Oaxaca"'))).operator).toBe(
      'Ada Otter, Calle 5 #12, 68000 Oaxaca, +1 555 0100, privacy@mirabrilla.test',
    );
  });

  it.each(names)('is not told by halves: %s', (name) => {
    expect(loadConfig({ ...parseEnv(file('Lantern Lane 5')), [name]: '' }).operator).toBeNull();
  });

  it('cannot be anything else than one line and an address for letters', () => {
    expect(
      problems({ OPERATOR_NAME: 'Ada\nOtter', PRIVACY_EMAIL: 'write to Ada' }).map((p) => p.split(':')[0]),
    ).toEqual(['OPERATOR_NAME', 'PRIVACY_EMAIL']);
  });

  it('reaches the production server one by one, because MAIL_PROVIDER of the same file is a company', () => {
    const compose = readFileSync(join(projectRoot(), 'infra/compose.production.yml'), 'utf8');
    for (const name of names) expect(compose).toContain(`    ${name}: \${${name}:-}\n`);
    expect(compose).toContain(`    RECEIPT_YEARS: \${RECEIPT_YEARS:-10}\n`);
    expect(compose).toContain('    MAIL_PROVIDER: smtp\n');
    expect(compose).not.toMatch(/env_file:.*operator/);
  });

  it('is read before the settings of the stage, and only when the file is there', () => {
    const folder = mkdtempSync(join(tmpdir(), 'stack-'));
    try {
      cpSync(join(projectRoot(), 'infra/stack.sh'), join(folder, 'stack.sh'));
      writeFileSync(join(folder, 'docker'), '#!/bin/sh\necho "$@"\n', { mode: 0o755 });
      writeFileSync(join(folder, 'production.env'), '');
      const run = (): string =>
        execFileSync('sh', [join(folder, 'stack.sh'), 'production', 'ps'], {
          env: { PATH: `${folder}:${process.env.PATH}` },
          encoding: 'utf8',
        }).trim();
      expect(run()).toBe('compose --env-file production.env -f compose.production.yml ps');
      writeFileSync(join(folder, 'operator.env'), file('Lantern Lane 5'));
      expect(run()).toBe('compose --env-file operator.env --env-file production.env -f compose.production.yml ps');
    } finally {
      rmSync(folder, { recursive: true });
    }
  });
});

describe('the years that a bill is kept', () => {
  it('are ten, or as many as the tax law of this country wants', () => {
    expect(loadConfig({}).receiptYears).toBe(10);
    for (const years of [1, 6, 30]) expect(loadConfig({ RECEIPT_YEARS: `${years}` }).receiptYears).toBe(years);
  });

  it('are a whole number that a law could mean', () => {
    // 0 would delete every bill in the next night
    for (const wrong of ['0', '-1', '31', '7.5', 'ten'])
      expect(problems({ RECEIPT_YEARS: wrong })[0], wrong).toMatch(/^RECEIPT_YEARS: /);
  });
});

describe('in production', () => {
  it('starts with a complete configuration', () => {
    const config = loadConfig(production());
    expect(config).toMatchObject({
      local: false,
      publicUrl: 'https://play.example.com',
      origins: ['https://play.example.com'],
      emailVerification: 'required',
      workBits: 16,
      scrypt: { logN: 15, r: 8, p: 3 },
      google: { certificates: ['aabbcc'], serviceAccount: { privateKey: PEM } },
      mail: { smtp: { host: 'mail.example.com', port: 465, secure: true, user: 'user@example.com', password: 'p/w' } },
      operator: 'Ada Otter, Lantern Lane 5, 12345 Willowbrook, +1 555 0100, privacy@mirabrilla.test',
    });
    // what the stores need is asked for with everything else, not by the first of them in the middle of the start
    expect(createStoreVerifiers(config).map((store) => store.provider)).toEqual(['apple', 'google']);
  });

  it.each<[string, Record<string, string | undefined>, string]>([
    ['without data keys', { DATA_KEYS: undefined }, 'DATA_KEYS is missing'],
    ['without a look-up key', { LOOKUP_KEY: '' }, 'LOOKUP_KEY is missing'],
    ['without peppers', { PASSWORD_PEPPERS: undefined }, 'PASSWORD_PEPPERS is missing'],
    ['with the key of the example', { DATA_KEYS: EXAMPLE_SECRETS[0] }, 'DATA_KEYS is a development value'],
    ['with a key of zeros', { LOOKUP_KEY: Buffer.alloc(32).toString('base64') }, 'LOOKUP_KEY is too weak'],
    [
      'with an old key that is readable text',
      { DATA_KEYS: `d2:${key()},d1:${Buffer.from('my very own secret key, 32 bytes').toString('base64')}` },
      'DATA_KEYS is too weak',
    ],
    ['with development proofs', { INTEGRITY_MODE: 'dev' }, 'INTEGRITY_MODE must be enforce'],
    ['that only watches', { INTEGRITY_MODE: 'monitor' }, 'INTEGRITY_MODE must be enforce'],
    ['with the sandbox store', { STORE_PROVIDERS: 'apple,sandbox' }, 'STORE_PROVIDERS contains sandbox'],
    ['without a database', { DATABASE_URL: undefined }, 'DATABASE_URL is missing'],
    ['without https', { PUBLIC_URL: 'http://play.example.com' }, 'PUBLIC_URL must start with https://'],
    ['without a public address', { PUBLIC_URL: undefined }, 'PUBLIC_URL must start with https://'],
    [
      'with a console without https',
      { ADMIN_ORIGIN: 'http://localhost:5173' },
      'ADMIN_ORIGIN must start with https://',
    ],
    ['with the test harness', { HARNESS_ORIGINS: 'http://localhost:8081' }, 'HARNESS_ORIGINS is only for development'],
    ['without a mail server', { MAIL_PROVIDER: 'console' }, 'MAIL_PROVIDER must be smtp'],
    ['without a sender', { MAIL_FROM: undefined }, 'MAIL_FROM is still the example: no letter would arrive'],
    [
      'with the sender of the example',
      { MAIL_FROM: 'Mirabrilla <hello@example.com>' },
      'MAIL_FROM is still the example',
    ],
    ['without the name of the operator', { OPERATOR_NAME: undefined }, 'OPERATOR_NAME is missing'],
    ['without the address of the operator', { OPERATOR_ADDRESS: '' }, 'OPERATOR_ADDRESS is missing'],
    ['without the phone of the operator', { OPERATOR_PHONE: ' ' }, 'OPERATOR_PHONE is missing'],
    ['without a mailbox for privacy', { PRIVACY_EMAIL: undefined }, 'PRIVACY_EMAIL is missing'],
    ['with the mailbox of the example', { PRIVACY_EMAIL: 'privacy@example.com' }, 'PRIVACY_EMAIL is still an example'],
    ['with unconfirmed addresses', { EMAIL_VERIFICATION: 'optional' }, 'EMAIL_VERIFICATION must be required'],
    ['with limits for tests', { RATE_LIMIT_SCALE: '1000' }, 'RATE_LIMIT_SCALE is for tests'],
    ['without work for robots', { WORK_BITS: '1' }, 'WORK_BITS must be at least 12'],
    ['with the example app', { APPLE_BUNDLE_ID: 'com.example.game' }, 'APPLE_BUNDLE_ID is still the example'],
    ['without the certificate of the app', { GOOGLE_CERT_SHA256: '' }, 'GOOGLE_CERT_SHA256 is missing'],
    ['with test keys of Apple', { APPLE_ATTEST_ENV: 'development' }, 'APPLE_ATTEST_ENV must be production'],
    [
      'when it would not understand the messages of Google',
      { GOOGLE_PUBSUB_ACCOUNT: '' },
      'GOOGLE_PUBSUB_AUDIENCE or GOOGLE_PUBSUB_ACCOUNT is missing',
    ],
    [
      'without any app store',
      { APPLE_TEAM_ID: '', GOOGLE_SERVICE_ACCOUNT: '', STORE_PROVIDERS: 'apple' },
      'Neither APPLE_TEAM_ID nor GOOGLE_SERVICE_ACCOUNT',
    ],
  ])('refuses to start %s', (_, change, reason) => {
    expect(problems({ ...production(), ...change }).some((p) => p.startsWith(reason))).toBe(true);
  });

  it('says where to fill in who runs the game', () => {
    const [reason, ...others] = problems({ ...production(), OPERATOR_NAME: undefined });
    expect(others).toEqual([]);
    expect(reason).toMatch(/Fill in infra\/operator\.env: `node infra\/pages\.mjs` creates it$/);
  });

  it('asks for the number of the app at Apple when purchases of the real App Store have to be checked', () => {
    const nameless = { ...production(), APPLE_APP_ID: undefined };
    const reason = 'APPLE_APP_ID is missing: the number of the app in App Store Connect, General, App Information';
    expect(problems(nameless)).toEqual([reason]);
    expect(problems({ ...nameless, APPLE_APP_ID: '0' })).toEqual([reason]);
    expect(problems({ ...nameless, APP_ENV: 'staging' })).toEqual([reason]);
    expect(problems({ ...nameless, APPLE_STORE_ENVS: 'sandbox' })).toEqual([]);
    expect(problems({ ...nameless, STORE_PROVIDERS: 'google' })).toEqual([]);
  });

  it('needs the messages of Google only when it sells through Google Play', () => {
    const deaf = { ...production(), GOOGLE_PUBSUB_AUDIENCE: undefined, GOOGLE_PUBSUB_ACCOUNT: undefined };
    expect(problems(deaf)).toHaveLength(1);
    expect(problems({ ...deaf, STORE_PROVIDERS: 'apple' })).toEqual([]);
    expect(problems({ ...deaf, APP_ENV: 'staging' })).toEqual([]);
  });

  it.each(['APPLE_API_ISSUER_ID', 'APPLE_API_KEY_ID', 'APPLE_API_PRIVATE_KEY'])(
    'needs %s to ask Apple about refunds, but only when it sells through the App Store',
    (name) => {
      const silent = { ...production(), [name]: undefined };
      expect(problems(silent)).toEqual([expect.stringContaining('nobody could ask Apple which money went back')]);
      expect(problems({ ...silent, STORE_PROVIDERS: 'google' })).toEqual([]);
      expect(problems({ ...silent, APP_ENV: 'staging' })).toEqual([]);
    },
  );

  it('is what the image means when nobody says it', () => {
    expect(problems({ NODE_ENV: 'production' })).toEqual(problems({ APP_ENV: 'production' }));
    expect(loadConfig({ NODE_ENV: 'production', APP_ENV: 'test' }).env).toBe('test');
  });

  it('tells all reasons at once, and never the values', () => {
    const secret = Buffer.alloc(32, 7).toString('base64');
    const list = problems({ APP_ENV: 'production', DATA_KEYS: `d:${secret}` });
    expect(list.length).toBeGreaterThan(8);
    expect(list.join('\n')).not.toContain(secret);
  });
});

describe('in staging', () => {
  it('testers may buy in the sandbox, but the secrets are real', () => {
    const staging = {
      ...production(),
      APP_ENV: 'staging',
      STORE_PROVIDERS: 'sandbox',
      INTEGRITY_MODE: 'monitor',
      MAIL_PROVIDER: 'console',
    };
    expect(problems(staging)).toEqual([]);
    expect(problems({ ...staging, OPERATOR_NAME: undefined, PRIVACY_EMAIL: undefined })).toEqual([]);
    expect(problems({ ...staging, LOOKUP_KEY: undefined, INTEGRITY_MODE: 'dev' })).toHaveLength(2);
  });
});
