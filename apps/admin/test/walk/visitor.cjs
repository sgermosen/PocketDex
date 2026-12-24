/** One person with one browser window: signs in, opens pages, takes pictures and notices everything that is wrong. */
const assert = require('node:assert/strict');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { inspectPage } = require('./inspect.cjs');

const PASSWORD = 'lanterns-glow-softly';
const CODE = '123456';
const EMAILS = {
  owner: 'olive@example.com',
  editor: 'edda@example.com',
  support: 'sami@example.com',
  viewer: 'vera@example.com',
  newcomer: 'nils@example.com',
};

class Visitor {
  constructor(page, options) {
    this.page = page;
    this.url = options.url;
    this.pictures = options.pictures;
    this.problems = [];
    /** Refusals that a flow provokes on purpose; the browser writes each of them into its console. */
    this.expected = [];
    page.setDefaultTimeout(10_000);
    page.on('pageerror', (error) => this.problems.push(`${this.place()}: ${error.message}`));
    page.on('console', (message) => {
      if (!['error', 'warning'].includes(message.type())) return;
      const text = message.text();
      if (this.expected.some((status) => text.includes(`status of ${status}`))) return;
      // Something else on this computer has changed the network. The console repeats such requests by itself.
      if (text.includes('net::ERR_NETWORK_CHANGED')) return;
      this.problems.push(`${this.place()}: ${text.slice(0, 400)}`);
    });
  }

  static async start(browser, { role, theme = 'light', size = [1440, 900], ...options }) {
    const context = await browser.newContext({
      viewport: { width: size[0], height: size[1] },
      colorScheme: theme,
      reducedMotion: 'reduce',
      timezoneId: 'Europe/Berlin',
    });
    const visitor = new Visitor(await context.newPage(), options);
    await visitor.page.goto(visitor.url);
    if (role) await visitor.signIn(role);
    return visitor;
  }

  place() {
    return this.page.url().replace(this.url, '') || 'sign-in';
  }

  /** Runs `action`, during which the server may answer with one of these statuses. */
  async expecting(statuses, action) {
    this.expected = statuses;
    await action();
    await this.settle();
    this.expected = [];
  }

  async signIn(role, { password = PASSWORD, code = CODE } = {}) {
    const { page } = this;
    await page.getByLabel('Email').fill(EMAILS[role]);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('One-time code').fill(code);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.locator('#main, .first-visit').waitFor();
    await this.settle();
  }

  /** Waits until nothing is loading any more. */
  async settle() {
    // A click has to reach the address and the page first.
    await this.page.evaluate(() => new Promise((drawn) => requestAnimationFrame(() => setTimeout(drawn))));
    await this.page.waitForLoadState('networkidle');
    await this.page.waitForFunction(() => !document.querySelector('.skeleton, [aria-busy="true"]'));
    await this.page.evaluate(() => document.fonts.ready.then(() => undefined));
  }

  async open(hash) {
    await this.page.goto(`${this.url}#/${hash}`);
    await this.settle();
  }

  async picture(name, { full = false } = {}) {
    await this.settle();
    if (!this.pictures) return;
    mkdirSync(this.pictures, { recursive: true });
    // A picture of the whole page starts at its top, or what sticks to the window would hang in the middle.
    if (full) await this.page.evaluate(() => window.scrollTo(0, 0));
    await this.page.screenshot({ path: join(this.pictures, `${name}.png`), fullPage: full });
  }

  /** Names, headings, contrast and overflow of what is on the screen now. */
  async inspect() {
    for (const problem of await inspectPage(this.page)) this.problems.push(`${this.place()}: ${problem}`);
  }

  async sees(text) {
    await this.page.getByText(text).first().waitFor();
  }

  async stop() {
    await this.page.context().close();
    assert.deepEqual(this.problems, [], 'The browser reported problems');
  }
}

module.exports = { Visitor, EMAILS, PASSWORD, CODE };
