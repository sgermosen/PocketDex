/** Who notices a server without models: GitHub before it publishes a version, a person with infra/smoke.mjs --packs, and at night infra/check.sh. */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { SignedManifest } from '@game/core';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { newKey, readKey, signed } from '../../packages/creature-factory/src/node/signing.ts';

const infra = fileURLToPath(new URL('../../infra/', import.meta.url));
const key = readKey(newKey());
/** Every kind of file that a pack has, and of one kind two. */
const models = Object.entries({
  'creatures/otter.glb': 'a small model',
  'creatures/whale.glb': 'a model that is much larger',
  'creatures/otter.webp': 'its picture',
  'creatures/otter.mist.webp': 'its picture in the Mist',
  'props/pier.glb': 'the model of a pier',
  'props/pier.webp': 'grey',
}).map(([path, text]) => ({
  path,
  sha256: createHash('sha256').update(text).digest('hex'),
  bytes: text.length,
  text,
}));
const packs = [{ id: 'puddle-harbor', bytes: 99, files: models.map(({ text, ...file }) => file) }];
const listOf = (version: string, createdAt: number) => signed(JSON.stringify({ version, createdAt, packs }), key);
const full = listOf('v', Date.UTC(2027, 0, 2, 3, 4));
/** What the server answers when it was built without models. */
const empty: SignedManifest = { payload: '{"version":"none","createdAt":0,"packs":[]}', signature: '', keyId: 'none' };

const running: Server[] = [];
const stop = () => {
  for (const server of running.splice(0)) server.close();
};
afterEach(stop);
/** Its port. */
async function start(server: Server): Promise<number> {
  running.push(server);
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
  return (server.address() as AddressInfo).port;
}

/** A small pretend server. Answers like ours, as far as somebody looks at it who does not log in. `calls` are the requests that came in. */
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
  return { port: await start(server), calls };
}

function run(command: string, args: string[], env: Record<string, string> = {}) {
  return new Promise<{ code: number; out: string }>((done) => {
    execFile(command, args, { env: { ...process.env, no_proxy: '127.0.0.1', ...env } }, (error, out, complaints) =>
      done({ code: error ? Number(error.code) : 0, out: out + complaints }),
    );
  });
}

describe('GitHub', () => {
  /** Where these pieces stand in a workflow, or in one of its jobs. */
  const places = (file: string, pieces: string[], from = '') => {
    const workflow = readFileSync(join(infra, '../.github/workflows', file), 'utf8');
    const job = workflow.slice(workflow.indexOf(from));
    return pieces.map((piece) => job.indexOf(piece));
  };
  const inOrder = (all: number[]) => !all.includes(-1) && all.every((place, i) => i === 0 || place > all[i - 1]!);

  it('tries a version with its models before anybody else can have it', () => {
    const smoke = 'smoke.mjs http://localhost:8787 --register --packs "$KEY"';
    const steps = ['needs: [rehearse, assets]', 'name: asset-packs', 'load: true', smoke, 'push: true'];
    expect(places('containers.yml', steps, '\n  publish:\n')).toSatisfy(inOrder);
  });

  it('never takes the age of a released list from its cache: phones refuse a list that is older than the last one', () => {
    const away = "- if: inputs.environment != ''\n        run: rm -f build/assets/manifest.json\n";
    const steps = ['uses: actions/cache@', away, 'run: npm run assets'];
    expect(places('assets.yml', steps)).toSatisfy(inOrder);
  });
});

const smoke = (port: number, ...options: string[]) =>
  run(process.execPath, [join(infra, 'smoke.mjs'), `http://127.0.0.1:${port}`, ...options]);

