import { createHash, createHmac } from 'node:crypto';
import { DEV_INTEGRITY_KEY } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { IntegrityOptions, IntegrityTools } from '../../src/integrity/index.ts';
import {
  createDevProof,
  createIntegrityVerifier,
  createPlayIntegrity,
  GoogleApiError,
} from '../../src/integrity/index.ts';
import { FakeGoogle, serviceAccount } from './fake-google.ts';

const PACKAGE = 'org.example.walk';
const CERTIFICATE = 'ab'.repeat(32);
const HASH = 'request-hash';
let google: FakeGoogle;
beforeEach(() => {
  google = new FakeGoogle();
});

/** A token that Google decodes to a perfect verdict, with changes. */
const verdict = (change: (payload: ReturnType<typeof perfect>) => void = () => {}): void => {
  const payload = perfect();
  change(payload);
  google.answer = () => Response.json({ tokenPayloadExternal: payload });
};
const perfect = () => ({
  requestDetails: { requestPackageName: PACKAGE, requestHash: HASH, timestampMillis: String(google.now - 2_000) },
  appIntegrity: {
    appRecognitionVerdict: 'PLAY_RECOGNIZED',
    packageName: PACKAGE,
    certificateSha256Digest: [Buffer.from(CERTIFICATE, 'hex').toString('base64url')],
    versionCode: '42',
  },
  deviceIntegrity: { deviceRecognitionVerdict: ['MEETS_BASIC_INTEGRITY', 'MEETS_DEVICE_INTEGRITY'] },
  accountDetails: { appLicensingVerdict: 'LICENSED' },
  testingDetails: { isTestingResponse: false },
});
const play = (more = {}) =>
  createPlayIntegrity({
    packageName: PACKAGE,
    certificates: [CERTIFICATE],
    serviceAccount,
    fetch: google.fetch,
    now: () => google.now,
    ...more,
  });

describe('Play Integrity', () => {
  it('accepts our own app on a genuine device', async () => {
    verdict();
    expect(await play().check('token', [HASH])).toEqual({ ok: true });
    expect(google.calls).toEqual([
      {
        method: 'POST',
        url: `https://playintegrity.googleapis.com/v1/${PACKAGE}:decodeIntegrityToken`,
        body: { integrityToken: 'token' },
      },
    ]);
    const [claims] = google.statements;
    expect(claims).toMatchObject({
      iss: serviceAccount.clientEmail,
      aud: serviceAccount.tokenUri,
      scope: 'https://www.googleapis.com/auth/playintegrity',
      iat: google.now / 1000,
      exp: google.now / 1000 + 3600,
    });
  });

  it('reads fingerprints in the form of the Play Console too', async () => {
    verdict();
    const colons = CERTIFICATE.toUpperCase().replace(/..(?!$)/g, '$&:');
    expect((await play({ certificates: ['cd'.repeat(32), colons] }).check('t', [HASH])).ok).toBe(true);
  });

  const refusals: Array<[what: string, reason: string, change: (p: ReturnType<typeof perfect>) => void]> = [
    ['another request', 'token was made for another request', (p) => (p.requestDetails.requestHash = 'other')],
    ['no request hash', 'token was made for another request', (p) => (p.requestDetails.requestHash = '')],
    ['another app', 'token was made for another app', (p) => (p.requestDetails.requestPackageName = 'org.other')],
    ['an old token', 'token is too old', (p) => (p.requestDetails.timestampMillis = String(google.now - 6 * 60_000))],
    [
      'a token from the future',
      'token is too old',
      (p) => (p.requestDetails.timestampMillis = String(google.now + 120_000)),
    ],
    ['a token without a time', 'token is too old', (p) => (p.requestDetails.timestampMillis = 'soon')],
    [
      'a changed app',
      'app is UNRECOGNIZED_VERSION',
      (p) => (p.appIntegrity.appRecognitionVerdict = 'UNRECOGNIZED_VERSION'),
    ],
    ['another package', 'app has another package name', (p) => (p.appIntegrity.packageName = 'org.other')],
    [
      'another signature',
      'app is signed with another certificate',
      (p) => (p.appIntegrity.certificateSha256Digest = ['cd'.repeat(32)]),
    ],
    [
      'two signatures',
      'app is signed with another certificate',
      (p) => p.appIntegrity.certificateSha256Digest.push('cd'.repeat(32)),
    ],
    ['no signature', 'app is signed with another certificate', (p) => (p.appIntegrity.certificateSha256Digest = [])],
    [
      'an emulator',
      'device does not reach MEETS_DEVICE_INTEGRITY',
      (p) => (p.deviceIntegrity.deviceRecognitionVerdict = ['MEETS_VIRTUAL_INTEGRITY']),
    ],
    [
      'an unlocked device',
      'device does not reach MEETS_DEVICE_INTEGRITY',
      (p) => (p.deviceIntegrity.deviceRecognitionVerdict = []),
    ],
    ['a copied app', 'licence is UNLICENSED', (p) => (p.accountDetails.appLicensingVerdict = 'UNLICENSED')],
    ['a canned test answer', 'token holds a test answer', (p) => (p.testingDetails.isTestingResponse = true)],
  ];
  it.each(refusals)('refuses %s', async (_, reason, change) => {
    verdict(change);
    expect(await play().check('token', [HASH])).toEqual({ ok: false, reason });
  });

  it('can be more or less strict', async () => {
    verdict((p) => (p.accountDetails.appLicensingVerdict = 'UNLICENSED'));
    expect((await play({ requireLicence: false }).check('t', [HASH])).ok).toBe(true);
    verdict();
    expect((await play({ device: 'MEETS_STRONG_INTEGRITY' }).check('t', [HASH])).ok).toBe(false);
    verdict((p) => (p.testingDetails.isTestingResponse = true));
    expect((await play({ allowTestAnswers: true }).check('t', [HASH])).ok).toBe(true);
  });

  it('says no to tokens that Google cannot read', async () => {
    google.answer = () => Response.json({ error: { message: 'Integrity token cannot be decrypted' } }, { status: 400 });
    expect(await play().check('rubbish', [HASH])).toEqual({ ok: false, reason: 'Google cannot read the token (400)' });
    google.answer = () => Response.json({});
    expect(await play().check('rubbish', [HASH])).toEqual({ ok: false, reason: 'Google sent no verdict' });
  });
});

