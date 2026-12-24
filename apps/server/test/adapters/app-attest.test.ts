import { createHash, sign, X509Certificate } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { AppAttestOptions } from '../../src/integrity/apple.ts';
import { createAppAttest } from '../../src/integrity/apple.ts';
import { APP_ATTEST_ROOT, APP_ATTEST_ROOT_SHA256 } from '../../src/integrity/apple-root.ts';
import { decodeCbor } from '../../src/integrity/cbor.ts';
import type { CborInput, CertificateWishes, Identity } from './certificates.ts';
import { cbor, der, issue, octets, pem } from './certificates.ts';

const sha256 = (...parts: Array<Buffer | string>): Buffer => {
  const hash = createHash('sha256');
  for (const p of parts) hash.update(p);
  return hash.digest();
};
const YEAR = 365 * 24 * 60 * 60_000;
const NOW = Date.UTC(2026, 11, 24);
const NONCE = '1.2.840.113635.100.8.2';
const life = { notBefore: NOW - YEAR, notAfter: NOW + YEAR };

const root = issue({ ...life, name: 'Test Root', ca: true, curve: 'P-384' });
const intermediate = issue({ ...life, name: 'Test CA 1', ca: true, curve: 'P-384', issuer: root });
const strangerRoot = issue({ ...life, name: 'Test Root', ca: true, curve: 'P-384' });
const strangerCa = issue({ ...life, name: 'Test CA 1', ca: true, curve: 'P-384', issuer: strangerRoot });

const app = { teamId: 'ABCDE12345', bundleId: 'org.example.walk' };
const attest = (options: Partial<AppAttestOptions> = {}) =>
  createAppAttest({ ...app, environment: 'production', root: pem(root.certificate), now: () => NOW, ...options });

/** A phone's Secure Enclave and Apple's signing service in one. Everything can be bent for the tests. */
interface Bend {
  challenge?: string;
  appId?: string;
  aaguid?: string;
  counter?: number;
  credentialId?: Buffer;
  nonce?: Buffer | null;
  nonceForm?: (nonce: Buffer) => Buffer;
  leaf?: Partial<CertificateWishes>;
  chain?: (leaf: Buffer) => Buffer[];
  fmt?: string;
  authData?: (authData: Buffer) => Buffer;
}
const CHALLENGE = 'challenge-from-our-server';
const PRODUCTION = 'appattest\0\0\0\0\0\0\0';

function newPhone(bend: Bend = {}): { keyId: string; attestation: string; key: Identity } {
  const key = issue({ ...life, name: 'Test Key', ...(bend.leaf?.curve ? { curve: bend.leaf.curve } : {}) });
  const keyId = sha256(key.publicKey.export({ type: 'spki', format: 'der' }).subarray(-65));
  const id = bend.credentialId ?? keyId;
  const counter = Buffer.alloc(4);
  counter.writeUInt32BE(bend.counter ?? 0);
  const plain = Buffer.concat([
    sha256(bend.appId ?? `${app.teamId}.${app.bundleId}`),
    Buffer.from([0x40]),
    counter,
    Buffer.from(bend.aaguid ?? PRODUCTION),
    Buffer.from([0, id.length]),
    id,
    cbor({ kty: 2 }),
  ]);
  const authData = bend.authData?.(plain) ?? plain;
  const nonce = bend.nonce === undefined ? sha256(authData, sha256(bend.challenge ?? CHALLENGE)) : bend.nonce;
  const certificate = certify(key, nonce, bend);
  const statement: CborInput = {
    fmt: bend.fmt ?? 'apple-appattest',
    attStmt: {
      x5c: (bend.chain ?? ((leaf) => [leaf, intermediate.certificate]))(certificate),
      receipt: Buffer.from('receipt'),
    },
    authData,
  };
  return { keyId: keyId.toString('base64'), attestation: cbor(statement).toString('base64'), key };
}

/** Certificate for a key that exists already. */
function certify(key: Identity, nonce: Buffer | null, bend: Bend): Buffer {
  const value = nonce && (bend.nonceForm?.(nonce) ?? der(0x30, der(0xa1, octets(nonce))));
  return issue({
    ...life,
    name: 'Test Key',
    issuer: intermediate,
    extensions: value ? [{ oid: NONCE, value }] : [],
    ...bend.leaf,
    key,
  }).certificate;
}

const register = (bend: Bend = {}, options: Partial<AppAttestOptions> = {}, change = {}) => {
  const { keyId, attestation } = newPhone(bend);
  return attest(options).attestation({ keyId, attestation, challenge: CHALLENGE, ...change });
};

