/**
 * The real app in headless Chromium against a real server. How to write a test: docs/guides/ADD_A_SCREEN.md, section "The flow in the browser".
 *   npm run e2e                     everything
 *   npm run e2e -- album            only files whose name contains "album"
 *   npm run e2e -- album -g "new"   only tests whose title contains "new"
 *   E2E_PORT=30100 npm run e2e -- album   a second run at the same time in the same checkout
 * Pictures of every state: .shots/<file>/<name>.<language>.png
 */
import { defineConfig } from '@playwright/test';
import { SIZES } from './support/game.ts';
import { folders, urls } from './support/ports.mjs';

const ci = !!process.env.CI;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: folders.results,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  // the 3D engine draws without a graphics card and needs a processor of its own
  workers: ci ? 2 : 1,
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
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] },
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
