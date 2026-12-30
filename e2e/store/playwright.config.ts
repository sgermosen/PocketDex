/**
 * All pictures for the pages of both stores, from the version that lies here. docs/store/PICTURES.md says what each of them shows, and why.
 *   npm run store:pictures                              everything, half an hour and more without a graphics card
 *   npm run store:pictures -- --project=iphone -g 3     one of them, in both languages
 *   STORE_DRAFT=1 npm run store:pictures -- -g 3        small and quick, to look at a state
 * They lie in .data/store/<version>/<language>/<store>/1.png and are not in git.
 */
import { defineConfig } from '@playwright/test';
import base from '../playwright.config.ts';
import { PATIENCE } from '../support/game.ts';
import { root } from '../support/ports.mjs';
import type { Shape } from './frame.ts';
import { partsOf, SHAPES } from './frame.ts';

const draft = !!process.env.STORE_DRAFT;

export default defineConfig({
  ...base,
  testDir: '.',
  testMatch: '*.pictures.ts',
  testIgnore: [],
  // three pixels per point on a computer that draws by hand
  timeout: 420_000 * PATIENCE,
  expect: { timeout: 60_000 * PATIENCE },
  fullyParallel: false,
  reporter: 'list',
  webServer: { ...(base.webServer as object), command: 'node e2e/support/stand.mjs', cwd: root },
  projects: [
    ...Object.entries(SHAPES as Record<string, Shape>).map(([name, shape]) => ({
      name,
      testMatch: 'eight.pictures.ts',
      ...(shape.only ? { grep: new RegExp(`(^| )(${shape.only.join('|')}) · `) } : {}),
      use: { viewport: partsOf(shape).app, deviceScaleFactor: draft ? 1 : shape.scale },
    })),
    {
      name: 'rest',
      testMatch: 'rest.pictures.ts',
      use: { viewport: { width: 440, height: 956 }, deviceScaleFactor: draft ? 1 : 3 },
    },
  ],
});