describe('App Attest: a new key', () => {
  it('is accepted when Apple vouches for it', () => {
    const { keyId, attestation, key } = newPhone();
    const answer = attest().attestation({ keyId, attestation, challenge: CHALLENGE });
    const publicKey = key.publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
    expect(answer).toEqual({ ok: true, key: { keyId, publicKey, counter: 0, environment: 'production' } });
  });

  it('may come from a development build only where that is allowed', () => {
    const bend = { aaguid: 'appattestdevelop' };
    expect(register(bend)).toEqual({ ok: false, reason: 'keys of development builds are not accepted' });
    expect(register(bend, { environment: 'development' })).toMatchObject({
      ok: true,
      key: { environment: 'development' },
    });
    expect(register({}, { environment: 'development' })).toMatchObject({
      ok: true,
      key: { environment: 'production' },
    });
  });

  it('may carry extra data behind the key, as newer systems send it', () => {
    const extra = cbor({ apple_validation_category_01: 4 });
    expect(register({ authData: (data) => Buffer.concat([data, extra]) }).ok).toBe(true);
  });

  const refusals: Array<[name: string, reason: string, bend: Bend, change?: object]> = [
    ['another challenge', 'statement was made for another challenge', { challenge: 'an old one' }],
    ['another app of the same team', 'statement was made for another app', { appId: 'ABCDE12345.org.example.other' }],
    ['another team', 'statement was made for another app', { appId: 'ZZZZZ99999.org.example.walk' }],
    ['a key that was used before', 'a new key must start at counter 0', { counter: 1 }],
    ['an unknown environment', 'unknown attestation environment', { aaguid: 'something-else--' }],
    ['another credential', 'credential id does not belong to the key', { credentialId: Buffer.alloc(32, 7) }],
    ['a different key id', 'key id does not belong to the key', {}, { keyId: Buffer.alloc(32, 7).toString('base64') }],
    ['no nonce', 'certificate has no nonce', { nonce: null }],
    ['a wrong nonce', 'statement was made for another challenge', { nonce: Buffer.alloc(32) }],
    ['a nonce in another form', 'nonce has an unknown form', { nonceForm: (n) => der(0x30, octets(n)) }],
    [
      'a number as nonce',
      'nonce has an unknown form',
      { nonceForm: () => der(0x30, der(0xa1, der(0x02, Buffer.from([1])))) },
    ],
    ['a format of somebody else', 'not an App Attest statement', { fmt: 'packed' }],
    ['one certificate', 'certificate chain must have two entries', { chain: (leaf) => [leaf] }],
    [
      'three certificates',
      'certificate chain must have two entries',
      { chain: (leaf) => [leaf, intermediate.certificate, root.certificate] },
    ],
    [
      'a foreign root with the same name',
      'certificate chain does not end at the trusted root',
      { leaf: { issuer: strangerCa }, chain: (leaf) => [leaf, strangerCa.certificate] },
    ],
    [
      'a certificate that somebody else signed',
      'key certificate is not signed by the intermediate',
      { leaf: { issuer: strangerCa } },
    ],
    ['a leaf that may sign others', 'certificate chain is not built correctly', { leaf: { ca: true } }],
    [
      'a chain in the wrong order',
      'certificate chain is not built correctly',
      { chain: (leaf) => [intermediate.certificate, leaf] },
    ],
    [
      'an expired certificate',
      'certificate is not valid at this time',
      { leaf: { notBefore: NOW - 2 * YEAR, notAfter: NOW - YEAR } },
    ],
    ['a certificate from the future', 'certificate is not valid at this time', { leaf: { notBefore: NOW + YEAR / 2 } }],
    ['another kind of key', 'unexpected key type', { leaf: { curve: 'P-384' } }],
    ['too little data', 'authenticator data is too short', { authData: (data) => data.subarray(0, 50) }],
    ['data that was cut off', 'credential id does not belong to the key', { authData: (data) => data.subarray(0, 60) }],
  ];
  it.each(refusals)('is refused with %s', (_, reason, bend, change) => {
    expect(register(bend, {}, change)).toEqual({ ok: false, reason });
  });

  it('is refused by the real root', () => {
    expect(register({}, { root: APP_ATTEST_ROOT })).toEqual({
      ok: false,
      reason: 'certificate chain does not end at the trusted root',
    });
  });

  it('never makes the server stumble over rubbish', () => {
    const { keyId, attestation } = newPhone();
    const whole = Buffer.from(attestation, 'base64');
    const rubbish = [
      '',
      '!!!',
      'AAAA',
      cbor([1, 2]).toString('base64'),
      cbor({ fmt: 'apple-appattest' }).toString('base64'),
    ];
    for (let i = 0; i < whole.length; i += 97) rubbish.push(whole.subarray(0, i).toString('base64'));
    for (const text of rubbish) {
      expect(attest().attestation({ keyId, attestation: text, challenge: CHALLENGE }).ok).toBe(false);
    }
    for (let i = 0; i < whole.length; i += 13) {
      const bent = Buffer.from(whole);
      bent[i] = bent[i]! ^ 0x55;
      const answer = attest().attestation({ keyId, attestation: bent.toString('base64'), challenge: CHALLENGE });
      // the receipt is not part of the proof; every other changed byte must be noticed
      if (answer.ok) expect(whole.subarray(Math.max(0, i - 20), i + 20).toString('latin1')).toContain('receipt');
    }
  });
});