describe('smoke.mjs', () => {
  it('does not wait for ever when a server takes every call and says nothing', async () => {
    const port = await start(createServer(() => {}));
    // here a second is over after ten milliseconds
    const quick = 'const { timeout } = AbortSignal; AbortSignal.timeout = (ms) => timeout(ms / 100);';
    const { code, out } = await run(process.execPath, [
      `--import=data:text/javascript,${encodeURIComponent(quick)}`,
      join(infra, 'smoke.mjs'),
      `http://127.0.0.1:${port}`,
    ]);
    expect(out).toContain('FAILED  server and database are well: The operation was aborted due to timeout');
    expect(out).toContain('5 checks failed');
    expect(code).toBe(1);
  });

  const replace = async (waiting: SignedManifest, known: SignedManifest) => {
    const [staging, production] = [await startServer(waiting), await startServer(known)];
    return smoke(staging.port, '--replaces', `http://127.0.0.1:${production.port}/`);
  };

  it('--replaces: fails when phones would refuse the models, because a repair has overtaken this version', async () => {
    const [monday, wednesday] = [Date.UTC(2027, 0, 4, 9), Date.UTC(2027, 0, 6, 15, 30)];
    const { code, out } = await replace(listOf('new', monday), listOf('repaired', wednesday));
    expect(out).toContain(
      'FAILED  phones take these models after those that they know: no: made 2027-01-04 09:00 UTC, but theirs was made 2027-01-06 15:30 UTC.',
    );
    expect(code).toBe(1);
  });

  it.each([
    ['younger', listOf('new', 60_000), listOf('old', 5_000)],
    ['the same, whatever their age', listOf('same', 5_000), listOf('same', 60_000)],
    ['the first', listOf('new', 5_000), empty],
  ])('--replaces: is happy when the models are %s', async (_, waiting, known) => {
    const { code, out } = await replace(waiting, known);
    expect(out).toContain('ok      phones take these models after those that they know');
    expect(code).toBe(0);
  });

  it('--replaces: says how much every phone has to load again', async () => {
    const old = packs.map((pack) => ({ ...pack, files: pack.files.filter(({ path }) => !path.endsWith('.glb')) }));
    const known = signed(JSON.stringify({ version: 'old', createdAt: 5_000, packs: old }), key);
    expect((await replace(full, known)).out).toContain('that they know: 3 of 6 files are new for them, 0.0 MB (');
    expect((await replace(full, listOf('the same files', 5_000))).out).toContain(
      'that they know: 0 of 6 files are new',
    );
  });

  it('--replaces: says which server it could not ask', async () => {
    const closed = await start(createServer((_, response) => response.writeHead(503).end('{"error":"closed"}')));
    const { port } = await startServer(full);
    const { code, out } = await smoke(port, '--replaces', `http://127.0.0.1:${closed}`);
    expect(out).toContain(`http://127.0.0.1:${closed} does not show its list (503)`);
    expect(code).toBe(1);
  });
});

describe('smoke.mjs --packs', () => {
  it('is happy with a genuine list when the models are there', async () => {
    const { port, calls } = await startServer(full);
    const { code, out } = await smoke(port, '--packs', key.publicKey);
    expect(out).toContain('list of models and pictures: version v, made 2027-01-02 03:04 UTC, 1 packs, 6 files');
    expect(out).toContain('ok      every pack has its models and pictures: puddle-harbor');
    expect(code).toBe(0);
    // the largest file of each kind
    const asked = calls.filter((call) => call.startsWith('HEAD'));
    expect(asked.sort()).toEqual(
      models
        .slice(1)
        .map(({ sha256 }) => `HEAD /v1/assets/files/${sha256}`)
        .sort(),
    );
  });

  it('fails on a server without models, which is fine for staging and the rehearsal', async () => {
    const { port } = await startServer(empty);
    const strict = await smoke(port, '--packs', key.publicKey);
    expect(strict.out).toContain('FAILED  list of models and pictures: the server has no models');
    expect(strict.code).toBe(1);
    const relaxed = await smoke(port);
    expect(relaxed.out).toContain('ok      list of models and pictures: version none, 0 packs, 0 files');
    expect(relaxed.code).toBe(0);
  });

  it.each([
    ['creatures/whale.glb', /^creatures.*glb$/],
    ['creatures/otter.webp', /^creatures.*r\.webp$/],
    ['creatures/otter.mist.webp', /mist/],
    ['props/pier.glb', /^props.*glb$/],
    ['props/pier.webp', /^props.*webp$/],
  ])('fails when the image has lost all files like %s: no phone would ever finish that pack', async (path, lost) => {
    const { port } = await startServer(
      full,
      models.filter((file) => !lost.test(file.path)),
    );
    const { code, out } = await smoke(port, '--packs', key.publicKey);
    expect(out).toContain(
      `FAILED  every pack has its models and pictures: 1 of 5 files do not arrive, for example ${path} of puddle-harbor (404)`,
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
    stop();
    const { code, out } = await check(port, 'production');
    expect(out).toContain('/healthz does not answer');
    expect(out).not.toContain('models');
    expect(code).toBe(1);
  });
});
