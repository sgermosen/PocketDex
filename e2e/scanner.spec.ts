/** Two pieces that several features share, as they stand in the gallery: the window that looks for a code, and the legal texts. */
import type { LegalId } from '../apps/mobile/src/contracts/legal.ts';
import type { Permission } from '../apps/mobile/src/contracts/services.ts';
import { LEGAL } from '../apps/mobile/src/generated/legal.ts';
import { complaints } from './support/friendly.ts';
import type { Game, Size } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { goOn, takeTime } from './support/meet.ts';
import { listen, news } from './support/voice.ts';

const LANGUAGES = ['en', 'es'] as const;
const openPage = (game: Game, page: string): Promise<void> =>
  game.do((g, id) => g.nav.push('gallery', { page: id }), page);

/** The phone shows another app, for example its settings, and then the game again. */
const lookAway = (game: Game, away: boolean): Promise<void> =>
  game.page.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, away);

test('whoever cannot read sees what to hold in front of the window, and then the camera again', async ({ game }) => {
  const example = game.page.getByTestId('scan-example');
  const rises = () => example.evaluate((one) => new DOMMatrix(getComputedStyle(one).transform).f);
  await game.open();
  await openPage(game, 'pieces/scanner');
  await expect(example).toHaveCSS('opacity', '1');
  expect(await rises()).toBe(0);
  await expect(example, 'nothing stays in front of the camera').toHaveCSS('opacity', '0');
  expect(await rises()).toBeGreaterThan(10);
  // with the tip it comes back, much sooner than by itself. In calm mode as well, and there it never moves
  await game.do((g) => g.nav.back());
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  await goOn(game);
  await openPage(game, 'pieces/scanner');
  await expect(example).toHaveCSS('opacity', '1');
  await expect(example).toHaveCSS('opacity', '0');
  expect(await rises()).toBe(0);
  await takeTime(game, 0.05);
  await expect(game.text('Hold it a hand’s width away.')).toHaveCSS('opacity', '1');
  await expect(example).toHaveCSS('opacity', '1');
});

test('the window of the scanner knows everything that can happen to a camera', async ({ game }) => {
  const said = await listen(game);
  /** Whoever cannot read hears what the window shows. */
  const hears = (words: RegExp) => expect.poll(async () => (await said()).at(-1)).toMatch(words);
  await game.open();
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  const scanner = game.page.getByTestId('code-scanner');
  const hint = game.text('Hold a code in front of it');

  // nobody has been asked yet: only a finger opens the camera
  await game.do((g) => g.permit('camera', 'unasked'));
  await openPage(game, 'pieces/scanner');
  await expect(game.text('No picture is kept, and none leaves the phone.')).toBeVisible();
  await expect(scanner).toHaveCount(0);
  await hears(/^To read the code this phone looks through its camera\./);
  await game.picture('asks', { also: ['small', 'tablet'] });
  // twenty seconds are one second from now on
  await takeTime(game, 0.05);
  await game.tap('Open the camera');
  await expect(scanner).toBeVisible();
  await expect.poll(said).toContain('Hold a code in front of it');

  // a while without a code, then one that stays in front of the camera
  const tip = game.text('Hold it a hand’s width away.');
  await expect(tip).toHaveCSS('opacity', '0');
  await expect(tip).toHaveCSS('opacity', '1');
  await hears(/^Hold it a hand’s width away\./);
  await takeTime(game, 1);
  await game.picture('looks', { also: ['small', 'tablet'] });
  expect(await game.do((g) => g.scan('https://example.com/a-stranger'))).toBe(true);
  await expect(game.text('Codes so far: 1')).toBeVisible();
  await expect(game.page.getByText('a-stranger')).toHaveCount(0);

  // something else lies above it: the camera closes, and opens again afterwards
  await game.do((g) => g.nav.push('gallery', { page: 'type' }));
  await expect(scanner).toHaveCount(0);
  await game.do((g) => g.nav.back());
  await expect(scanner).toBeVisible();
  await expect(hint).toHaveCSS('opacity', '1');
  await game.do((g) => g.nav.back());

  // the camera is locked, and somebody opens the lock in the settings of the phone
  await game.do((g) => g.permit('camera', 'denied'));
  await openPage(game, 'pieces/scanner');
  await expect(game.control('Open the settings')).toBeVisible();
  await expect(hint, 'there is nothing to point').toHaveCSS('opacity', '0');
  await hears(/^The camera is locked for this app\.$/);
  await expect(news(game, 'The camera is locked for this app.')).toBeVisible();
  await game.picture('locked', { also: ['small'] });
  // a child goes there with its grown-up, everybody else at once
  const visits = () => game.do((g) => g.diary().opened.length);
  await game.do((g) => {
    g.stores.session.setState({ role: 'kid' });
    g.grownUp('no');
  });
  await game.tap('Open the settings');
  await game.do((g) => g.grownUp('yes'));
  await game.tap('Open the settings');
  await expect.poll(visits).toBe(1);
  await game.do((g) => {
    g.stores.session.setState({ role: null });
    g.grownUp('ask');
  });
  await game.tap('Open the settings');
  await expect.poll(visits).toBe(2);
  await lookAway(game, true);
  await game.do((g) => g.permit('camera', 'granted'));
  await expect(scanner).toHaveCount(0);
  await lookAway(game, false);
  await expect(scanner).toBeVisible();
  await game.do((g) => g.nav.back());

  // another app has it
  await game.do((g) => g.permit('camera', 'unavailable'));
  await openPage(game, 'pieces/scanner');
  await expect(game.text('The camera does not open right now.')).toBeVisible();
  await expect(hint).toHaveCSS('opacity', '0');
  await hears(/^The camera does not open right\snow\.$/);
  await game.picture('stuck', { also: ['small'] });
  await game.tap('Try again');
  await expect(game.control('Try again')).toHaveCount(0);
  await expect(game.control('Try again')).toBeVisible();
  await game.do((g) => g.permit('camera', 'granted'));
  await game.tap('Try again');
  await expect(scanner).toBeVisible();
});

