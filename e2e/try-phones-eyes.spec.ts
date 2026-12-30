import { mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { DEFAULT_AVATAR } from '@game/core';
import type { Locator } from '@playwright/test';
import { front } from './support/everybody.ts';
import { inRealTime, signUp } from './support/family.ts';
import { complaints, torn, unreachable } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { makeFriends } from './support/journey.ts';
import { root } from './support/ports.mjs';

const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const wrong: string[] = [];

/** true = there was something below the edge, and it is seen now. */
const goDown = (game: Game): Promise<boolean> =>
  game.page.evaluate(() => {
    const all = [...document.querySelectorAll('[data-testid^="screen-"]:not([aria-hidden=true]) *')];
    const window = all.findLast(
      (one) => one.scrollHeight > one.clientHeight + 24 && /auto|scroll/.test(getComputedStyle(one).overflowY),
    );
    // not scrollTo: the one of React Native begins with the height
    if (window) window.scrollTop = window.scrollHeight;
    return !!window;
  });
async function look(game: Game, name: string): Promise<void> {
  const SHOTS = join(root, '.shots', basename(test.info().file, '.spec.ts'));
  mkdirSync(SHOTS, { recursive: true });
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    await game.settled(500);
    await game.page.screenshot({ path: join(SHOTS, `${name}.${locale}.png`) });
    const said = [
      ...(await complaints(game.page)),
      ...(await torn(front(game))),
      ...(await unreachable(front(game))),
    ];
    wrong.push(...said.map((what) => `${name}, ${locale}: ${what}`));
    if (await goDown(game)) {
      await game.page.waitForTimeout(300);
      await game.page.screenshot({ path: join(SHOTS, `${name}-end.${locale}.png`) });
    }
  }
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  await game.settled(300);
}

test('a grandmother with the largest letters', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(200_000);
  await mum.open({ size: 'small', letters: 2 });
  mum.page.setDefaultTimeout(15_000);
  await inRealTime(mum);
  await mum.do((g) => {
    g.grownUp('yes');
    g.nav.push('pairPhone');
  });
  await mum.at('pairPhone');
  await look(mum, 'needs-account');
  const { email } = await signUp(mum, { confirmed: false });
  await expect(at(mum, 'pairing-letter')).toBeVisible();
  await touch(mum, 'pairing-opened');
  await expect(mum.text('The link has not arrived with us yet.')).toBeVisible();
  await look(mum, 'letter');
  const letter = /https?:\/\/\S+#\S+/.exec(mum.mail(email))![0];
  const browser = await mum.page.context().newPage();
  const confirmed = browser.waitForResponse((reply) => reply.url().endsWith('/v1/auth/verify-email') && reply.ok());
  await browser.goto(letter);
  await browser.getByRole('button', { name: 'This is my address' }).click();
  await confirmed;
  await browser.close();
  await touch(mum, 'pairing-opened');
  await expect(at(mum, 'pairing-who')).toBeVisible();
  await mum.page.waitForTimeout(4_000);
  await look(mum, 'who-first');
  await touch(mum, 'pairing-add');
  await look(mum, 'age');
  await touch(mum, 'pairing-age-kid');
  await look(mum, 'face');
  await touch(mum, 'next');
  await look(mum, 'consent');
  const boxes = mum.page.getByRole('checkbox').filter({ visible: true });
  for (const box of [boxes.first(), boxes.last()]) await box.click();
  await touch(mum, 'pairing-agree');
  await expect(at(mum, 'pairing-letters')).toBeVisible();
  await look(mum, 'code');
  const code = (await at(mum, 'pairing-letters').getAttribute('aria-label'))!.replace(/[^A-Z0-9]/g, '');

  const kid = await anotherPhone({ age: 'little', size: 'small', letters: 2 });
  kid.page.setDefaultTimeout(15_000);
  await kid.do(
    (g, avatar) => {
      g.run({ type: 'profile.update', patch: { avatar } });
    },
    { ...DEFAULT_AVATAR, hair: 'curly' as const, color: '#27aca0' },
  );
  await makeFriends(kid, ['plumpo']);
  await inRealTime(kid);
  await kid.do((g) => {
    g.grownUp('yes');
    g.permit('camera', 'unasked', 'granted');
    g.nav.push('joinFamily');
  });
  await kid.at('joinFamily');
  await kid.page.waitForTimeout(4_000);
  await look(kid, 'join');
  await touch(kid, 'pairing-join-child');
  await look(kid, 'read-asks');
  await kid.tap('Open the camera');
  await expect(at(kid, 'code-scanner')).toBeVisible();
  await look(kid, 'read');
  await touch(kid, 'pairing-type');
  await look(kid, 'type');
  await at(kid, 'pairing-typed').fill('BC0');
  await look(kid, 'read-stray');
  await at(kid, 'pairing-typed').fill('BCDFGHJK');
  await touch(kid, 'pairing-yes');
  await expect(kid.text('This code does not fit')).toBeVisible();
  await look(kid, 'wrong');
  await touch(kid, 'pairing-other');
  await at(kid, 'pairing-typed').fill(code);
  await look(kid, 'check');
  await touch(kid, 'pairing-yes');
  await expect(at(kid, 'pairing-faces')).toBeVisible();
  await look(kid, 'faces');
  await touch(kid, 'pairing-mine');
  await expect(kid.text(/^Hello, /)).toBeVisible();
  await look(kid, 'hello');
  await kid.tap('Let’s go!');
  await kid.do((g) => {
    g.nav.push('joinFamily');
  });
  await kid.at('joinFamily');
  await look(kid, 'at-table');
  await kid.do((g) => {
    g.nav.reset('globe');
    g.nav.push('pairPhone');
  });
  await kid.at('pairPhone');
  await look(kid, 'not-here');

  await expect(at(mum, 'pairing-here')).toBeVisible();
  await look(mum, 'here');
  await touch(mum, 'done');
  await expect(at(mum, 'pairing-who')).toBeVisible();
  await look(mum, 'who');
  await touch(mum, 'pairing-child');
  await expect(at(mum, 'pairing-letters')).toBeVisible();
  await mum.do((g) => g.passTime(11 * 60_000));
  await expect(at(mum, 'pairing-over')).toBeVisible();
  await look(mum, 'over');
  await mum.do((g) => g.offline(true));
  await touch(mum, 'pairing-new-code');
  await expect(at(mum, 'pairing-again')).toBeVisible();
  await look(mum, 'offline');
  expect(wrong).toEqual([]);
});

