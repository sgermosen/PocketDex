/** Scratch: every state of the settings, the texts and the credits, only to look at them. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { largeLetters } from './support/evening.ts';
import { addKid, pair, signUp } from './support/family.ts';
import { complaints } from './support/friendly.ts';
import type { Game, Size } from './support/game.ts';
import { SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';

const folder = join(root, '.shots', 'zz-settings-view');
const wrong: string[] = [];

async function shoot(game: Game, name: string, sizes: Size[] = ['phone', 'small', 'tablet'], tongues: Array<'en' | 'es'> = ['en', 'es']) {
  mkdirSync(folder, { recursive: true });
  for (const size of sizes) {
    await game.page.setViewportSize(SIZES[size]);
    for (const tongue of tongues) {
      await game.do((g, locale) => g.stores.device.getState().change({ locale }), tongue);
      await game.settled(450);
      await game.page.screenshot({ path: join(folder, `${[name, size === 'phone' ? '' : size, tongue].filter(Boolean).join('.')}.png`) });
      for (const complaint of await complaints(game.page)) wrong.push(`${name} ${size} ${tongue}: ${complaint}`);
    }
  }
  await game.page.setViewportSize(SIZES.phone);
}
const scroll = (game: Game, id: string, y: number) =>
  game.page.getByTestId(id).evaluate((list, to) => {
    list.scrollTop = to;
  }, y);

test.use({ actionTimeout: 9_000 });
test.afterEach(() => {
  for (const one of wrong.splice(0)) console.log(`? ${one}`);
});

test('settings', async ({ game }) => {
  test.setTimeout(80_000);
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('settings'));
  await game.at('settings');
  await shoot(game, 'top');
  for (const [name, y] of [['comfort', 760], ['know', 1500], ['end', 5000]] as const) {
    for (const size of ['phone', 'small', 'tablet'] as const)
      for (const tongue of ['en', 'es'] as const) {
        await game.page.setViewportSize(SIZES[size]);
        await scroll(game, 'settings-list', y);
        await shoot(game, name, [size], [tongue]);
      }
  }
});

test('settings with everything on', async ({ game }) => {
  test.setTimeout(80_000);
  await game.page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ age: 'little' });
  await game.do(async (g) => {
    g.room({ support: 'full', phone: 'ios' });
    g.run({ type: 'profile.update', patch: { helper: 'little' } });
    g.stores.device.getState().change({ bigButtons: true, leftHanded: true, readAloud: true, music: 0, sounds: 1 });
    await g.services.local.set('stumbles', [
      { code: 'KFD7X', where: 'globe', what: 'Error: disk', version: '1.0.0', at: g.now() - 60_000 },
      { code: 'BCD23', where: 'album', what: 'Error: net', version: '1.0.0', at: g.now() - 26 * 3_600_000 },
      { code: 'MNP45', where: 'album', what: 'Error: net', version: '1.0.0', at: g.now() - 90 * 3_600_000 },
    ]);
    g.nav.push('settings');
  });
  await game.at('settings');
  await game.page.getByTestId('roll-name').click();
  await shoot(game, 'thrown', ['phone', 'small']);
  await scroll(game, 'settings-list', 800);
  await shoot(game, 'phone-asks', ['phone', 'small']);
  await scroll(game, 'settings-list', 5000);
  await shoot(game, 'codes', ['phone', 'small', 'tablet']);
  await game.page.setViewportSize(SIZES.small);
  await scroll(game, 'settings-list', 0);
  await largeLetters(game);
  await shoot(game, 'large-top', ['small'], ['en']);
  await scroll(game, 'settings-list', 1000);
  await shoot(game, 'large-comfort', ['small'], ['en']);
  await scroll(game, 'settings-list', 1700);
  await shoot(game, 'large-language', ['small'], ['en']);
  await scroll(game, 'settings-list', 9000);
  await shoot(game, 'large-end', ['small'], ['en']);
});

test('help', async ({ game }) => {
  test.setTimeout(60_000);
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('settings'));
  await game.page.getByTestId('to-help').click();
  await shoot(game, 'help');
  await game.page.getByTestId('help-explorer').click();
  await largeLetters(game);
  await shoot(game, 'help-large', ['small'], ['es']);
});

test('what we know about you', async ({ game }) => {
  test.setTimeout(80_000);
  await game.open({ age: 'little' });
  await game.settled(1500);
  for (const text of ['terms-of-use', 'privacy-notice', 'community-rules', 'privacy-for-children'] as const) {
    const ms = await game.page.evaluate(async (id) => {
      const start = performance.now();
      globalThis.__game!.nav.push('legal', { text: id });
      while (!document.querySelector(`[data-testid=text-${id}]`)) await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      return performance.now() - start;
    }, text);
    console.log(`? ${text} opens in ${Math.round(ms)} ms`);
  }
  await game.at('legal');
  await shoot(game, 'child-1');
  for (let i = 2; i <= 8; i++) {
    await game.page.getByTestId('card-next').click();
    await shoot(game, `child-${i}`, i === 4 || i === 8 ? ['phone', 'small', 'tablet'] : ['phone'], ['es']);
  }
  await largeLetters(game);
  await shoot(game, 'child-large', ['small'], ['en']);
});

test('the texts', async ({ game }) => {
  test.setTimeout(80_000);
  await game.open({ age: 'adult' });
  for (const text of ['community-rules', 'before-the-first-walk', 'privacy-notice', 'terms-of-use', 'parental-consent'] as const) {
    await game.do((g, id) => g.nav.push('legal', { text: id }), text);
    await shoot(game, `text-${text}`, text === 'terms-of-use' || text === 'privacy-notice' ? ['phone', 'small', 'tablet'] : ['phone', 'small']);
  }
  await game.do((g) => {
    g.grownUp('ask');
    g.nav.push('legal', { text: 'refunds' });
  });
  await shoot(game, 'text-refunds-locked', ['phone', 'small'], ['en']);
  await game.do((g) => {
    g.nav.reset('globe');
    g.grownUp('yes');
    g.nav.push('legal', { text: 'refunds' });
  });
  await shoot(game, 'text-refunds', ['phone'], ['en', 'es']);
});

test('credits', async ({ game }) => {
  test.setTimeout(80_000);
  await game.open({ age: 'adult' });
  await game.do((g) => g.nav.push('credits'));
  await shoot(game, 'credits');
  await game.page.getByTestId('credit-software').scrollIntoViewIfNeeded();
  await shoot(game, 'credits-end');
  await game.page.getByTestId('credit-letters').click();
  await shoot(game, 'letters', ['phone', 'small', 'tablet'], ['en']);
  await game.page.getByTestId('back').last().click();
  await game.page.getByTestId('credit-software').click();
  await game.page.getByTestId('software').getByText('MIT').first().waitFor();
  await shoot(game, 'software', ['phone', 'small', 'tablet'], ['es']);
  await game.page.getByTestId(/^part-/).nth(3).click();
  await shoot(game, 'licence', ['phone', 'tablet'], ['es']);
});

test('the phone of a child', async ({ game: mum, anotherPhone }) => {
  test.setTimeout(80_000);
  await mum.open({ age: 'adult' });
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  await kid.do((g) => g.nav.push('settings'));
  await kid.page.getByTestId('read-privacy-for-children').scrollIntoViewIfNeeded();
  await shoot(kid, 'kid-know', ['phone', 'small']);
});
