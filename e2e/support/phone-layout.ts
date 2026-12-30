/**
 * What a phone would lay out in another way than this browser, and every line of words that would be a dot there: one sentence for each, nothing when all
 * is well.
 * React Native has habits that browsers do not have (docs/ARCHITECTURE.md, section 3): a page that is perfect in its picture can be empty on a phone.
 *
 *   expect(await unlikeOnAPhone(game.page)).toEqual([]);
 *
 * What it cannot see: letters that a phone draws in another width, the edges of a real phone (camera, clock), and everything that is no layout.
 */
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { build } from 'esbuild';

declare global {
  var __layOutAsOnAPhone: (options?: { toys?: boolean }) => Promise<{ known: number; unlike: string[] }>;
}

let script: Promise<string> | null = null;
async function pack(): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('phone-layout/page.mjs', import.meta.url))],
    bundle: true,
    format: 'iife',
    write: false,
  });
  return outputFiles[0]!.text;
}

/** toys: false = as if the toys had no rules of their own (apps/mobile/src/ui/controls/Toy.tsx). */
export async function unlikeOnAPhone(page: Page, options: { toys?: boolean } = {}): Promise<string[]> {
  if (!(await page.evaluate(() => '__layOutAsOnAPhone' in globalThis))) {
    script ??= pack();
    await page.addScriptTag({ content: await script });
  }
  const { known, unlike } = await page.evaluate((options) => globalThis.__layOutAsOnAPhone(options), options);
  // whoever reads nothing finds nothing wrong, and that must not look like a yes
  if (known < 20)
    throw new Error(`Only ${known} elements have told how a phone would lay them out. Every page has more`);
  return unlike;
}
