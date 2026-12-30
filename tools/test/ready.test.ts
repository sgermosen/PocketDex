/** tools/release/ready.mjs: a wrong key has to be found in the first minute, and no answer may show what is in it. */
import { execFileSync, spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { missing } from '../release/ready.mjs';

const folder = mkdtempSync(join(tmpdir(), 'game-ready-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));
// every question starts Java once
vi.setConfig({ testTimeout: 60_000 });
const hasJava = spawnSync('keytool', ['-help']).error === undefined;

const models = generateKeyPairSync('ed25519');
const pem = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  .privateKey.export({ type: 'pkcs8', format: 'pem' })
  .toString();
const PASSWORD = 'dragon-soup-17';
const keystore = join(folder, 'upload.keystore');
if (hasJava)
  execFileSync(
    'keytool',
    // prettier-ignore
    [
      '-genkeypair',
      '-keystore',
      keystore,
      '-storetype',
      'PKCS12',
      '-storepass',
      PASSWORD,
      '-alias',
      'upload',
      '-keyalg',
      'EC',
      '-dname',
      'CN=Test',
    ],
    { stdio: 'ignore' },
  );

const brand = {
  website: 'https://play.our-game.test',
  supportEmail: 'hello@our-game.test',
  ios: { bundleId: 'test.our.game' },
  android: { package: 'test.our.game' },
};
/** The way people copy: files end with a line break, single words do not. */
const everything = {
  API_URL: 'https://play.our-game.test',
  GOOGLE_CLOUD_PROJECT: '123456789012',
  ASSET_PUBLIC_KEY: models.publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('base64'),
  ASSET_SIGNING_KEY: `${models.privateKey.export({ format: 'der', type: 'pkcs8' }).subarray(-32).toString('base64')}\n`,
  OPERATOR_ENV: 'OPERATOR_NAME=Rehearsal\n',
  ANDROID_KEYSTORE_BASE64: hasJava ? `${readFileSync(keystore, 'base64')}\n` : 'AAAA',
  ANDROID_KEYSTORE_PASSWORD: PASSWORD,
  ANDROID_KEY_ALIAS: 'upload',
  ANDROID_KEY_PASSWORD: PASSWORD,
  PLAY_SERVICE_ACCOUNT: `${JSON.stringify({ client_email: 'send@our-game.test', token_uri: 'https://google.test', private_key: pem })}\n`,
  APPLE_TEAM_ID: 'ABCDE12345',
  APP_STORE_KEY_ID: 'KEY1234567',
  APP_STORE_ISSUER_ID: '00000000-0000-4000-8000-000000000000',
  APP_STORE_PRIVATE_KEY: pem,
};
const ask = (change: Record<string, string> = {}, options = {}) =>
  missing({ ...everything, ...change }, { track: 'alpha', brand, ...options });

describe('before anything is built for a store', () => {
  it('is content with keys the way people paste them', () => {
    expect(ask()).toEqual([]);
  });

  it('names everything at once when nothing is there, and only what this store needs', () => {
    const names = (options: object) => missing({}, { brand, ...options }).map((fault) => fault.split(' ')[0]);
    expect(names({ track: 'alpha' }).sort()).toEqual(Object.keys(everything).sort());
    expect(names({ platforms: 'ios' })).not.toContain('ANDROID_KEYSTORE_BASE64');
    expect(names({ platforms: 'android' })).not.toContain('APPLE_TEAM_ID');
    // the own team may see drafts of the legal texts
    expect(names({ track: 'internal' })).not.toContain('OPERATOR_ENV');
  });

  it.each([
    ['a line break behind a password', 'ANDROID_KEYSTORE_PASSWORD', `${PASSWORD}\n`, 'line break'],
    ['a line break behind a public key', 'ASSET_PUBLIC_KEY', `${everything.ASSET_PUBLIC_KEY}\n`, 'line break'],
    [
      'the whole line of the file',
      'ASSET_SIGNING_KEY',
      `ASSET_SIGNING_KEY=${everything.ASSET_SIGNING_KEY}`,
      'own name',
    ],
    ['the name of the project', 'GOOGLE_CLOUD_PROJECT', 'our-game', 'number'],
    ['the server of the example', 'API_URL', 'https://play.example.com', 'your own server'],
    ['a key without its first line', 'APP_STORE_PRIVATE_KEY', pem.split('\n').slice(1).join('\n'), 'whole .p8 file'],
    ['half of a file', 'PLAY_SERVICE_ACCOUNT', everything.PLAY_SERVICE_ACCOUNT.slice(0, 60), 'whole .json file'],
    ['the empty form', 'OPERATOR_ENV', 'OPERATOR_NAME=\nPRIVACY_EMAIL=\n', 'filled in'],
  ])('notices %s, and never shows it', (_, name, value, words) => {
    const faults = ask({ [name]: value });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(new RegExp(`^${name} .*${words}`));
    expect(faults[0]).not.toContain(value.trim());
  });

  it('notices two keys for models that do not belong together', () => {
    const other = generateKeyPairSync('ed25519').publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
    expect(ask({ ASSET_PUBLIC_KEY: other.toString('base64') })).toEqual([expect.stringContaining('are not a pair')]);
  });

  it.runIf(hasJava)('opens the upload key with its password', () => {
    for (const [name, value] of [
      ['ANDROID_KEYSTORE_PASSWORD', 'something-else'],
      ['ANDROID_KEY_ALIAS', 'download'],
    ] as const)
      expect(ask({ [name]: value })).toEqual([expect.stringContaining('ANDROID_KEYSTORE_BASE64 does not open')]);
  });

  it('notices what is still the example in brand.json, for the store that it is sent to', () => {
    const example = JSON.parse(readFileSync(new URL('../../brand.json', import.meta.url), 'utf8'));
    const half = { ...brand, ios: { bundleId: 'com.example.game' } };
    expect(ask({}, { brand: { ...example, website: 'https://example.com' } }).join()).toContain('website');
    expect(ask({}, { brand: half })).toEqual(['brand.json still has the example in ios.bundleId (section 4)']);
    expect(ask({}, { brand: half, platforms: 'android' })).toEqual([]);
  });
});

it('gets every secret and variable that it asks for, in all three jobs of the workflow', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/release.yml', import.meta.url), 'utf8');
  for (const name of Object.keys(everything))
    expect(workflow).toMatch(new RegExp(`^ {10}${name}: \\$\\{\\{ (?:vars|secrets)\\.${name} \\}\\}$`, 'm'));
  expect(workflow.match(/node tools\/release\/ready\.mjs/g)).toHaveLength(3);
  expect(workflow.match(/^ {8}env: \*everything$/gm)).toHaveLength(2);
});
