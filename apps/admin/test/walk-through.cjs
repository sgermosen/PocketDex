/**
 * Walks through the whole console in a real browser, against the fake server.
 *
 *   npm run walk -w @game/admin                 the built console, as it is deployed
 *   npm run walk -w @game/admin -- --dev        the development server, where React reports more mistakes
 *   npm run walk -w @game/admin -- --only team  only flows and tours whose name contains "team"
 *
 * Pictures of every page end up in apps/admin/.shots/ (not in git). Needs the Chromium of Playwright.
 */
const { rmSync } = require('node:fs');
const { join } = require('node:path');
const { chromium } = require('playwright');
const { serveBuild, serveDevelopment } = require('./walk/serve.cjs');
const { tour } = require('./walk/tour.cjs');
const { Visitor } = require('./walk/visitor.cjs');
const { flows: basics } = require('./walk/flows-basics.cjs');
const { flows: families } = require('./walk/flows-families.cjs');
const { flows: game } = require('./walk/flows-game.cjs');

const args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : '';
const pictures = join(__dirname, '../.shots');

const LOOKS = [
  { name: 'wide-light', size: [1440, 900], theme: 'light' },
  { name: 'wide-dark', size: [1440, 900], theme: 'dark' },
  { name: 'tablet-light', size: [1024, 768], theme: 'light' },
  { name: 'tablet-dark', size: [1024, 768], theme: 'dark' },
  { name: 'portrait-light', size: [768, 1024], theme: 'light' },
];

const tours = Object.fromEntries(
  LOOKS.map(({ name, ...look }) => [
    `tour-${name}`,
    async (browser, options) => {
      const visitor = await Visitor.start(browser, { ...options, ...look, role: 'owner' });
      await tour(visitor, name);
      await visitor.stop();
    },
  ]),
);

async function main() {
  // The tours come first, because the flows change the invented data.
  const all = Object.entries({ ...tours, ...basics, ...families, ...game }).filter(([name]) => name.includes(only));
  if (!only) rmSync(pictures, { recursive: true, force: true });
  const site = await (args.includes('--dev') ? serveDevelopment() : serveBuild());
  const browser = await chromium.launch();
  const failed = [];
  try {
    for (const [name, walk] of all) {
      const start = performance.now();
      const context = browser.contexts().length;
      try {
        await walk(browser, { url: site.url, pictures });
        console.log(`ok      ${name} (${((performance.now() - start) / 1000).toFixed(1)} s)`);
      } catch (error) {
        failed.push(name);
        console.log(`FAILED  ${name}\n${String(error.stack).slice(0, 2500)}`);
        const [page] = browser.contexts().at(-1)?.pages() ?? [];
        await page?.screenshot({ path: join(pictures, `failed-${name}.png`) });
        for (const left of browser.contexts().slice(context)) await left.close();
      }
    }
  } finally {
    await browser.close();
    await site.close();
  }
  console.log(failed.length ? `${failed.length} of ${all.length} failed` : `All ${all.length} are fine`);
  process.exitCode = failed.length ? 1 : 0;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
