/** The scenes of the film. `npm run store:film` starts it: see make-film.ts. */
import { defineConfig } from '@playwright/test';
import { root } from '../support/ports.mjs';
import { APP } from './film.ts';
import pictures from './playwright.config.ts';

export default defineConfig({
  ...pictures,
  testMatch: '*.film.ts',
  // a second of film takes about a minute, and the globe is built before
  timeout: 45 * 60_000,
  webServer: { ...(pictures.webServer as object), command: 'node e2e/support/stand.mjs', cwd: root },
  projects: [{ name: 'film', use: { viewport: APP, deviceScaleFactor: 1 } }],
});
