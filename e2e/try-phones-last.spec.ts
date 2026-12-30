import type { Locator } from '@playwright/test';
import { inRealTime, signUp } from './support/family.ts';
import type { Game, Size } from './support/game.ts';
import { expect, test } from './support/game.ts';

const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();
const inSpanish = (game: Game): Promise<void> =>
  game.do((g) => {
    g.stores.device.getState().change({ locale: 'es' });
  });
const all: { also: Size[] } = { also: ['small', 'tablet'] };

test('the last words, in the language of the family', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(120_000);
  await mum.open();
  mum.page.setDefaultTimeout(15_000);
  await inRealTime(mum);
  await inSpanish(mum);
  await mum.do((g) => {
    g.grownUp('yes');
    g.nav.push('pairPhone');
  });
  await mum.at('pairPhone');
  await touch(mum, 'pairing-account');
  await mum.at('account');
  const { email } = await signUp(mum, { confirmed: false });
  const letter = /https?:\/\/\S+#\S+/.exec(mum.mail(email))![0];
  const browser = await mum.page.context().newPage();
  const confirmed = browser.waitForResponse((reply) => reply.url().endsWith('/v1/auth/verify-email') && reply.ok());
  await browser.goto(letter);
  await browser.getByRole('button', { name: 'This is my address' }).click();
  await confirmed;
  await browser.close();
  const show = (state: 'hidden' | 'visible'): Promise<void> =>
    mum.page.evaluate((now) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: now });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await show('hidden');
  await mum.do((g) => g.passTime(120_000));
  await show('visible');
  await isSeen(mum, '¿Seguimos con el otro teléfono?');
  await mum.picture('go-on', { languages: ['es'], also: ['small', 'tablet'] });
  await mum.tap('Seguir');
  await expect(at(mum, 'pairing-who')).toBeVisible();
  await mum.picture('who-first', all);
  await touch(mum, 'pairing-add');
  await mum.picture('age', all);
  await touch(mum, 'pairing-age-kid');
  await touch(mum, 'next');
  const boxes = mum.page.getByRole('checkbox').filter({ visible: true });
  for (const box of [boxes.first(), boxes.last()]) await box.click();
  await touch(mum, 'pairing-agree');
  await expect(at(mum, 'pairing-letters')).toBeVisible();
  await mum.picture('code', all);
  const code = (await at(mum, 'pairing-letters').getAttribute('aria-label'))!.replace(/[^A-Z0-9]/g, '');

  const kid = await anotherPhone({ as: 'new' });
  kid.page.setDefaultTimeout(15_000);
  await inRealTime(kid);
  await inSpanish(kid);
  await kid.do((g) => {
    g.grownUp('yes');
    g.permit('camera', 'unasked', 'granted');
    g.nav.push('joinFamily');
  });
  await kid.at('joinFamily');
  await kid.picture('join', all);
  await touch(kid, 'pairing-join-child');
  await kid.picture('read-asks', all);
  await at(kid, 'pairing-typed').fill(code);
  await kid.picture('check', all);
  await touch(kid, 'pairing-yes');
  await isSeen(kid, /^¡Hola, /);
  await kid.picture('hello', { languages: ['es'], also: ['small', 'tablet'] });

  await expect(at(mum, 'pairing-here')).toBeVisible();
  await mum.picture('here', all);
  await touch(mum, 'done');
  await expect(at(mum, 'pairing-who')).toBeVisible();
  await mum.picture('who', all);
});
