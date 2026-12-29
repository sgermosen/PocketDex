/** Ports and folders of a run. Every checkout has its own, so that several people and agents can test on one machine at the same time. */
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const root = fileURLToPath(new URL('../../', import.meta.url));
const checkout = createHash('sha256').update(root).digest().readUInt16BE(0) % 5_000;
const first = Number(process.env.E2E_PORT || 20_000 + checkout * 3);

export const ports = { app: first, api: first + 1, admin: first + 2 };
export const urls = {
  app: `http://localhost:${ports.app}`,
  api: `http://localhost:${ports.api}`,
  admin: `http://localhost:${ports.admin}`,
};
/** Everything that a run writes, apart from the pictures in .shots. Runs at the same time in one checkout: E2E_PORT=30100 npm run e2e -- album */
const own = `${root}.data/e2e/${first}/`;
export const folders = {
  /** The exported app. */
  site: `${own}site`,
  /** Files of the server, for example its mails. */
  server: `${own}server`,
  /** What Playwright keeps of a failed test. */
  results: `${own}results`,
};
