/** The files that the image runs: complete without node_modules, they start, answer, and stop in an orderly way. */
import type { ChildProcess } from 'node:child_process';
import { execFile, spawn } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { projectRoot } from '../src/config.ts';

const run = promisify(execFile);
const root = projectRoot();
/** Inside node_modules, so that the embedded database is found from here. */
const built = join(root, 'node_modules/.cache/game-server', `build-${process.pid}`);
const alone = mkdtempSync(join(tmpdir(), 'game-build-'));

beforeAll(async () => {
  await run(process.execPath, [join(root, 'apps/server/build.mjs'), built]);
  cpSync(built, join(alone, 'dist'), { recursive: true });
  for (const file of ['brand.json', 'package.json']) cpSync(join(root, file), join(alone, file));
});
afterAll(() => {
  for (const folder of [built, alone]) rmSync(folder, { recursive: true, force: true });
});

const freePort = (): Promise<number> =>
  new Promise((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => resolve(port));
    });
  });

/** Environment of a container: nothing from the machine that runs the tests. */
const environment = (more: Record<string, string>): NodeJS.ProcessEnv => ({ PATH: process.env.PATH, ...more });

function start(file: string, env: Record<string, string>, cwd: string) {
  const child: ChildProcess = spawn(process.execPath, [file], { cwd, env: environment(env) });
  let output = '';
  child.stdout?.on('data', (text: Buffer) => void (output += text));
  child.stderr?.on('data', (text: Buffer) => void (output += text));
  const ended = new Promise<{ code: number | null; output: string }>((resolve) => {
    child.once('close', (code) => resolve({ code, output }));
  });
  /** Comes back in the moment in which these words appear, or when the process has ended without them. */
  const says = (words: string): Promise<unknown> => {
    const said = new Promise<void>((resolve) => {
      const listen = () => void (output.includes(words) && resolve());
      child.stdout?.on('data', listen);
      listen();
    });
    return Promise.race([said, ended]);
  };
  return { child, ended, says, output: () => output };
}

it('the server starts from the bundle, answers and says goodbye', { timeout: 180_000 }, async () => {
  const port = await freePort();
  const url = `http://127.0.0.1:${port}`;
  const env = {
    NODE_ENV: 'production',
    APP_ENV: 'test',
    LOG_LEVEL: 'info',
    HOST: '127.0.0.1',
    PORT: String(port),
    DATA_DIR: alone,
  };
  const server = start(join(built, 'main.js'), env, root);
  try {
    await expect
      .poll(
        () =>
          fetch(`${url}/healthz`).then(
            (r) => r.status,
            () => server.output(),
          ),
        { timeout: 120_000, interval: 200 },
      )
      .toBe(200);
    // the pages of the browser keep their connections open, which must not keep the server from stopping
    expect((await fetch(`${url}/v1/live`)).status).toBe(200);
    server.child.kill('SIGINT');
    // the terminal and tsx both pass on a Ctrl+C. Only shortly after the first is the second one taken for its echo
    await server.says('stopping: SIGINT');
    server.child.kill('SIGINT');
    const { code, output } = await server.ended;
    expect(output).toContain('stopping: SIGINT');
    expect(output).not.toContain('"level":50');
    expect(code).toBe(0);
  } finally {
    server.child.kill('SIGKILL');
  }
});

it('nothing is missing in the image, where no other packages are', { timeout: 180_000 }, async () => {
  const keys = await run(process.execPath, ['dist/cli.js', 'keys'], { cwd: alone, env: environment({}) });
  expect(keys.stdout).toContain('DATA_KEYS=');

  const noDatabase = await start('dist/main.js', { APP_ENV: 'test' }, alone).ended;
  expect(noDatabase).toEqual({ code: 1, output: 'This build has no embedded database. Set DATABASE_URL\n' });
  const forgotten = await start('dist/main.js', { NODE_ENV: 'production' }, alone).ended;
  expect(forgotten.code).toBe(1);
  expect(forgotten.output).toMatch(/^The server cannot start:\n {2}- DATA_KEYS is missing/);
});
