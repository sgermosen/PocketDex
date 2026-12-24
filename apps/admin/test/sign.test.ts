/** The console signs with WebCrypto, the server checks with node:crypto. Both have to agree on every byte. */
import { createHash, createHmac } from 'node:crypto';
import { canonicalRequest, HEADERS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { base64url, canSign, newNonce, sha256Hex, signedHeaders } from '../src/api/sign.ts';

const key = { token: 'dG9rZW4tb2YtdGhlLXNlc3Npb24', secret: 'c2VjcmV0LW9mLXRoZS1zZXNzaW9uLWZvci10ZXN0cw' };
const now = 1_798_300_000_000;
const nonce = 'bm9uY2Utb2Ytb25lLXJlcXVlc3Q';

/** What the server calculates from the request that it receives. */
function expectedSignature(method: string, url: string, body: string, headers: Record<string, string>): string {
  const bodyHash = body ? createHash('sha256').update(body, 'utf8').digest('hex') : '';
  const text = canonicalRequest(method, url, headers[HEADERS.timestamp]!, headers[HEADERS.nonce]!, bodyHash);
  return createHmac('sha256', key.secret).update(text).digest('base64url');
}

describe('signed requests', () => {
  const requests: Array<[name: string, method: string, url: string, body: string]> = [
    ['without a body', 'GET', '/admin/api/me', ''],
    ['with a query', 'GET', '/admin/api/players?query=Brave%20Otter&cursor=25', ''],
    ['with a body', 'POST', '/admin/api/players/7/suspend', '{"suspended":true,"reason":"Three accounts in turns"}'],
    ['with letters of other alphabets', 'PUT', '/admin/api/live', '{"title":"¡Feliz año! Grüße, 灯籠 祭り"}'],
  ];
  it.each(requests)('fit to what the server calculates: %s', async (_, method, url, body) => {
    const headers = await signedHeaders(key, method, url, body);
    expect(headers[HEADERS.signature]).toBe(expectedSignature(method, url, body, headers));
  });

  it('carry token, time and nonce in the form that the server reads', async () => {
    const headers = await signedHeaders(key, 'GET', '/admin/api/me', '', { now, nonce });
    expect(headers).toEqual({
      authorization: `Bearer ${key.token}`,
      'x-game-timestamp': String(now),
      'x-game-nonce': nonce,
      'x-game-signature': expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
    });
  });

  it('use the time of this moment and a new nonce when nothing else is asked for', async () => {
    const before = Date.now();
    const headers = await signedHeaders(key, 'GET', '/admin/api/me', '');
    expect(Number(headers[HEADERS.timestamp])).toBeGreaterThanOrEqual(before);
    expect(Number(headers[HEADERS.timestamp])).toBeLessThanOrEqual(Date.now());
    expect(headers[HEADERS.nonce]).toMatch(/^[A-Za-z0-9_-]{16,64}$/);
  });

  it('never contain the secret', async () => {
    const headers = await signedHeaders(key, 'POST', '/admin/api/logout', '');
    expect(JSON.stringify(headers)).not.toContain(key.secret);
  });

  it('change with every part of the request', async () => {
    const sign = async (
      change: { method?: string; url?: string; body?: string; now?: number; nonce?: string; secret?: string } = {},
    ): Promise<string> => {
      const { method = 'POST', url = '/admin/api/risk/7', body = '{"note":"Shared phone"}', secret, ...rest } = change;
      const who = { ...key, ...(secret ? { secret } : {}) };
      return (await signedHeaders(who, method, url, body, { now, nonce, ...rest }))[HEADERS.signature]!;
    };
    const signatures = await Promise.all([
      sign(),
      sign({ method: 'PUT' }),
      sign({ url: '/admin/api/risk/8' }),
      sign({ url: '/admin/api/risk/7?a=1' }),
      sign({ body: '{"note":"Shared phone "}' }),
      sign({ body: '' }),
      sign({ now: now + 1 }),
      sign({ nonce: `${nonce}2` }),
      sign({ secret: `${key.secret}2` }),
    ]);
    expect(new Set(signatures).size).toBe(signatures.length);
    expect(await sign()).toBe(signatures[0]);
  });
});

describe('small parts', () => {
  it('hashes like the server', async () => {
    for (const text of ['', 'abc', 'Grüße'])
      expect(await sha256Hex(text)).toBe(createHash('sha256').update(text, 'utf8').digest('hex'));
  });

  it('writes base64 without the letters that need quoting in an address', () => {
    for (let length = 0; length < 40; length++) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 83 + 251) % 256);
      expect(base64url(bytes)).toBe(Buffer.from(bytes).toString('base64url'));
    }
  });

  it('never repeats a nonce', () => {
    const nonces = Array.from({ length: 500 }, newNonce);
    expect(new Set(nonces).size).toBe(500);
    for (const one of nonces) expect(one).toMatch(/^[A-Za-z0-9_-]{24}$/);
  });

  it('knows that signing works here', () => expect(canSign()).toBe(true));
});