describe('the access to Google', () => {
  it('uses one access token for an hour, also when many ask at once', async () => {
    verdict();
    const checker = play();
    await Promise.all([1, 2, 3].map(() => checker.check('t', [HASH])));
    google.now += 54 * 60_000;
    verdict();
    await checker.check('t', [HASH]);
    expect(google.statements).toHaveLength(1);
    google.now += 2 * 60_000;
    verdict();
    await checker.check('t', [HASH]);
    expect(google.statements).toHaveLength(2);
  });

  it('gets a new token when the old one was withdrawn, but only once', async () => {
    verdict();
    const checker = play();
    await checker.check('t', [HASH]);
    google.withdrawn.add('token-1');
    expect((await checker.check('t', [HASH])).ok).toBe(true);
    for (let i = 2; i < 9; i++) google.withdrawn.add(`token-${i}`);
    await expect(checker.check('t', [HASH])).rejects.toBeInstanceOf(GoogleApiError);
    expect(google.statements).toHaveLength(3);
  });

  it('is an error, not a no, when Google is not reachable or refuses the account', async () => {
    const broken = [
      () => new Response('try later', { status: 503 }),
      () => new Response('slow down', { status: 429 }),
      () => new Response('<html>'),
      () => Response.json({ error: { message: 'API is not enabled' } }, { status: 403 }),
      () => Promise.reject(new TypeError('fetch failed')),
    ];
    for (const answer of broken) {
      google.answer = answer;
      await expect(play().check('t', [HASH])).rejects.toBeInstanceOf(GoogleApiError);
    }
    google.tokenAnswer = () => Response.json({ error: 'invalid_grant' }, { status: 400 });
    await expect(play().check('t', [HASH])).rejects.toThrow('Google refused the service account: invalid_grant');
  });
});

describe('the development proof', () => {
  const hash = createHash('sha256').update('POST /v1/sync').digest();

  it('is the code that app and tests make with the public development key', () => {
    const proof = createDevProof({ mode: 'dev', devKey: DEV_INTEGRITY_KEY });
    const mac = createHmac('sha256', DEV_INTEGRITY_KEY).update(hash).digest('base64url');
    expect(proof.make(hash)).toBe(mac);
    expect(proof.check(mac, hash)).toBe(true);
    expect(proof.check(mac, Buffer.alloc(32))).toBe(false);
    expect(createDevProof({ mode: 'dev', devKey: 'another key' }).check(mac, hash)).toBe(false);
    for (const wrong of ['', 'AAAA', `${mac}AA`]) expect(proof.check(wrong, hash)).toBe(false);
  });

  it('cannot be created outside of development', () => {
    for (const mode of ['monitor', 'enforce'] as const) {
      expect(() => createDevProof({ mode, devKey: DEV_INTEGRITY_KEY })).toThrow('INTEGRITY_MODE=dev');
    }
    expect(() => createDevProof({ mode: 'dev', devKey: '' })).toThrow('empty');
  });
});

