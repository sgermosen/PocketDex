/**
 * The real app in headless Chromium against a real server. How to write a test: docs/guides/ADD_A_SCREEN.md, section "The flow in the browser".
 *   npm run e2e                     everything
 *   npm run e2e -- album            only files whose name contains "album"
 *   npm run e2e -- album -g "new"   only tests whose title contains "new"
 *   E2E_PORT=30100 npm run e2e -- album   a second run at the same time in the same checkout
 * Pictures of every state: .shots/<file>/<name>.<language>.png
 */
import { defineConfig } from '@playwright/test';
import { PATIENCE, SIZES } from './support/game.ts';
import { folders, urls } from './support/ports.mjs';

const ci = !!process.env.CI;

// a test does not learn what -g has asked for, but it inherits the environment (everybody.spec.ts plays only these screens)
const at = process.argv.findIndex((word) => /^(-g|--grep)(=|$)/.test(word));
if (at > 0) process.env.E2E_ASKED = process.argv[at]!.split('=')[1] ?? process.argv[at + 1];

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  // try-*.spec.ts: a scratch test that somebody has sent to a machine of GitHub (npm run look). It is in git for a few minutes, and no check plays it
  testIgnore: ci && !process.env.LOOK ? '**/try-*' : [],
  outputDir: folders.results,
  // pictures of one 3D scene in three sizes take four and a half minutes on a machine of GitHub
  timeout: 120_000 * PATIENCE,
  expect: { timeout: 15_000 * PATIENCE },
  // the 3D engine draws without a graphics card and needs all processors for itself
  workers: 1,
  // on GitHub several machines share the tests: this way each of them gets the same number, not the same number of files
  fullyParallel: ci,
  forbidOnly: ci,
  // a test that fails sometimes is a mistake in the game or in the test, and both have to be repaired
  retries: 0,
  reporter: ci ? [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]] : 'list',
  use: {
    baseURL: urls.app,
    viewport: SIZES.phone,
    hasTouch: true,
    locale: 'en-US',
    timezoneId: 'Europe/Madrid',
    // WebGL without a graphics card. Never --use-angle=swiftshader: it lets the same slow stand-in draw every page as well, letters and all, and a
    // page on which something moves takes minutes for the pictures that take seconds without it (measured, see T-268)
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
  },
  webServer: {
    command: 'node e2e/support/stand.mjs',
    cwd: '..',
    // the stand stops by itself when this process is gone, even after a hard stop
    env: { E2E_OWNER: String(process.pid) },
    url: `${urls.app}/__ready`,
    timeout: 300_000,
    reuseExistingServer: false,
    stdout: 'pipe',
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
  },
});
