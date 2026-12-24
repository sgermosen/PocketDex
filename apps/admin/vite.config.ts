import type { IncomingMessage, ServerResponse } from 'node:http';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';

/** Nothing but our own files may run or be loaded. Only for builds: the dev server needs inline scripts. */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

const contentPolicy = (): Plugin => ({
  name: 'content-policy',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' },
  ],
});

type Handler = (req: IncomingMessage, res: ServerResponse) => Promise<void>;

/** `npm run dev:demo`: answers the admin API from memory, see test/fake-server.ts. */
const demoServer = (): Plugin => ({
  name: 'demo-server',
  async config() {
    // Not a normal import, because a real build has to work without the folder of the tests.
    const file = new URL('./test/fake/asset-key.ts', import.meta.url).href;
    const { demoAssetKey } = (await import(file)) as typeof import('./test/fake/asset-key.ts');
    return { define: { 'import.meta.env.VITE_ASSET_KEY': JSON.stringify(demoAssetKey().publicKey) } };
  },
  configureServer(server) {
    let handler: Promise<Handler> | undefined;
    const load = async (): Promise<Handler> => {
      const fake = await server.ssrLoadModule('/test/fake-server.ts');
      return (fake.createDemoHandler as () => Handler)();
    };
    server.middlewares.use((req, res, next) => {
      if (!/^\/(admin\/api|v1)\//.test(req.url ?? '')) return next();
      handler ??= load();
      handler.then((answer) => answer(req, res)).catch(next);
    });
  },
});

export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  const api = loadEnv(mode, process.cwd(), 'ADMIN_').ADMIN_API_URL ?? 'http://localhost:8787';
  return {
    // Works under any address, for example https://play.example.com/admin/
    base: './',
    plugins: [react(), contentPolicy(), ...(demo ? [demoServer()] : [])],
    server: {
      ...(demo ? {} : { proxy: { '/admin/api': api, '/v1': api } }),
      // The walk-through must not be interrupted when somebody saves a file.
      ...(process.env.CONSOLE_STILL ? { watch: null, hmr: false } : {}),
    },
    build: { target: 'es2023', sourcemap: true, chunkSizeWarningLimit: 900 },
  };
});
