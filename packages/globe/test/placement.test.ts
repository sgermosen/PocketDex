import { describe, expect, it } from 'vitest';
import { fromBase64Url, keyStream, toBase64Url } from '../src/bytes.ts';
import type { PlacedGlobe } from '../src/index.ts';
import { decodeShare, encodeShare, flavourOf, newSalt } from '../src/index.ts';
import { settle } from '../src/placement.ts';

const bytes = (n: number): Uint8Array => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) & 255);
const globe: PlacedGlobe = { center: { lat: 18.4861234567, lng: -69.9312345678 }, radiusM: 800, salt: newSalt(bytes) };

describe('salt', () => {
  it('is base64url of 16 random bytes', () => {
    expect(globe.salt).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(fromBase64Url(globe.salt)).toEqual(bytes(16));
    expect(() => newSalt(() => new Uint8Array(4))).toThrow();
  });

  it('survives base64url in every length', () => {
    for (let n = 0; n < 40; n++) expect(fromBase64Url(toBase64Url(bytes(n)))).toEqual(bytes(n));
    expect(fromBase64Url('a+b/')).toBeNull();
    // the last character carries bits that no writer would set
    expect(fromBase64Url('AB')).toBeNull();
  });

  it('uses real ChaCha20 (RFC 8439 shape with a 16-byte key)', () => {
    // djb test vector for a 128-bit all-zero key and nonce
    const stream = keyStream(new Uint8Array(16), 0, 16);
    expect([...stream].map((b) => b.toString(16).padStart(2, '0')).join('')).toBe('89670952608364fd00b2f90936f031c8');
  });
});

describe('share code', () => {
  it('brings the same globe to the other phone', () => {
    const code = encodeShare(globe);
    expect(code).toMatch(/^MB1:[A-Za-z0-9_-]{40}$/);
    const other = decodeShare(` ${code}\n`)!;
    expect(other).toEqual(settle(globe));
    expect(encodeShare(other)).toBe(code);
    expect(Math.abs(other.center.lat - globe.center.lat)).toBeLessThan(1e-7);
  });

  it('works everywhere, also on the date line and on the southern half', () => {
    for (const [lat, lng] of [
      [0, 0],
      [-54.8, -68.3],
      [65.01, 25.47],
      [-16.8, 179.99999999],
      [-16.8, -180],
      [51.5, 190],
    ] as const) {
      const a = settle({ ...globe, center: { lat, lng } });
      expect(decodeShare(encodeShare(a))).toEqual(a);
      expect(a.center.lng).toBeGreaterThanOrEqual(-180);
      expect(a.center.lng).toBeLessThanOrEqual(180);
    }
  });

  it('never makes a globe larger than 2 km', () => {
    expect(decodeShare(encodeShare({ ...globe, radiusM: 9000 }))!.radiusM).toBe(2000);
    expect(decodeShare(encodeShare({ ...globe, radiusM: 20 }))!.radiusM).toBe(200);
  });

  it('refuses every single wrong character', () => {
    const code = encodeShare(globe);
    for (let i = 0; i < code.length; i++) {
      const wrong = code.slice(0, i) + (code[i] === 'x' ? 'y' : 'x') + code.slice(i + 1);
      expect(decodeShare(wrong)).toBeNull();
    }
    for (const bad of ['', 'MB1:', code.slice(0, -1), `${code}A`, code.replace('MB1', 'MB2'), 'https://example.com'])
      expect(decodeShare(bad)).toBeNull();
  });
});

describe('flavour', () => {
  it('is the same in the whole 5 km cell and changes outside', () => {
    const at = (dx: number): number => flavourOf({ lat: 40.02, lng: -3.7 + dx });
    expect(at(0)).toBe(at(0.001));
    const seen = new Set(Array.from({ length: 40 }, (_, i) => at(i * 0.06)));
    expect(seen.size).toBeGreaterThan(20);
  });

  it('cannot be turned back into a place: every number is used equally often', () => {
    const count = new Array<number>(64).fill(0);
    const n = 64_000;
    for (let i = 0; i < n; i++)
      count[flavourOf({ lat: -60 + ((i * 0.618034) % 1) * 130, lng: -180 + ((i * 0.754877) % 1) * 360 })]!++;
    const expected = n / 64;
    const chi = count.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
    expect(chi).toBeLessThan(110); // 63 degrees of freedom, 99.98 %
  });
});