describe('App Attest: a signed request', () => {
  const phone = newPhone();
  const registered = attest().attestation({ ...phone, challenge: CHALLENGE });
  if (!registered.ok) throw new Error(registered.reason);
  const { key } = registered;
  const requestHash = sha256('POST /v1/purchase');

  const assertion = (
    counter: number,
    clientDataHash: Buffer,
    { appId = `${app.teamId}.${app.bundleId}`, signer = phone.key } = {},
  ): string => {
    const tail = Buffer.alloc(5);
    tail.writeUInt32BE(counter, 1);
    const authenticatorData = Buffer.concat([sha256(appId), tail]);
    const signature = sign('sha256', sha256(authenticatorData, clientDataHash), signer.privateKey);
    return cbor({ signature, authenticatorData }).toString('base64');
  };
  /** What @expo/app-integrity does with the text that our app gives it. */
  const asExpo = sha256(requestHash.toString('base64url'));
  const check = (text: string, counter = 0, hash = requestHash) =>
    attest().assertion({ keyId: phone.keyId, assertion: text, requestHash: hash, key: { ...key, counter } });

  it('is accepted with the registered key', () => {
    expect(check(assertion(1, asExpo))).toEqual({ ok: true, counter: 1 });
    expect(check(assertion(7, asExpo), 6)).toEqual({ ok: true, counter: 7 });
    // native callers may sign the hash itself or its hex text
    expect(check(assertion(1, requestHash)).ok).toBe(true);
    expect(check(assertion(1, sha256(requestHash.toString('hex')))).ok).toBe(true);
  });

  it('cannot be used twice', () => {
    const text = assertion(5, asExpo);
    expect(check(text, 4)).toEqual({ ok: true, counter: 5 });
    expect(check(text, 5)).toEqual({ ok: false, reason: 'counter did not grow' });
    expect(check(text, 6)).toEqual({ ok: false, reason: 'counter did not grow' });
  });

  it('is refused when anything else does not fit', () => {
    expect(check(assertion(1, asExpo), 0, sha256('POST /v1/other'))).toEqual({
      ok: false,
      reason: 'signature does not fit this request',
    });
    expect(check(assertion(1, asExpo, { signer: newPhone().key }))).toEqual({
      ok: false,
      reason: 'signature does not fit this request',
    });
    expect(check(assertion(1, asExpo, { appId: 'ABCDE12345.org.example.other' }))).toEqual({
      ok: false,
      reason: 'assertion was made for another app',
    });
    const foreign = attest().assertion({
      keyId: Buffer.alloc(32).toString('base64'),
      assertion: assertion(1, asExpo),
      requestHash,
      key,
    });
    expect(foreign).toEqual({ ok: false, reason: 'device registered another key' });
    for (const text of [
      '',
      'AAAA',
      cbor({ signature: Buffer.alloc(70) }).toString('base64'),
      cbor({ authenticatorData: Buffer.alloc(37) }).toString('base64'),
    ]) {
      expect(check(text).ok).toBe(false);
    }
    const short = cbor({ signature: Buffer.alloc(70), authenticatorData: Buffer.alloc(20) }).toString('base64');
    expect(check(short)).toEqual({ ok: false, reason: 'authenticator data is too short' });
  });
});

describe('the pinned App Attest root', () => {
  it("is Apple's, unchanged", () => {
    const certificate = new X509Certificate(APP_ATTEST_ROOT);
    expect(createHash('sha256').update(certificate.raw).digest('hex')).toBe(APP_ATTEST_ROOT_SHA256);
    expect(certificate.subject).toContain('Apple App Attestation Root CA');
    expect(certificate.ca && certificate.verify(certificate.publicKey)).toBe(true);
    expect(Date.parse(certificate.validTo)).toBeGreaterThan(Date.UTC(2040, 0));
  });
});

describe('the CBOR reader', () => {
  it('reads what App Attest uses', () => {
    const value = decodeCbor(cbor({ a: 1, b: [2, 300, 'x'], c: Buffer.from('raw') }));
    expect(value).toEqual(
      new Map<string, unknown>([
        ['a', 1],
        ['b', [2, 300, 'x']],
        ['c', Buffer.from('raw')],
      ]),
    );
  });

  it('refuses everything that is unclear', () => {
    const unclear = {
      'nothing at all': '',
      'data behind the end': '0000',
      'a length without data': '5820aa',
      'an endless list': '9f01ff',
      'a list longer than the data': '9affffffff',
      'the same name twice': 'a2616101616102',
      'a number in quotes': 'fb3ff0000000000000',
      'boxes in boxes in boxes': '81'.repeat(40),
    };
    for (const [what, hex] of Object.entries(unclear))
      expect(() => decodeCbor(Buffer.from(hex, 'hex')), what).toThrow();
  });
});
