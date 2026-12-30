/**
 * "Before the first walk" calls itself one page, for the door of the fridge. Whoever adds a line sees it in the text and not on paper: this test prints it,
 * in both languages, on the paper of Europe and on that of America. No room any more? Less air in `@media print` of infra/pages.css, never a safety line less.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { type Browser, chromium, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const repository = fileURLToPath(new URL('../../', import.meta.url));
const PAPER = { A4: 210, Letter: 215.9 } as const;
const LANGUAGES = { English: '', Spanish: 'es/' } as const;
const SMALLEST_LETTERS_PT = 9;
const px = (mm: number): number => (mm * 96) / 25.4;

let folder: string;
let browser: Browser;

/** The pages are made in a copy: whatever lies in infra/site on this computer stays, and its operator.env has no say. */
beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'first-walk-'));
  for (const name of ['brand.json', 'docs/legal', 'infra/pages.css', 'infra/pages.mjs', 'tools/legal-texts.mjs'])
    cpSync(join(repository, name), join(folder, name), { recursive: true });
  writeFileSync(join(folder, 'infra/operator.env'), 'SAFETY_EMAIL=safety@a-website-with-a-long-name.org\n');
  execFileSync(process.execPath, [join(folder, 'infra/pages.mjs'), '--draft']);
  browser = await chromium.launch();
}, 60_000);
afterAll(async () => {
  await browser?.close();
  rmSync(folder, { recursive: true, force: true });
});

async function open(address: string): Promise<Page> {
  const page = await browser.newPage();
  const site = join(folder, 'infra/site');
  const html = readFileSync(join(site, address, 'index.html'), 'utf8');
  await page.setContent(html.replace(/<link rel="stylesheet"[^>]*>/, ''));
  await page.addStyleTag({ path: join(site, 'style.css') });
  return page;
}
const sheets = async (page: Page, format: keyof typeof PAPER): Promise<number> =>
  (await page.pdf({ format, preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;

describe.each(Object.entries(LANGUAGES))('"Before the first walk" on paper, in %s', (_, prefix) => {
  it.each(Object.keys(PAPER) as (keyof typeof PAPER)[])('is one sheet of %s', async (format) => {
    const page = await open(`${prefix}first-walk`);
    expect(await sheets(page, format)).toBe(1);
    // and it is really counted: with everything twice there is a second one
    await page.evaluate(() => document.querySelector('main')?.append(...document.querySelectorAll('main .table')));
    await page.evaluate(() => {
      for (const table of [...document.querySelectorAll('main .table')]) table.after(table.cloneNode(true));
    });
    expect(await sheets(page, format)).toBeGreaterThan(1);
  });

  it('has no letters that a grandparent cannot read, and nothing is cut on the right', async () => {
    const page = await open(`${prefix}first-walk`);
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: Math.floor(px(PAPER.A4 - 2 * 14)), height: 900 });
    const { smallest, tooWide } = await page.evaluate(() => {
      const all = [...document.querySelectorAll('main, main *')];
      return {
        smallest: Math.min(...all.map((part) => Number.parseFloat(getComputedStyle(part).fontSize))),
        tooWide: all.filter((part) => part.scrollWidth > part.clientWidth && part.clientWidth > 0).length,
      };
    });
    expect((smallest * 72) / 96).toBeGreaterThanOrEqual(SMALLEST_LETTERS_PT);
    expect(tooWide).toBe(0);
  });
});
