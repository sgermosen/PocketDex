/** Two ways to put the console with invented families on a free port of this computer. */
const { createServer } = require('node:http');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { extname, join, resolve } = require('node:path');

const ROOT = resolve(__dirname, '../..');
const CONFIG = join(ROOT, 'vite.config.ts');
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

const isApi = (url) => /^\/(admin\/api|v1)\//.test(url);

/** The files that get deployed, at the address that they get in production, with their content policy. */
async function serveBuild() {
  const { build } = await import('vite');
  const { createDemoHandler } = require('../fake-server.ts');
  const { demoAssetKey } = require('../fake/asset-key.ts');
  process.env.VITE_ASSET_KEY = demoAssetKey().publicKey;
  const folder = await mkdtemp(join(tmpdir(), 'console-'));
  await build({ root: ROOT, configFile: CONFIG, logLevel: 'warn', build: { outDir: folder, emptyOutDir: true } });
  const answer = createDemoHandler();
  const server = createServer((request, response) => {
    const path = new URL(request.url, 'http://console').pathname;
    if (isApi(path)) return void answer(request, response);
    const name = path === '/admin/' ? 'index.html' : path.slice('/admin/'.length);
    const file = resolve(folder, name);
    const found = path.startsWith('/admin/') && file.startsWith(folder) ? readFile(file) : Promise.reject();
    found.then(
      (content) => response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'text/plain' }).end(content),
      () => response.writeHead(404).end(),
    );
  });
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready));
  return {
    url: `http://127.0.0.1:${server.address().port}/admin/`,
    close: async () => {
      server.closeAllConnections();
      await new Promise((closed) => server.close(closed));
      await rm(folder, { recursive: true });
    },
  };
}

/** The same as `npm run dev:demo`. Here React also reports mistakes in the markup. */
async function serveDevelopment() {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({
    root: ROOT,
    configFile: CONFIG,
    mode: 'demo',
    logLevel: 'warn',
    // Nobody who saves a file may interrupt the walk.
    server: { host: '127.0.0.1', port: 5190, watch: null, hmr: false },
  });
  await vite.listen();
  return { url: vite.resolvedUrls.local[0], close: () => vite.close() };
}

module.exports = { serveBuild, serveDevelopment };
