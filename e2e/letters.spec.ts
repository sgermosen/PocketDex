/**
 * What a parent can do with nothing but a mail program and a browser: confirm an address, choose a new password, take
 * back a yes, and leave. What the server makes of it: apps/server/test/accounts/letters.test.ts.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Browser, Locator, Page } from '@playwright/test';
import { LEGAL } from '../apps/mobile/src/generated/legal.ts';
import { signUp } from './support/family.ts';
import { complaints } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { root, urls } from './support/ports.mjs';

const LANGUAGES = ['en', 'es'] as const;
type Language = (typeof LANGUAGES)[number];
const LOCALE = { en: 'en-US', es: 'es-MX' };
/** Far away from the server, so that a day is only right when it is the day of the reader. */
const ZONE = 'Pacific/Auckland';
/** The consent that a new yes is for. */
const TEXT = LEGAL.en['parental-consent'].version;
const SCREENS = { phone: SIZES.phone, small: SIZES.small, computer: { width: 1280, height: 860 } };

/** A browser somewhere else, for example on a computer, which knows nothing of the game. */
class Reader {
  readonly page: Page;
  readonly language: Language;
  /** Everything that the page has told the server. */
  readonly sent: string[] = [];
  readonly trouble: string[] = [];

  constructor(page: Page, language: Language) {
    this.page = page;
    this.language = language;
    page.on('request', (request) => request.method() === 'POST' && this.sent.push(new URL(request.url()).pathname));
    page.on('pageerror', (error) => this.trouble.push(error.message));
    // a browser complains here when our own strict rules forbid what the page wants to do. A "no" of the server is no trouble
    page.on('console', (message) => {
      if (message.type() === 'error' && !/Failed to load resource/.test(message.text()))
        this.trouble.push(message.text());
    });
  }
  static async in(browser: Browser, language: Language, more: { colorScheme?: 'dark' } = {}): Promise<Reader> {
    const context = await browser.newContext({
      locale: LOCALE[language],
      timezoneId: ZONE,
      viewport: SCREENS.phone,
      hasTouch: true,
      ...more,
    });
    return new Reader(await context.newPage(), language);
  }
  /** A link of a letter always comes into a new page, never into one that is open already. */
  async open(address: string): Promise<void> {
    await this.page.goto('about:blank');
    await this.page.goto(address);
  }
  button(name: string): Locator {
    return this.page.getByRole('button', { name, exact: true });
  }
  async sees(title: string): Promise<void> {
    await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(title);
  }
  /** The state on every screen, and whether everything on it can be read and touched. */
  async picture(name: string): Promise<void> {
    const folder = join(root, '.shots/letters');
    mkdirSync(folder, { recursive: true });
    const wrong: string[] = [];
    for (const [size, viewport] of Object.entries(SCREENS)) {
      await this.page.setViewportSize(viewport);
      await this.page.screenshot({ path: join(folder, `${name}.${size}.${this.language}.png`), fullPage: true });
      // the game has no <label>, so its check does not know one. Every field below is found by its label
      for (const complaint of await complaints(this.page))
        if (!complaint.startsWith('a control without a name')) wrong.push(`${size}: ${complaint}`);
      if (await this.page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
        wrong.push(`${size}: it has to be moved to the side`);
      if (await this.page.evaluate(() => String(getSelection()))) wrong.push(`${size}: something is marked in blue`);
    }
    await this.page.setViewportSize(SCREENS.phone);
    expect([...wrong, ...this.trouble], `picture "${name}"`).toEqual([]);
  }
}

/** The newest link of this kind in the mailbox. The letter leaves behind the answer to whoever asked for it. */
async function linkFor(game: Game, email: string, kind: string): Promise<string> {
  const find = () => new RegExp(`https?://\\S+/link/${kind}#\\S+`).exec(game.mail(email))?.[0];
  await expect.poll(find, { message: `a letter with a link to ${kind}` }).toBeDefined();
  return find()!;
}

const WORDS = {
  en: {
    mine: 'This is my address',
    old: 'This link does not work any more',
    password: ['Choose a new password', 'New password', 'Save password', 'Please use at least 10 characters.'],
    know: 'Yes, I know them',
    fine: 'Everything is fine',
    takeBack: 'Take back my yes and delete',
    read: 'Read what you say yes to',
    playsOn: 'Yes, Brave Marmot plays on',
    rather: 'No, delete the profile',
    keepProfile: 'Keep it',
    erase: 'Delete the profile',
    again: 'Try again',
    address: ['Email address', 'Send the letter', 'Please type the whole email address.'],
    keep: 'Keep my account',
    delete: 'Delete my account',
  },
  es: {
    mine: 'Es mi dirección',
    old: 'Este enlace ya no funciona',
    password: ['Elige una contraseña nueva', 'Contraseña nueva', 'Guardar contraseña', 'Usa al menos 10 caracteres.'],
    know: 'Sí, los conozco',
    fine: 'Todo está bien',
    takeBack: 'Retirar mi sí y borrar',
    read: 'Lee a qué dices que sí',
    playsOn: 'Sí, Brave Marmot sigue jugando',
    rather: 'No, borrar el perfil',
    keepProfile: 'Conservarlo',
    erase: 'Borrar el perfil',
    again: 'Probar otra vez',
    address: ['Dirección de correo', 'Enviar el correo', 'Escribe la dirección de correo completa.'],
    keep: 'Conservar mi cuenta',
    delete: 'Borrar mi cuenta',
  },
} as const;

/** A link of the second letter. The real one comes a day later, so the server is played here. */
const SECOND_LETTER = `${urls.api}/link/consent#${'a'.repeat(43)}`;

for (const language of LANGUAGES) {
  const words = WORDS[language];

  test(`the first letter: the page asks, and only then the address is confirmed: ${language}`, async ({
    game,
    browser,
  }) => {
    await game.open();
    const { email } = await signUp(game, { confirmed: false });
    const link = await linkFor(game, email, 'verify');
    const verified = () =>
      game.do((g) =>
        g.stores.session
          .getState()
          .refresh()
          .then(() => g.stores.session.getState().emailVerified),
      );

    const reader = await Reader.in(browser, language);
    // whoever came with an invitation reads what confirming means
    await reader.open(`${link}.invited`);
    await reader.sees({ en: 'Do you know this family?', es: '¿Conoces a esta familia?' }[language]);
    await expect(reader.button(words.know)).toBeEnabled();
    await reader.picture('address-invited');
    await reader.open(link);
    await expect(reader.button(words.mine)).toBeEnabled();
    // a filter that opens the link before the reader has confirmed nothing, and the secret is not in the history
    expect(reader.sent).toEqual([]);
    expect(reader.page.url()).toBe(`${urls.api}/link/verify`);
    expect(await verified()).toBe(false);
    await reader.picture('address');
    await reader.button(words.mine).click();
    await reader.sees(
      { en: 'Thank you! Your address is confirmed.', es: '¡Gracias! Tu dirección está confirmada.' }[language],
    );
    // whoever only listens goes on where something is new
    await expect(reader.page.getByRole('heading', { level: 1 })).toBeFocused();
    await reader.picture('address-done');
    expect(await verified()).toBe(true);

    await reader.page.reload();
    await expect(reader.page.locator('#text')).toContainText(
      { en: 'open the link in our letter once more', es: 'Abre otra vez el enlace' }[language],
    );
    await reader.picture('address-again');
    await reader.open(`${link.slice(0, -3)}AAA`);
    await reader.button(words.mine).click();
    await reader.sees(words.old);
    await reader.picture('address-old');
  });

  test(`a new password: the page says what is wrong with it, and leads back into the game: ${language}`, async ({
    game,
    browser,
  }) => {
    await game.open();
    const { email } = await signUp(game);
    const reader = await Reader.in(browser, language);
    await reader.page.request.post(`${urls.api}/v1/auth/forgot`, { data: { email } });
    const [title, label, button, short] = words.password;
    const link = await linkFor(game, email, 'reset');
    await reader.open(`${link}.invited`);
    await expect(reader.page.locator('#text')).toContainText(/family that is already here|familia que ya existe/);
    await reader.picture('password-invited');
    await reader.open(link);
    await reader.sees(title);
    await reader.picture('password');
    const field = reader.page.getByLabel(label);
    await field.fill('short');
    await reader.button(button).click();
    await expect(reader.page.getByRole('alert')).toHaveText(short);
    await expect(field).toBeFocused();
    expect(reader.sent).toEqual([]);
    await field.fill('password123');
    await reader.button(button).click();
    await expect(reader.page.getByRole('alert')).toHaveText(/too easy|demasiado fácil/);
    await reader.picture('password-weak');
    await field.fill('seven sleepy umbrellas');
    await field.press('Enter');
    await reader.sees({ en: 'Your new password is saved.', es: 'Tu contraseña nueva está guardada.' }[language]);
    await expect(field).toBeHidden();
    await reader.picture('password-done');
  });

  test(`the second letter: a yes can stay or be taken back, and nobody deletes by accident: ${language}`, async ({
    browser,
  }) => {
    const reader = await Reader.in(browser, language);
    const { page } = reader;
    // the morning of the 11th in Auckland, while a clock in Europe still shows the evening of the 10th
    const yes = { nickname: 'Brave Marmot', at: Date.UTC(2026, 11, 10, 20), from: 'you', version: TEXT };
    const taken: unknown[] = [];
    await page.route('**/v1/auth/consent', (route) => route.fulfill({ json: yes }));
    await page.route('**/v1/auth/consent/take-back', (route) => {
      taken.push(route.request().postDataJSON());
      return route.fulfill({ json: { ok: true } });
    });

    await reader.open(SECOND_LETTER);
    await reader.sees({ en: 'You said yes for Brave Marmot', es: 'Dijiste que sí para Brave Marmot' }[language]);
    await expect(page.locator('#text')).toContainText(
      { en: 'December 11, 2026', es: '11 de diciembre de 2026' }[language],
    );
    await expect(reader.button(words.takeBack)).toBeEnabled();
    await reader.picture('yes');
    await reader.button(words.fine).click();
    await reader.sees({ en: 'Thank you.', es: 'Gracias.' }[language]);
    await reader.picture('yes-fine');

    // many people tap everything twice
    await reader.open(SECOND_LETTER);
    await reader.button(words.takeBack).dblclick();
    await reader.sees(
      { en: 'Delete the profile of Brave Marmot?', es: '¿Borrar el perfil de Brave Marmot?' }[language],
    );
    await expect(reader.button(words.erase)).toBeEnabled();
    expect(taken).toEqual([]);
    await reader.picture('yes-sure');
    await reader.button(words.keepProfile).click();
    await reader.sees({ en: 'Everything stays as it is.', es: 'Todo se queda como está.' }[language]);
    await reader.picture('yes-kept');
    expect(taken).toEqual([]);

    await reader.open(SECOND_LETTER);
    await reader.button(words.takeBack).click();
    await reader.button(words.erase).dblclick();
    await reader.sees({ en: 'The profile is deleted.', es: 'El perfil está borrado.' }[language]);
    expect(taken).toEqual([{ token: 'a'.repeat(43) }]);
    await reader.picture('yes-deleted');

    // another grown-up of the family has said it in the meantime
    yes.from = 'somebody';
    await reader.open(SECOND_LETTER);
    await reader.sees({ en: 'The yes for Brave Marmot', es: 'El sí para Brave Marmot' }[language]);
    await expect(reader.button(words.takeBack)).toHaveCount(0);
    await reader.picture('yes-of-another');

    // this one is paused, and does not read here that it is so
    await page.route('**/v1/auth/consent', (route) => route.fulfill({ status: 403, json: { error: 'suspended' } }));
    await reader.open(SECOND_LETTER);
    await expect(page.locator('#text')).toContainText(/we will help you with it|te ayudamos/);
    await expect(page.getByRole('button')).toHaveCount(0);
    await reader.picture('yes-closed');
    await page.unroute('**/v1/auth/consent');

    // on a train
    await page.route('**/v1/auth/consent', (route) => route.abort());
    await reader.open(SECOND_LETTER);
    await expect(page.locator('#text')).toHaveText(/did not work|no funcionó/);
    await reader.picture('yes-offline');
    await page.unroute('**/v1/auth/consent');
    // and from here on the real server answers: it knows no such link
    await reader.button(words.again).click();
    await reader.sees(words.old);
    await reader.picture('yes-old');
  });

  test(`the question to whoever stays: a new yes beside the text that it is for, a no, or nothing at all: ${language}`, async ({
    browser,
  }) => {
    const reader = await Reader.in(browser, language);
    const { page } = reader;
    const yes = { nickname: 'Brave Marmot', at: Date.UTC(2026, 11, 10, 20), from: 'nobody', version: TEXT };
    const said: unknown[] = [];
    await page.route('**/v1/auth/consent', (route) => route.fulfill({ json: yes }));
    for (const what of ['renew', 'take-back'])
      await page.route(`**/v1/auth/consent/${what}`, (route) => {
        said.push([what, route.request().postDataJSON()]);
        return route.fulfill({ json: { ok: true } });
      });
    const token = 'a'.repeat(43);

    await reader.open(SECOND_LETTER);
    await reader.sees({ en: 'Now you decide for Brave Marmot', es: 'Ahora decides tú por Brave Marmot' }[language]);
    await expect(page.getByRole('link', { name: words.read })).toHaveAttribute(
      'href',
      new RegExp(`${language === 'es' ? '/es' : '[^s]'}/consent/${TEXT}$`),
    );
    await expect(reader.button(words.playsOn)).toBeEnabled();
    await reader.picture('new-yes');
    expect(said).toEqual([]);
    await reader.button(words.playsOn).dblclick();
    await reader.sees(
      { en: 'Thank you! Brave Marmot plays on.', es: '¡Gracias! Brave Marmot sigue jugando.' }[language],
    );
    await expect(page.getByRole('link')).toHaveCount(0);
    expect(said).toEqual([['renew', { token, version: TEXT }]]);
    await reader.picture('new-yes-done');

    await reader.open(SECOND_LETTER);
    await reader.button(words.rather).dblclick();
    await expect(reader.button(words.erase)).toBeEnabled();
    expect(said).toHaveLength(1);
    await reader.picture('new-yes-sure');
    await reader.button(words.keepProfile).click();
    await reader.sees({ en: 'Everything stays as it is.', es: 'Todo se queda como está.' }[language]);

    // the longest name, and a question that comes too late: somebody was quicker
    yes.nickname = { en: 'Wandering Hedgehog', es: 'Escarabajo con Suerte' }[language];
    await page.route('**/v1/auth/consent/take-back', (route) =>
      route.fulfill({ status: 400, json: { error: 'token' } }),
    );
    await reader.open(SECOND_LETTER);
    await expect(reader.button(words.rather)).toBeEnabled();
    await reader.picture('new-yes-long-name');
    await reader.button(words.rather).click();
    await reader.button(words.erase).click();
    await reader.sees(words.old);
  });

  test(`leaving without the app: a letter, a decision, and a change of mind on the phone: ${language}`, async ({
    game,
    browser,
  }) => {
    await game.open();
    const { email } = await signUp(game);
    const reader = await Reader.in(browser, language);
    const { page } = reader;
    const until = (): Promise<number | null> =>
      game.do((g) =>
        g.stores.session
          .getState()
          .refresh()
          .then(() => g.stores.session.getState().deleteAfter),
      );

    await reader.open(`${urls.api}/link/leave`);
    await reader.sees({ en: 'Delete your account', es: 'Borrar tu cuenta' }[language]);
    await reader.picture('leave');
    const [label, send, wrong] = words.address;
    const field = page.getByLabel(label);
    await field.fill('somebody');
    await reader.button(send).click();
    await expect(page.getByRole('alert')).toHaveText(wrong);
    expect(reader.sent).toEqual([]);
    await reader.picture('leave-wrong');
    // an address that nobody has gets the same answer
    const answers: string[] = [];
    for (const address of [`${randomUUID()}@family.test`, email]) {
      await reader.open(`${urls.api}/link/leave`);
      await field.fill(address);
      await field.press('Enter');
      await reader.sees({ en: 'Look into your mailbox', es: 'Mira en tu buzón' }[language]);
      answers.push(await page.locator('main').innerText());
    }
    expect(answers[0]).toBe(answers[1]);
    await reader.picture('leave-sent');

    const link = await linkFor(game, email, 'leave');
    const before = reader.sent.length;
    await reader.open(link);
    await expect(reader.button(words.delete)).toBeEnabled();
    expect(reader.sent).toHaveLength(before);
    await reader.picture('leave-decide');
    await reader.button(words.keep).click();
    await reader.sees({ en: 'Nothing has changed.', es: 'No cambió nada.' }[language]);
    await reader.picture('leave-kept');
    expect(await until()).toBeNull();

    await reader.open(link);
    await reader.button(words.delete).click();
    const heading = page.getByRole('heading', { level: 1 });
    await expect(heading).toHaveText({ en: /^We delete it on /, es: /^La borramos el / }[language]);
    await reader.picture('leave-done');
    const day = new Date((await until())!).toLocaleDateString(LOCALE[language], { dateStyle: 'long', timeZone: ZONE });
    await expect(heading).toContainText(day);
    expect(Math.round(((await until())! - Date.now()) / 86_400_000)).toBe(14);

    // the phone knows it, and one touch there ends it. The old letter cannot begin it again
    await game.do((g) => g.services.net.call('POST /v1/account/keep'));
    await reader.open(link);
    await reader.button(words.delete).click();
    await reader.sees(words.old);
    await expect(field).toBeVisible();
    await reader.picture('leave-old');
    expect(await until()).toBeNull();
  });
}

test('in the dark, with nothing but a keyboard, and with another letter in the same page', async ({ browser }) => {
  const reader = await Reader.in(browser, 'en', { colorScheme: 'dark' });
  const { page } = reader;
  await page.route('**/v1/auth/consent', (route) =>
    route.fulfill({
      json: { nickname: 'Brave Marmot', at: Date.UTC(2026, 11, 11), from: 'nobody', version: TEXT },
    }),
  );
  await reader.open(SECOND_LETTER);
  await expect(reader.button(WORDS.en.rather)).toBeEnabled();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: WORDS.en.read })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(reader.button(WORDS.en.playsOn)).toBeFocused();
  await page.keyboard.press('Tab');
  await reader.picture('dark-yes');
  await page.keyboard.press('Enter');
  await expect(reader.button(WORDS.en.erase)).toBeEnabled();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await reader.sees('Everything stays as it is.');

  await reader.open(`${urls.api}/link/leave`);
  await page.getByLabel('Email address').fill('somebody');
  await page.keyboard.press('Enter');
  await reader.picture('dark-leave-wrong');
  // somebody copies the link of a letter into the line above this very page
  await page.evaluate(() => {
    location.hash = 'b'.repeat(43);
  });
  await expect(reader.button(WORDS.en.delete)).toBeEnabled();
  expect(page.url()).toBe(`${urls.api}/link/leave`);
  await reader.picture('dark-leave-decide');
});
