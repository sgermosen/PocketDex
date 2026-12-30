/**
 * Everything that a test needs: the exported app (built again only when something has changed) and a server with an empty database in memory.
 * Playwright starts and stops it. By hand, to look around in a browser: node e2e/support/stand.mjs
 */
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, relative } from 'node:path';
import { write as writeLegalTexts } from '../../tools/legal-texts.mjs';
import { folders, ports, root, urls } from './ports.mjs';

const app = join(root, 'apps/mobile');
const { site, server: data } = folders;
const note = join(site, '.made-from');

/** Name, size and time of every file that ends up in the app. */
function sources() {
  const hash = createHash('sha256').update(urls.api);
  const look = (path) => {
    if (!existsSync(path)) return;
    const found = statSync(path);
    if (!found.isDirectory()) return void hash.update(`${path}:${found.size}:${found.mtimeMs}\n`);
    for (const name of readdirSync(path).sort()) if (name !== 'node_modules') look(join(path, name));
  };
  for (const name of ['src', 'assets', 'index.ts', 'app.config.ts', 'babel.config.js', 'metro.config.js'])
    look(join(app, name));
  for (const name of readdirSync(join(root, 'packages'))) look(join(root, 'packages', name, 'src'));
  look(join(root, 'package-lock.json'));
  return hash.digest('hex');
}

const run = (command, args, options) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], ...options });
    let output = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (text) => (output += text));
    child.on('close', (code) =>
      code === 0 ? resolve(output) : reject(new Error(`${command} ${args.join(' ')} failed\n${output.slice(-6_000)}`)),
    );
  });

// they are not in git: whoever has pulled a new promise would test the old one
writeLegalTexts();
const fresh = sources();
if (!existsSync(note) || readFileSync(note, 'utf8') !== fresh) {
  const start = Date.now();
  await run('node', ['scripts/harness.mjs', 'export', '--output-dir', relative(app, site)], {
    cwd: app,
    env: { ...process.env, EXPO_PUBLIC_API_URL: urls.api },
  });
  writeFileSync(note, fresh);
  console.log(`app built in ${((Date.now() - start) / 1000).toFixed(0)} s`);
}

rmSync(data, { recursive: true, force: true });
mkdirSync(data, { recursive: true });
const server = spawn(process.execPath, ['--import', 'tsx', join(root, 'apps/server/src/main.ts')], {
  cwd: root,
  stdio: ['ignore', 'inherit', 'inherit'],
  env: {
    ...process.env,
    APP_ENV: 'test',
    HOST: '127.0.0.1',
    PORT: String(ports.api),
    PUBLIC_URL: urls.api,
    HARNESS_ORIGINS: urls.app,
    DATA_DIR: data,
    // empty means "not set", and it wins over .env: nobody's own database gets the invented families of these tests, and
    // nobody's own mail server their letters
    DATABASE_URL: '',
    MAIL_PROVIDER: '',
    LOG_LEVEL: 'warn',
    // as strict as in reality: children and purchases wait for the confirmed address
    EMAIL_VERIFICATION: 'required',
    // one computer plays many families
    RATE_LIMIT_SCALE: '1000',
  },
});
server.on('exit', (code) => process.exit(code ?? 1));

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.m4a': 'audio/mp4',
  '.glb': 'model/gltf-binary',
};
const files = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url ?? '/', urls.app).pathname));
  if (path === '/__ready') {
    fetch(`${urls.api}/healthz`).then(
      (reply) => response.writeHead(reply.ok ? 200 : 503).end(),
      () => response.writeHead(503).end(),
    );
    return;
  }
  const wanted = join(site, path);
  const file = existsSync(wanted) && statSync(wanted).isFile() ? wanted : join(site, 'index.html');
  response.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': 'no-cache',
  });
  createReadStream(file).pipe(response);
});
files.listen(ports.app, () => console.log(`app ${urls.app}, server ${urls.api}`));

function stop() {
  files.close();
  files.closeAllConnections();
  server.kill('SIGTERM');
}
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, stop);
const owner = Number(process.env.E2E_OWNER);
if (owner)
  setInterval(() => {
    try {
      process.kill(owner, 0);
    } catch {
      stop();
    }
  }, 1_000).unref();