for (const [size, letters] of [
  ['phone', 1.5],
  ['phone', 2],
  ['tablet', 1.7],
  ['closed', 1],
  ['square', 1],
] as const)
  test(`somebody with weak eyes on ${size}, ${letters}`, async ({ game }) => {
    test.setTimeout(200_000);
    game.page.setDefaultTimeout(15_000);
    const see = (name: string): Promise<void> => look(game, `${size}-${letters}-${name}`);
    await game.open({ size, letters });
    await signUp(game);
    await game.do((g) => {
      g.grownUp('yes');
      g.nav.push('pairPhone');
    });
    await expect(at(game, 'pairing-who')).toBeVisible();
    await see('who-first');
    await touch(game, 'pairing-add');
    await see('age');
    await touch(game, 'pairing-age-kid');
    await see('face');
    await touch(game, 'next');
    await see('consent');
    const boxes = game.page.getByRole('checkbox').filter({ visible: true });
    for (const box of [boxes.first(), boxes.last()]) await box.click();
    await touch(game, 'pairing-agree');
    await expect(at(game, 'pairing-letters')).toBeVisible();
    await see('code');
    await game.do((g) => g.nav.back());
    await see('who');
    await game.do((g) => g.stores.session.getState().logout());
    await game.do((g) => g.guest({ ageBand: 'kid' }));
    await makeFriends(game, ['plumpo']);
    await inRealTime(game);
    await game.do((g) => {
      g.nav.reset('globe');
      g.grownUp('yes');
      g.permit('camera', 'unasked', 'granted');
      g.nav.push('joinFamily');
    });
    await expect(at(game, 'pairing-join')).toBeVisible();
    await see('join');
    await touch(game, 'pairing-join-child');
    await see('read-asks');
    await game.tap('Open the camera');
    await see('read');
    const door = at(game, 'pairing-type');
    if (await door.isVisible()) {
      await door.click();
      await see('type');
    }
    await at(game, 'pairing-typed').fill('BCDFGHJK');
    await see('check');
    expect(wrong).toEqual([]);
  });