describe('the verifier of the server', () => {
  const hash = createHash('sha256').update('POST /v1/trades').digest();
  const said: string[] = [];
  const create = (options: Partial<IntegrityOptions> = {}, tools: IntegrityTools = {}) =>
    createIntegrityVerifier(
      { integrity: { mode: 'enforce', devKey: DEV_INTEGRITY_KEY }, ...options },
      {
        fetch: google.fetch,
        now: () => google.now,
        refused: (what, reason) => said.push(`${what}: ${reason}`),
        ...tools,
      },
    );
  const android = { google: { packageName: PACKAGE, certificates: [CERTIFICATE], serviceAccount } };
  beforeEach(() => said.splice(0));

  it('never accepts development proofs outside of development', async () => {
    const proof = createDevProof({ mode: 'dev', devKey: DEV_INTEGRITY_KEY });
    const request = { kind: 'dev', mac: proof.make(hash) } as const;
    const registration = {
      deviceId: 'd',
      platform: 'web',
      challenge: 'c',
      token: proof.makeForChallenge('c'),
    } as const;
    for (const mode of ['monitor', 'enforce'] as const) {
      const verifier = create({ integrity: { mode, devKey: DEV_INTEGRITY_KEY } });
      expect(await verifier.check(request, hash, { platform: 'web' })).toEqual({
        ok: false,
        reason: 'development proofs are switched off',
      });
      expect(await verifier.register(registration)).toEqual({ trust: 'basic' });
    }
    const dev = create({ integrity: { mode: 'dev', devKey: DEV_INTEGRITY_KEY } });
    expect(await dev.check(request, hash, { platform: 'web' })).toEqual({ ok: true });
    expect(await dev.register(registration)).toEqual({ trust: 'verified' });
    expect(await dev.register({ ...registration, challenge: 'another' })).toEqual({ trust: 'basic' });
  });

  it('asks Google for Android devices', async () => {
    const verifier = create(android);
    verdict((p) => (p.requestDetails.requestHash = 'the-challenge'));
    const input = { deviceId: 'd', platform: 'android', token: 'token', challenge: 'the-challenge' } as const;
    expect(await verifier.register(input)).toEqual({ trust: 'verified' });
    expect(await verifier.register({ ...input, challenge: 'another' })).toEqual({ trust: 'basic' });
    expect(said).toEqual(['register: token was made for another request']);

    verdict((p) => (p.requestDetails.requestHash = hash.toString('base64url')));
    const proof = { kind: 'playintegrity', token: 'token' } as const;
    expect(await verifier.check(proof, hash, { platform: 'android' })).toEqual({ ok: true });
    expect((await verifier.check(proof, Buffer.alloc(32), { platform: 'android' })).ok).toBe(false);
  });

  it('gives basic trust when a check is not configured or the device sends nothing', async () => {
    const verifier = create();
    const input = { deviceId: 'd', challenge: 'c' };
    expect(await verifier.register({ ...input, platform: 'android', token: 't' })).toEqual({ trust: 'basic' });
    expect(await verifier.register({ ...input, platform: 'ios', keyId: 'k', attestation: 'a' })).toEqual({
      trust: 'basic',
    });
    expect(await verifier.register({ ...input, platform: 'web' })).toEqual({ trust: 'basic' });
    const proofs = [
      { kind: 'playintegrity', token: 't' },
      { kind: 'appattest', keyId: 'k', assertion: 'a' },
    ] as const;
    for (const proof of proofs) expect((await verifier.check(proof, hash, { platform: 'ios' })).ok).toBe(false);
    expect(said).toHaveLength(5);
  });

  it('needs a registered key before it looks at an assertion', async () => {
    const verifier = create({ apple: { teamId: 'ABCDE12345', bundleId: PACKAGE, attestEnvironment: 'production' } });
    const proof = { kind: 'appattest', keyId: 'k', assertion: 'a' } as const;
    expect(await verifier.check(proof, hash, { platform: 'ios' })).toEqual({
      ok: false,
      reason: 'device has not registered a key',
    });
    const answer = await verifier.register({
      deviceId: 'd',
      challenge: 'c',
      platform: 'ios',
      keyId: 'k',
      attestation: 'rubbish',
    });
    expect(answer).toEqual({ trust: 'basic' });
  });

  it('does not turn a problem at Google into a refusal', async () => {
    google.answer = () => new Response('', { status: 503 });
    const input = { deviceId: 'd', platform: 'android', token: 'token', challenge: 'c' } as const;
    await expect(create(android).register(input)).rejects.toBeInstanceOf(GoogleApiError);
  });
});
