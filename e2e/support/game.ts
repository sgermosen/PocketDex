/**
 * What a test needs to play: a phone with the game on it, hands, a clock and a camera.
 *
 *   test('a new friend moves into the album', async ({ game }) => {
 *     await game.open({ age: 'kid' });
 *     await game.do((g) => g.give([{ type: 'creature', speciesId: 'snoozle' }]));
 *     await game.do((g) => g.nav.push('album'));
 *     await game.picture('one-friend');
 *     await game.tap('Dozibel');
 *   });
 *
 * All controls inside of the app: apps/mobile/src/debug/controls.ts.
 */
import { appendFileSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import type { AgeBand } from '@game/core';
import type { BrowserContext, JSHandle, Locator, Page } from '@playwright/test';
import { test as base, expect } from '@playwright/test';
import type { GameControls } from '../../apps/mobile/src/debug/controls.ts';
import { complaints } from './friendly.ts';
import { waits } from './phone-layout/waits.ts';
import { unlikeOnAPhone } from './phone-layout.ts';
import { folders, root } from './ports.mjs';

/** The machines of GitHub draw the 3D picture about three times as slowly as ours. Every test gets that much more time there. */
export const PATIENCE = process.env.CI ? 3 : 1;

/** Points, as the app sees them. small = the smallest phone that we support. */
export const SIZES = {
  phone: { width: 390, height: 844 },
  small: { width: 320, height: 568 },
  /** The most common width of Android phones: too wide for the rules of a small phone, and narrower than the pictures we draw for. */
  android: { width: 360, height: 780 },
  wide: { width: 430, height: 932 },
  tablet: { width: 820, height: 1180 },
  /** A phone that folds: closed, open like a book, and open to both sides. */
  closed: { width: 400, height: 640 },
  book: { width: 840, height: 1120 },
  square: { width: 840, height: 840 },
} as const;
export type Size = keyof typeof SIZES;

export interface OpenOptions {
  /** new = nobody has played on this phone yet, the welcome comes first. guest (default) = knows the introduction. */
  as?: 'new' | 'guest';
  age?: AgeBand;
  /** Local time of the phone. Default: a Saturday afternoon in May without a festival. */
  at?: string;
  size?: Size;
  /** The text size of the phone. 1 = as drawn, 2 = the largest letters of most phones. */
  letters?: number;
  /**
   * With the 3D picture behind the screens. Costs about ten seconds per scene, because this computer has no graphics card. Without it (default)
   * a painted sky is there: right for flows, and a proof that they work without touching the picture. Take true for pictures that people judge.
   */
  stage?: boolean;
}
export interface PictureOptions {
  /** More sizes of the same state. */
  also?: Size[];
  /** Both languages (default), or only the one that is on. */
  languages?: Array<'en' | 'es'>;
  /** Complaints of the look-over that are right in this state, with the reason beside them in the test. */
  fine?: RegExp[];
}

/** Noise that no player can see: of the 3D engine, and of a browser that reports every lost connection. */
const NOISE = [
  /WebSocket connection to '.*' failed/,
  /GL Driver Message/,
  /GPU stall/,
  /net::ERR_(CONNECTION_REFUSED|INTERNET_DISCONNECTED)/,
  /Failed to load resource/,
];

export class Game {
  readonly page: Page;
  readonly trouble: string[] = [];
  readonly #folder: string;

  constructor(page: Page, folder: string) {
    this.page = page;
    this.#folder = folder;
    page.on('pageerror', (error) => this.trouble.push(`The app threw: ${error.stack ?? error.message}`));
    page.on('console', (message) => {
      const text = message.text();
      if (message.type() === 'error' && !NOISE.some((n) => n.test(text)))
        this.trouble.push(`The app complained: ${text.slice(0, 1_000)}`);
    });
  }

  /** A phone that knows nothing of this game. A second time in the same test it is another phone; reopen() is the same one. */
  async open(options: OpenOptions = {}): Promise<void> {
    const { as = 'guest', age = 'adult', at = '2026-05-30T15:00', size, letters = 1, stage = false } = options;
    if (size) await this.page.setViewportSize(SIZES[size]);
    await this.forget();
    await this.page.goto(stage ? '/' : '/?sky');
    await this.ready();
    await this.do((g, time) => g.setTime(time), at);
    if (letters !== 1) await this.do((g, times) => g.letters(times), letters);
    if (as === 'guest') await this.do((g, ageBand) => g.guest({ ageBand }), age);
  }
  /**
   * The same phone after the app was closed and opened again. Its clock goes on: a new page alone would begin today, long after this walk.
   * stage: true brings the 3D picture. Whoever plays in front of the sky first does not wait for the scenery of a whole globe.
   */
  async reopen({ stage = false }: Pick<OpenOptions, 'stage'> = {}): Promise<void> {
    await this.do((g) => g.save());
    const ahead = await this.do((g) => g.now() - Date.now());
    await this.page.addInitScript((ms) => {
      const now = Date.now.bind(Date);
      Date.now = () => now() + ms;
    }, ahead);
    if (stage) await this.page.goto('/');
    else await this.page.reload();
    await this.ready();
  }
  /** Whether the phone before had written its game down already is a matter of milliseconds, and then the next one was not new. */
  private async forget(): Promise<void> {
    const { protocol, origin } = new URL(this.page.url());
    if (!protocol.startsWith('http')) return;
    // an app that is still open would write everything down once more
    await this.page.goto('about:blank');
    const memory = await this.page.context().newCDPSession(this.page);
    await memory.send('Storage.clearDataForOrigin', { origin, storageTypes: 'local_storage,indexeddb' });
    await memory.detach();
  }
  private async ready(): Promise<void> {
    await this.page.waitForFunction(() => globalThis.__game?.ready(), null, { timeout: 60_000 });
  }

  /** Runs a piece of code inside of the app with its test controls: await game.do((g, id) => g.nav.push('species', { id }), 'snoozle') */
  async do<R>(work: (controls: GameControls) => R | Promise<R>): Promise<R>;
  async do<R, A>(work: (controls: GameControls, argument: A) => R | Promise<R>, argument: A): Promise<R>;
  async do(work: (controls: GameControls, argument?: unknown) => unknown, argument?: unknown): Promise<unknown> {
    const controls = (await this.page.evaluateHandle(() => globalThis.__game)) as JSHandle<GameControls>;
    return controls.evaluate(work as (controls: GameControls, argument: unknown) => unknown, argument);
  }
  /** The whole state of the app as plain data. */
  state(): Promise<ReturnType<GameControls['state']>> {
    return this.do((g) => g.state());
  }

  /** What can be touched, by the name that a screen reader says. */
  control(name: string | RegExp): Locator {
    const roles = ['button', 'link', 'switch', 'checkbox', 'radio', 'tab', 'slider', 'menuitem'] as const;
    return roles
      .map((role) => this.page.getByRole(role, { name }))
      .reduce((all, one) => all.or(one))
      .filter({ visible: true });
  }
  async tap(name: string | RegExp): Promise<void> {
    await this.control(name).first().click();
  }
  /**
   * Lays one finger on each of these places at the same time, and lifts all of them after a while. Whoever holds on until something
   * happens says what it is: on a busy machine three heartbeats last longer than on a clock. A page that has just come does not hear
   * anybody for a blink (`FirstMoments`): a tap waits for that by itself, these fingers have to be told.
   */
  async hold(names: Array<string | RegExp>, until: number | (() => Promise<unknown>)): Promise<void> {
    await expect(this.page.getByTestId('first-moments').filter({ visible: true })).toHaveCount(0);
    const touchPoints: Array<{ x: number; y: number; id: number }> = [];
    for (const [id, name] of names.entries()) {
      const box = await this.control(name).first().boundingBox();
      if (!box) throw new Error(`"${name}" is not on the screen`);
      touchPoints.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, id });
    }
    const hand = await this.page.context().newCDPSession(this.page);
    for (let i = 1; i <= touchPoints.length; i++)
      await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoints.slice(0, i) });
    await (typeof until === 'number' ? this.page.waitForTimeout(until) : until());
    await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await hand.detach();
  }
  text(words: string | RegExp): Locator {
    return this.page.getByText(words).filter({ visible: true }).first();
  }
  /** Waits until this screen is on top. */
  async at(screen: string): Promise<void> {
    await expect
      .poll(() => this.do((g) => g.state().screen), { message: `the screen "${screen}" should be open` })
      .toBe(screen);
  }

  /**
   * Takes a picture of this state in both languages, and looks it over: every control has a name and is big enough for a small thumb,
   * no text is cut, nothing sticks out, no text is missing. The picture is for people: look at it before you say that a screen is finished.
   */
  async picture(name: string, { also = [], languages = ['en', 'es'], fine = [] }: PictureOptions = {}): Promise<void> {
    mkdirSync(this.#folder, { recursive: true });
    const before = this.page.viewportSize();
    const language = await this.do((g) => g.stores.device.getState().settings.locale);
    const wrong: string[] = [];
    for (const size of [null, ...also]) {
      if (size) await this.page.setViewportSize(SIZES[size]);
      for (const tongue of languages) {
        await this.do((g, locale) => g.stores.device.getState().change({ locale }), tongue);
        await this.settled();
        await this.page.screenshot({
          path: join(this.#folder, `${[name, size, tongue].filter(Boolean).join('.')}.png`),
        });
        for (const complaint of await complaints(this.page))
          if (!fine.some((f) => f.test(complaint))) wrong.push(`${size ?? 'phone'}, ${tongue}: ${complaint}`);
        await this.#unlike(`${name}, ${size ?? 'phone'}, ${tongue}`, fine);
      }
    }
    await this.do((g, locale) => g.stores.device.getState().change({ locale }), language);
    if (before) await this.page.setViewportSize(before);
    // a fast machine measures the next thing before everything is back in its place, and then a finger lands beside it. After a change of
    // the size a list takes whatever moves it within half a second for the phone and not for a finger (ui/surfaces/same-place.ts)
    await this.settled(also.length ? 700 : 300);
    expect(wrong, `picture "${name}"`).toEqual([]);
  }
  /**
   * One picture of this state exactly as it is, for whoever has turned the phone into something that `picture` does not know. It has to lie still:
   * settled() comes first. It is laid out as a phone does it, too.
   */
  async photo(name: string, { fine = [] }: Pick<PictureOptions, 'fine'> = {}): Promise<void> {
    mkdirSync(this.#folder, { recursive: true });
    await this.page.screenshot({ path: join(this.#folder, `${name}.png`) });
    await this.#unlike(name, fine);
  }
  /** What a phone would lay out in another way is only written down as long as the list is not empty (T-271). */
  async #unlike(picture: string, fine: RegExp[]): Promise<void> {
    const all = await unlikeOnAPhone(this.page).catch((error: Error) => [`the tool gave up: ${error.message}`]);
    const found = all.filter((what) => !fine.some((f) => f.test(what)) && !waits(what));
    for (const what of found) {
      appendFileSync(join(this.#folder, 'unlike-on-a-phone.txt'), `${what} | ${picture}\n`);
      // the complete run brings no files home, only its log
      console.log(`≠ ${basename(this.#folder)}: ${what} | ${picture}`);
    }
  }
  /**
   * Waits until the last model is in the 3D picture and the camera stands still. longer = and so many seconds of the stage more. How long a machine
   * without a graphics card draws at it says nothing about the game: `seconds` are those of a quick one.
   */
  async everythingOnStage({
    seconds = 40,
    longer = true,
  }: {
    seconds?: number;
    longer?: number | true;
  } = {}): Promise<void> {
    const there = await this.do((g, [ms, more]) => g.stage(ms, more), [seconds * 1_000 * PATIENCE, longer] as const);
    expect(there, 'the scene should be ready').toBe(true);
  }
  /** Models are loaded, letters are there, panels have finished their way, and a touch counts: also one that does not wait like tap(). */
  async settled(ms = 700): Promise<void> {
    await this.do((g) => g.stage(20_000));
    // a page that has gone to sleep below another one keeps its shield until it wakes up again
    const shields = this.page.getByTestId('first-moments').filter({ visible: true });
    await expect(shields, 'a touch should count').toHaveCount(0);
    await this.page.evaluate(() => document.fonts.ready.then(() => undefined));
    await this.page.waitForTimeout(ms);
  }

  /**
   * After a red test: why, and what was on the screen. Nobody can look at a machine of GitHub, and "not found" alone explains nothing. A run
   * that is cut off never comes to its list of errors, so the first line of the error stands here as well.
   */
  async whatWasThere(title: string, error?: string): Promise<void> {
    const name = `red-${
      title
        .toLowerCase()
        .match(/[a-z0-9]+/g)
        ?.join('-')
        .slice(0, 60) ?? 'test'
    }`;
    mkdirSync(this.#folder, { recursive: true });
    await this.page.screenshot({ path: join(this.#folder, `${name}.png`), timeout: 20_000 }).catch(() => {});
    const seen = await Promise.race([
      this.page
        .evaluate(() => ({
          screen: globalThis.__game?.state().screen,
          marks: [...document.querySelectorAll('[data-testid]')]
            .filter((one) => one.checkVisibility())
            .map((one) => one.getAttribute('data-testid')),
          // biome-ignore lint/performance/useDomNodeTextContent: only what somebody could read, not what is hidden
          words: document.body.innerText,
        }))
        .catch((error: Error) => error.message),
      new Promise<string>((done) => setTimeout(done, 20_000, 'the page does not answer')),
    ]);
    const said =
      typeof seen === 'string'
        ? seen
        : `${seen.screen} · ${[...new Set(seen.marks)].join(' ')} · ${seen.words.replace(/\s+/g, ' ').slice(0, 600)}`;
    const why = stripVTControlCharacters(error ?? '')
      .split('\n')[0]
      ?.trim();
    console.log(`✘ When "${title}" stopped: ${why ? `${why} · ` : ''}${said}`);
  }

  /** The newest mail of the test server for this address, for links that confirm something. */
  mail(address: string): string {
    const folder = join(folders.server, 'mail');
    const mails = readdirSync(folder)
      .sort()
      .reverse()
      .map((file) => readFileSync(join(folder, file), 'utf8'));
    const found = mails.find((text) => text.startsWith(`To: ${address}\n`));
    if (!found) throw new Error(`The server has sent no mail to ${address}`);
    return found;
  }
}

interface Fixtures {
  /** The first phone. */
  game: Game;
  /** One more phone with its own memory, for example of the child or of another family. */
  anotherPhone: (options?: OpenOptions) => Promise<Game>;
}

export const test = base.extend<Fixtures>({
  game: async ({ page }, use, info) => {
    const game = new Game(page, join(root, '.shots', basename(info.file, '.spec.ts')));
    await use(game);
    if (info.status !== info.expectedStatus) await game.whatWasThere(info.title, info.error?.message);
    expect(game.trouble, 'nothing may go wrong behind the scenes').toEqual([]);
  },
  anotherPhone: async ({ browser }, use, info) => {
    const contexts: BrowserContext[] = [];
    const games: Game[] = [];
    await use(async (options) => {
      const context = await browser.newContext(info.project.use);
      contexts.push(context);
      const game = new Game(await context.newPage(), join(root, '.shots', basename(info.file, '.spec.ts')));
      games.push(game);
      await game.open(options);
      return game;
    });
    if (info.status !== info.expectedStatus)
      for (const [i, game] of games.entries())
        await game.whatWasThere(`${info.title}, phone ${i + 2}`, info.error?.message);
    for (const context of contexts) await context.close();
    expect(
      games.flatMap((g) => g.trouble),
      'nothing may go wrong behind the scenes',
    ).toEqual([]);
  },
});
const giveTime = test.setTimeout;
test.setTimeout = (ms) => giveTime(ms * PATIENCE);

export { expect };
