import { createVerify, generateKeyPairSync } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { signedStatement, uploadBundle } from '../release/play-upload.mjs';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
let close: (() => void) | undefined;
afterEach(() => close?.());

/** A tiny Google Play that writes down what it was asked. */
async function fakePlay(refuse?: string) {
  const calls: Array<{ line: string; authorization?: string; body: Buffer }> = [];
  const server = createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on('data', (part) => parts.push(part));
    request.on('end', () => {
      const line = `${request.method} ${request.url}`;
      calls.push({ line, authorization: request.headers.authorization, body: Buffer.concat(parts) });
      if (refuse && line.includes(refuse)) return response.writeHead(403).end('{"error":"no permission"}');
      const answer = line.includes('/token')
        ? { access_token: 'short-lived' }
        : line.includes('/bundles')
          ? { versionCode: 42 }
          : { id: 'edit-1' };
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(answer));
    });
  });
  await new Promise<void>((ready) => server.listen(0, ready));
  close = () => server.close();
  const api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    api,
    calls,
    account: { client_email: 'robot@example.com', private_key: pem, private_key_id: 'k1', token_uri: `${api}/token` },
  };
}

describe('upload to Google Play', () => {
  it('signs a statement that Google can verify', () => {
    const statement = signedStatement(
      {
        client_email: 'robot@example.com',
        private_key: pem,
        private_key_id: 'k1',
        token_uri: 'https://example.com/token',
      },
      1_800_000_000_000,
    );
    const [head, body, signature] = statement.split('.') as [string, string, string];
    expect(createVerify('RSA-SHA256').update(`${head}.${body}`).verify(publicKey, signature, 'base64url')).toBe(true);
    expect(JSON.parse(Buffer.from(body, 'base64url').toString())).toMatchObject({
      iss: 'robot@example.com',
      iat: 1_800_000_000,
      exp: 1_800_003_600,
    });
  });

  it('starts an edit, sends the bundle, chooses the test track and commits, in this order', async () => {
    const play = await fakePlay();
    const version = await uploadBundle({
      account: play.account,
      api: play.api,
      packageName: 'com.example.game',
      bundle: Buffer.from('bundle'),
      track: 'internal',
      notes: [{ language: 'en-US', text: 'Hello' }],
    });
    expect(version).toBe(42);
    expect(play.calls.map((c) => c.line)).toEqual([
      'POST /token',
      'POST /androidpublisher/v3/applications/com.example.game/edits',
      'POST /upload/androidpublisher/v3/applications/com.example.game/edits/edit-1/bundles?uploadType=media',
      'PUT /androidpublisher/v3/applications/com.example.game/edits/edit-1/tracks/internal',
      'POST /androidpublisher/v3/applications/com.example.game/edits/edit-1:commit',
    ]);
    expect(play.calls[2]?.body.toString()).toBe('bundle');
    expect(play.calls[2]?.authorization).toBe('Bearer short-lived');
    expect(JSON.parse(String(play.calls[3]?.body))).toEqual({
      track: 'internal',
      releases: [{ versionCodes: ['42'], status: 'completed', releaseNotes: [{ language: 'en-US', text: 'Hello' }] }],
    });
  });

  it('never publishes to everybody and stops at the first refusal', async () => {
    const play = await fakePlay('/bundles');
    const order = { account: play.account, api: play.api, packageName: 'com.example.game', bundle: Buffer.from('x') };
    await expect(uploadBundle({ ...order, track: 'production' })).rejects.toThrow('Track must be one of');
    expect(play.calls).toHaveLength(0);
    await expect(uploadBundle({ ...order, track: 'internal' })).rejects.toThrow(
      'Google Play refused "send bundle" (403)',
    );
    expect(play.calls.some((c) => c.line.includes(':commit'))).toBe(false);
  });
});
