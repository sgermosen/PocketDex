import { createHash, createHmac } from 'node:crypto';
import { DEV_INTEGRITY_KEY, HEADERS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { bodyHash, devAttestation, devProof, proofHeader, sign, signRequest } from '../src/services/net/signing.ts';
import { solveWork, zeroBits } from '../src/services/net/work.ts';
import { fromBase64, toBase64, toBase64Url } from '../src/services/shared/base64.ts';

/** Calculated with OpenSSL from the description in packages/core/src/api.ts. The server checks the same text. */
const VECTOR = {
  keys: { token: 'test-token', secret: 'test-signing-secret' },
  now: 1_791_986_400_000,
  nonce: '0123456789abcdef0123456789abcdef',
  body: '{"rev":3,"commands":[]}',
  bodyHash: '471b9439111f6a232767f2b9727df98ec484794d8f716b452f754b1c57aa9c6f',
  requestHash: '465c438df39e4ab89fe3373e6704cb72acb93a6e4ba8ff66196b840ebc39faa3',
  signature: 'ZlFgHZYmtKanfWvwVj492EXUh8m0zk0b1DM69gWvFaE',
  withoutBody: 'B-5aIAgPz4gT5UGimdUIVuORIElnzxHLys7hWcXIFoo',
};

describe('signed requests', () => {
  it('match a known vector', () => {
    const { keys, now, nonce, body } = VECTOR;
    const { headers, hash } = signRequest(keys, { method: 'POST', path: '/v1/player/sync', body, now, nonce });
    expect(bodyHash(body)).toBe(VECTOR.bodyHash);
    expect(headers).toEqual({
      authorization: 'Bearer test-token',
      [HEADERS.timestamp]: '1791986400000',
      [HEADERS.nonce]: nonce,
      [HEADERS.signature]: VECTOR.signature,
    });
    expect(Buffer.from(hash).toString('hex')).toBe(VECTOR.requestHash);
  });

  it('cover the query, and an empty text for no body', () => {
    const { keys, now, nonce } = VECTOR;
    const { headers } = signRequest(keys, { method: 'get', path: '/v1/gifts?box=in&page=2', body: '', now, nonce });
    expect(headers[HEADERS.signature]).toBe(VECTOR.withoutBody);
  });

  it('use whole milliseconds and the secret as it is', () => {
    const { headers } = signRequest(VECTOR.keys, {
      method: 'GET',
      path: '/v1/me',
      body: '',
      now: 12_345.678,
      nonce: 'n'.repeat(16),
    });
    expect(headers[HEADERS.timestamp]).toBe('12346');
    expect(sign('Schlüssel', 'text')).toBe(createHmac('sha256', 'Schlüssel').update('text').digest('base64url'));
  });
});

describe('proofs for development servers', () => {
  it('are what the server calculates', () => {
    const hash = createHash('sha256').update('anything').digest();
    const mac = createHmac('sha256', DEV_INTEGRITY_KEY).update(hash).digest('base64url');
    expect(devProof(new Uint8Array(hash))).toEqual({ kind: 'dev', mac });
    expect(JSON.parse(Buffer.from(proofHeader({ kind: 'dev', mac }), 'base64url').toString('utf8'))).toEqual({
      kind: 'dev',
      mac,
    });
    expect(devAttestation('challenge-1')).toBe(
      createHmac('sha256', DEV_INTEGRITY_KEY)
        .update(createHash('sha256').update('challenge-1').digest())
        .digest('base64url'),
    );
  });
});

describe('the work of an unknown phone', () => {
  it('finds an answer with enough zero bits', async () => {
    const answer = await solveWork('challenge-1', 10);
    const hash = createHash('sha256').update(`challenge-1:${answer}`).digest();
    expect(zeroBits(hash)).toBeGreaterThanOrEqual(10);
  });
  it('counts zero bits from the front', () => {
    expect(zeroBits(new Uint8Array([0, 0, 0x10]))).toBe(19);
    expect(zeroBits(new Uint8Array([0x80]))).toBe(0);
    expect(zeroBits(new Uint8Array([0, 0]))).toBe(16);
  });
});

describe('base64', () => {
  it('reads and writes what Node reads and writes', () => {
    for (let length = 0; length < 70; length++) {
      const bytes = new Uint8Array(createHash('sha512').update(String(length)).digest()).subarray(0, length);
      const text = Buffer.from(bytes).toString('base64');
      expect(toBase64(bytes)).toBe(text);
      expect(toBase64Url(bytes)).toBe(Buffer.from(bytes).toString('base64url'));
      expect(fromBase64(text)).toEqual(bytes);
      expect(fromBase64(toBase64Url(bytes))).toEqual(bytes);
    }
    expect(() => fromBase64('not*base64')).toThrow();
  });
});
