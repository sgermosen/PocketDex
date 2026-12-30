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
/** In Europe and in America. A sheet of A4 is 595 points wide, one of Letter 612. */
const PAPER = ['A4', 'Letter'] as const;
type Paper = (typeof PAPER)[number];
const LANGUAGES = { English: '', Spanish: 'es/' } as const;
const SMALLEST_LETTERS_PT = 9;
/** A fridge door is read at the length of an arm. */
const RULES_PT = 14;
/** Trebuchet is not free, and every computer has another letter in its place. So the test brings one of the app that is about as wide. */
const LETTERS = [
  ['normal', 'Nunito-SemiBold'],
  ['bold', 'Nunito-ExtraBold'],
].map(([weight, name]) => {
  const file = readFileSync(join(repository, `apps/mobile/assets/fonts/${name}.ttf`)).toString('base64');
  return `@font-face { font-family: "Trebuchet MS"; font-weight: ${weight}; src: url(data:font/ttf;base64,${file}); }`;
});
/** The width of A4 between margins of 14 mm. */
const SHEET_PX = 687;
/** Points in a pixel of the browser. */
const PT = 72 / 96;

let folder: string;
let browser: Browser;

/** The pages are made in a copy: whatever lies in infra/site on this computer stays, and its operator.env has no say. */
beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'first-walk-'));
  for (const name of [
    'brand.json',
    'docs/legal',
    'infra/pages.css',
    'infra/pages.mjs',
    'tools/legal-texts.mjs',
    'tools/started.mjs',
  ])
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
  await page.addStyleTag({ content: LETTERS.join('\n') });
  await page.addStyleTag({ path: join(site, 'style.css') });
  return page;
}
/** The paper of every sheet that comes out of the printer. */
async function print(page: Page, format: Paper, margin?: string): Promise<Paper[]> {
  const margins = margin && { margin: { top: margin, right: margin, bottom: margin, left: margin } };
  const pdf = (await page.pdf({ format, ...(margins || { preferCSSPageSize: true }) })).toString('latin1');
  return [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) /g)].map(([, width]) => (Number(width) < 604 ? 'A4' : 'Letter'));
}

describe.each(Object.entries(LANGUAGES))('"Before the first walk" on paper, in %s', (_, prefix) => {
  it.each(PAPER)('is one sheet of %s', async (format) => {
    const page = await open(`${prefix}first-walk`);
    expect(await print(page, format)).toEqual([format]);
    // the counting itself: with its long table twice it needs a second one
    await page.evaluate(() => {
      const table = [...document.querySelectorAll('.table')].at(-1);
      table?.after(table.cloneNode(true));
    });
    expect(await print(page, format)).toEqual([format, format]);
  });

  it.each(PAPER)('is one sheet of %s for a browser that has margins of its own', async (format) => {
    const page = await open(`${prefix}first-walk`);
    await page.evaluate(() => {
      for (const sheet of document.styleSheets)
        for (const media of sheet.cssRules)
          if (media instanceof CSSMediaRule)
            for (let at = media.cssRules.length - 1; at >= 0; at--)
              if (media.cssRules[at] instanceof CSSPageRule) media.deleteRule(at);
    });
    expect(await print(page, format, '0.4in')).toEqual([format]);
  });

  it('has no letters that a grandparent cannot read, and nothing is cut on the right', async () => {
    const page = await open(`${prefix}first-walk`);
    await page.emulateMedia({ media: 'print' });
    await page.setViewportSize({ width: SHEET_PX, height: 900 });
    const { smallest, rules, tooWide } = await page.evaluate(() => {
      const all = [...document.querySelectorAll('main, main *')];
      return {
        rules: [...document.querySelectorAll('.table')[0]!.querySelectorAll('strong')].map((rule) =>
          Number.parseFloat(getComputedStyle(rule).fontSize),
        ),
        smallest: Math.min(...all.map((part) => Number.parseFloat(getComputedStyle(part).fontSize))),
        tooWide: all.filter((part) => part.scrollWidth > part.clientWidth && part.clientWidth > 0).length,
      };
    });
    expect(smallest * PT).toBeGreaterThanOrEqual(SMALLEST_LETTERS_PT);
    expect(rules.map((size) => Math.round(size * PT))).toEqual([RULES_PT, RULES_PT, RULES_PT]);
    expect(tooWide).toBe(0);
  });

  it('keeps a number and its degrees together, and has a line to write the own number on', async () => {
    const page = await open(`${prefix}first-walk`);
    const text = await page.evaluate(() => document.querySelector('main')!.textContent);
    expect(text).toMatch(/32\u00a0°C/);
    expect(text).not.toMatch(/\d °/);
    expect(text).not.toContain('......');
    expect(await page.locator('p .write').count()).toBe(1);
  });
});
