/** Our letters: their link opens in a browser, and the game lies in the background as long as somebody reads. */
import type { Game } from './game.ts';
import { expect } from './game.ts';

/** The app goes to the background, and somebody looks at it again so much later. After more than a minute the rooms of the grown-ups are closed. */
export async function lookAway(game: Game, ms = 0): Promise<void> {
  const show = (state: 'hidden' | 'visible'): Promise<void> =>
    game.page.evaluate((now) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: now });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await show('hidden');
  if (ms > 0) await game.do((g, time) => g.passTime(time), ms);
  await show('visible');
}

/** Confirms the address. Unlike confirm() in family.ts, it leaves the app to find that out. */
export async function openLetter(game: Game, email: string): Promise<void> {
  const link = /https?:\/\/\S+#\S+/.exec(game.mail(email))?.[0];
  if (!link) throw new Error('The mail contains no link');
  const browser = await game.page.context().newPage();
  const confirmed = browser.waitForResponse((reply) => reply.url().endsWith('/v1/auth/verify-email') && reply.ok());
  await browser.goto(link);
  await browser.getByRole('button', { name: 'This is my address' }).click();
  await confirmed;
  await browser.close();
}

/** The letter for whoever has forgotten the password, or undefined as long as none was sent. */
export const resetLink = (game: Game, email: string): string | undefined =>
  /https?:\/\/\S+\/link\/reset#\S+/.exec(game.mail(email))?.[0];

/** Opens that letter and chooses another password. The server ends every session of this grown-up, and the app finds that out by itself. */
export async function choosePassword(game: Game, email: string, password: string): Promise<void> {
  await expect.poll(() => resetLink(game, email)).toBeDefined();
  const browser = await game.page.context().newPage();
  await browser.goto(resetLink(game, email)!);
  await browser.getByLabel('New password').fill(password);
  await browser.getByRole('button', { name: 'Save password' }).click();
  await expect(browser.getByText('Your new password is saved.')).toBeVisible();
  await browser.close();
}