test('a first "no" locks nothing, and two taps are one question', async ({ game }) => {
  await game.open();
  // the phone asks, and somebody takes a while with the answer
  await game.do((g) => {
    g.permit('camera', 'unasked');
    const questions: Array<(answer: Permission) => void> = [];
    Object.assign(globalThis, { questions });
    g.services.camera.request = () => new Promise((settle) => questions.push(settle));
  });
  const answer = (says: Permission): Promise<number> =>
    game.page.evaluate((permission) => {
      const { questions } = globalThis as unknown as { questions: Array<(answer: string) => void> };
      for (const settle of questions) settle(permission);
      return questions.length;
    }, says);

  await openPage(game, 'pieces/scanner');
  const button = game.control('Open the camera');
  await button.dblclick();
  await expect(button).toBeDisabled();
  // Android would ask a second time after this "no": nothing is locked yet
  expect(await answer('unasked')).toBe(1);
  await expect(button).toBeEnabled();
  await expect(game.control('Open the settings')).toHaveCount(0);
  await button.click();
  expect(await answer('granted')).toBe(2);
  await expect(game.page.getByTestId('code-scanner')).toBeVisible();
});

/** The part of a long page that begins with these words, in every size and language. Every size breaks the lines elsewhere. */
async function partOfPage(game: Game, name: string, words: Record<(typeof LANGUAGES)[number], string>): Promise<void> {
  for (const size of ['phone', 'small', 'tablet'] as const satisfies Size[])
    for (const language of LANGUAGES) {
      await game.page.setViewportSize(SIZES[size]);
      await game.do((g, locale) => g.stores.device.getState().change({ locale }), language);
      await game.text(words[language]).evaluate((one) => one.scrollIntoView({ block: 'start' }));
      await game.picture(size === 'phone' ? name : `${name}.${size}`, { languages: [language] });
    }
  await game.page.setViewportSize(SIZES.phone);
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
}

test('the consent is read, ticked, and leads to the other texts', async ({ game }) => {
  await game.open();
  await openPage(game, 'type/parental-consent');
  await expect(game.text(/May we keep Brave Lantern.s game safe/)).toBeVisible();
  await game.picture('consent', { also: ['small', 'tablet'] });

  // both boxes are empty, and each has its own switch
  const boxes = game.page.getByRole('checkbox');
  await expect(boxes).toHaveCount(2);
  await expect(game.page.getByRole('checkbox', { checked: true })).toHaveCount(0);
  await game.tap(/I am an adult/);
  await expect(boxes.first()).toBeChecked();
  await expect(boxes.last()).not.toBeChecked();
  await partOfPage(game, 'consent-boxes', { en: 'You can change your mind', es: 'Puedes cambiar de idea' });
  await game.tap(/I am an adult/);
  await expect(boxes.first()).not.toBeChecked();

  // from text to text, and out of the app only after a grown-up has answered
  await game.tap('Read the whole privacy notice');
  await expect(game.page.getByRole('heading', { name: 'Privacy notice for grown-ups' })).toBeVisible();
  await partOfPage(game, 'longest-table', { en: '2. What we store', es: '2. Qué guardamos' });
  await game.do((g) => g.grownUp('no'));
  await game.tap(/^ICO/);
  expect(await game.do((g) => g.diary().opened)).toEqual([]);
  await game.do((g) => g.grownUp('yes'));
  await game.tap(/^ICO/);
  await expect.poll(() => game.do((g) => g.diary().opened)).toEqual(['https://ico.org.uk/make-a-complaint/']);

  // a phone without a browser shows the address instead
  await game.do((g) => {
    g.services.device.openLink = async () => false;
  });
  await game.tap(/^ICO/);
  await expect(game.text('This phone cannot open it.')).toBeVisible();
  await expect(game.text('https://ico.org.uk/make-a-complaint/')).toBeVisible();
  await game.picture('no-browser', { also: ['small'] });
  await game.tap('OK');
});

test('every legal text fits on the smallest phone, in both languages', async ({ game }) => {
  await game.open();
  // so high that a whole text is on the screen and can be looked over at once
  await game.page.setViewportSize({ width: SIZES.small.width, height: 14_000 });
  for (const language of LANGUAGES)
    for (const id of Object.keys(LEGAL[language]) as LegalId[]) {
      await game.do((g, locale) => g.stores.device.getState().change({ locale }), language);
      await openPage(game, `type/${id}`);
      const last = LEGAL[language][id].blocks.at(-1)!;
      const words =
        last.kind === 'list' ? last.items.at(-1)! : last.kind === 'table' ? last.rows.at(-1)!.at(-1)! : last.words;
      await expect(game.text(words[0]!.text.trim())).toBeAttached();
      expect(await complaints(game.page), `${id} in ${language}`).toEqual([]);
      await game.do((g) => g.nav.back());
    }
});
