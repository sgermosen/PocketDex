/** Who notices a server without models: a person with infra/smoke.mjs --packs, and at night infra/check.sh. Both talk to a small pretend server here. */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SignedManifest } from '@game/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { newKey, readKey, signed } from '../../packages/creature-factory/src/node/signing.ts';

const infra = fileURLToPath(new URL('../../infra/', import.meta.url));
const key = readKey(newKey());
const models = ['a grey picture', 'the model of a creature'].map((text) => ({
  path: `creatures/${text.length}.glb`,
  sha256: createHash('sha256').update(text).digest('hex'),
  bytes: text.length,
  text,
}));
const packs = [{ id: 'puddle-harbor', bytes: 37, files: models.map(({ text, ...file }) => file) }];
const full = signed(JSON.stringify({ version: 'v', createdAt: 1, packs }), key);
/** What the server answers when it was built without models. */
const empty: SignedManifest = { payload: '{"version":"none","createdAt":0,"packs":[]}', signature: '', keyId: 'none' };

let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  stop = undefined;
});

/** Answers like our server, as far as somebody looks at it who does not log in. `calls` are the requests that came in. */
async function startServer(list: SignedManifest, files = models): Promise<{ port: number; calls: string[] }> {
  const calls: string[] = [];
  const answers: Record<string, [number, unknown]> = {
    '/healthz': [200, { ok: true, db: true, version: '1.2.0', uptimeS: 1 }],
    '/v1/live': [200, { live: { version: 0 } }],
    '/v1/assets/manifest': [200, list],
    '/v1/me': [401, { error: 'session' }],
    '/v1/auth/login': [400, { error: 'privacy' }],
    '/ping': [200, {}],
  };
  const server = createServer(({ method, url = '' }, response) => {
    calls.push(`${method} ${url}`);
    const [status, answer] = answers[url] ?? [404, {}];
    const file = files.find(({ sha256 }) => url.endsWith(`/v1/assets/files/${sha256}`));
    response.writeHead(file ? 200 : status).end(method === 'HEAD' ? undefined : (file?.text ?? JSON.stringify(answer)));
  });
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  stop = () => server.close();
  return { port: (server.address() as AddressInfo).port, calls };
}

function run(command: string, args: string[], env: Record<string, string> = {}) {
  return new Promise<{ code: number; out: string }>((done) => {
    execFile(command, args, { env: { ...process.env, no_proxy: '127.0.0.1', ...env } }, (error, out, complaints) =>
      done({ code: error ? Number(error.code) : 0, out: out + complaints }),
    );
  });
}

describe('smoke.mjs --packs', () => {
  const smoke = (port: number, ...options: string[]) =>
    run(process.execPath, [join(infra, 'smoke.mjs'), `http://127.0.0.1:${port}`, ...options]);

  it('is happy when every file of a genuine list is there', async () => {
    const { port, calls } = await startServer(full);
    const { code, out } = await smoke(port, '--packs', key.publicKey);
    expect(out).toContain('ok      list of models and pictures: 1 packs, 2 files');
    expect(out).toContain('ok      every file of the list is there');
    expect(code).toBe(0);
    for (const { sha256 } of models) expect(calls).toContain(`HEAD /v1/assets/files/${sha256}`);
  });

  it('fails on a server without models, which is fine for staging and the rehearsal', async () => {
    const { port } = await startServer(empty);
    const strict = await smoke(port, '--packs', key.publicKey);
    expect(strict.out).toContain('FAILED  list of models and pictures: the server has no models');
    expect(strict.code).toBe(1);
    const relaxed = await smoke(port);
    expect(relaxed.out).toContain('ok      list of models and pictures: 0 packs, 0 files');
    expect(relaxed.code).toBe(0);
  });

  it('fails when a file of the list is missing, although the smallest one is there', async () => {
    const { port } = await startServer(full, models.slice(0, 1));
    const { code, out } = await smoke(port, '--packs', key.publicKey);
    expect(out).toContain(
      `FAILED  every file of the list is there: 1 of 2 do not arrive, one is ${models[1]!.path} (404)`,
    );
    expect(code).toBe(1);
  });

  it('fails when the key is an empty variable', async () => {
    const { port } = await startServer(full);
    const { code, out } = await smoke(port, '--packs', '');
    expect(out).toContain('FAILED  list of models and pictures: ASSET_PUBLIC_KEY is missing');
    expect(code).toBe(1);
  });
});

describe('check.sh', () => {
  let folder: string;
  beforeAll(() => {
    folder = mkdtempSync(join(tmpdir(), 'game-check-'));
    mkdirSync(join(folder, 'infra'));
    mkdirSync(join(folder, 'bin'));
    for (const script of ['check.sh', 'stack.sh']) copyFileSync(join(infra, script), join(folder, 'infra', script));
    const programs = {
      docker: 'case "$*" in *--services*) echo server-1 ;; *) echo "server-1 healthy" ;; esac',
      df: 'printf "Filesystem Blocks Used Available Capacity\\n/dev/sda 100 10 90 10%%\\n"',
    };
    for (const [name, text] of Object.entries(programs)) {
      writeFileSync(join(folder, 'bin', name), `#!/bin/sh\n${text}\n`);
      chmodSync(join(folder, 'bin', name), 0o755);
    }
  });
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  const check = (port: number, stage: string) => {
    const address = 'http://127.0.0.1';
    const lines = ['DOMAIN=play.example.com', `SITE_ADDRESS=${address}`, `HTTP_PORT=${port}`];
    writeFileSync(
      join(folder, 'infra', `${stage}.env`),
      [...lines, `CHECK_PING_URL=${address}:${port}/ping`].join('\n'),
    );
    return run('sh', [join(folder, 'infra/check.sh'), stage], { PATH: `${join(folder, 'bin')}:${process.env.PATH}` });
  };

  it('raises the alarm when production has no models: the call that says "all well" stays away', async () => {
    const { port, calls } = await startServer(empty);
    expect(await check(port, 'production')).toEqual({
      code: 1,
      out: 'PROBLEM  the server has no models: the image was built without them\n',
    });
    expect(calls).not.toContain('GET /ping');
  });

  it.each([
    ['production has models', full, 'production'],
    ['staging has none', empty, 'staging'],
  ])('is calm when %s', async (_, list, stage) => {
    const { port, calls } = await startServer(list);
    expect(await check(port, stage)).toEqual({ code: 0, out: 'All well\n' });
    expect(calls).toContain('GET /ping');
  });

  it('says nothing about models when nobody answers at all', async () => {
    const { port } = await startServer(empty);
    stop?.();
    const { code, out } = await check(port, 'production');
    expect(out).toContain('/healthz does not answer');
    expect(out).not.toContain('models');
    expect(code).toBe(1);
  });
});
