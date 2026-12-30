/** The page of everybody: louder, calmer, bigger, read to me. Behind it the texts with our promises, and a thank you. */
import type { Locale } from '@game/i18n';
import { createTranslator } from '@game/i18n';
import type { Locator } from '@playwright/test';
import type { LegalId } from '../apps/mobile/src/contracts/legal.ts';
import type { DeviceSettings } from '../apps/mobile/src/contracts/state.ts';
import { picturesOf, titleIn, unbroken } from '../apps/mobile/src/features/settings/settings.ts';
import { LEGAL } from '../apps/mobile/src/generated/legal.ts';
import brand from '../brand.json' with { type: 'json' };
import { addKid, pair, signUp } from './support/family.ts';
import { torn } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { listen } from './support/voice.ts';

const at = (game: Game, id: string | RegExp): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string | RegExp): Promise<void> => at(game, id).click();
const settingsOf = async (game: Game): Promise<DeviceSettings> => (await game.state()).device.settings;
const profileOf = async (game: Game) => (await game.state()).player.profile;
const opened = (game: Game): Promise<string[]> => game.do((g) => g.diary().opened);

/** What the ribbon of a text says: it speaks of any child. */
const titleOf = (id: LegalId, language: Locale): string =>
  unbroken(titleIn(LEGAL[language][id].blocks, { nickname: createTranslator(language)('settings.legal.child') }));
const SENTENCES = picturesOf(LEGAL.en['privacy-for-children'].blocks).map((told) => told.sentence);

async function openSettings(game: Game): Promise<void> {
  await touch(game, 'hud-keeper');
  await game.at('settings');
}
const openText = async (game: Game, text: LegalId): Promise<void> => {
  await game.do((g, id) => g.nav.push('legal', { text: id }), text);
  await game.at('legal');
};
/** Back from this page. On its way out it is still there to be touched, so the test waits until it has gone. */
async function leave(game: Game, page: string): Promise<void> {
  await at(game, page).getByTestId('back').click();
  await expect(game.page.getByTestId(page)).toHaveCount(0);
}
/** Lays a finger on this place of the string: 0 = no sound at all, 1 = as loud as it gets. */
async function slide(game: Game, id: string, share: number): Promise<void> {
  const { width, height } = (await at(game, id).boundingBox())!;
  await at(game, id).click({ position: { x: 19 + share * (width - 38), y: height / 2 } });
}

// ---------------------------------------------------------------- the switches

test('every switch counts at once, and stays as it is when the phone was off', async ({ game }) => {
  /** A phone that can show somebody in the real room. The pretend one forgets that when it starts again. */
  const withRealRoom = (): Promise<void> => game.do((g) => g.room({ support: 'full' }));
  await game.open({ age: 'kid' });
  await withRealRoom();
  const start = (await at(game, 'hud-keeper').boundingBox())!.x;
  await openSettings(game);
  await game.picture('open', { also: ['small', 'tablet'] });

  const before = await settingsOf(game);
  const switches = [
    'haptics',
    'readAloud',
    'calmMotion',
    'bigButtons',
    'leftHanded',
    'batterySaver',
    'arEncounters',
  ] as const;
  for (const id of switches) {
    const one = at(game, `switch-${id}`);
    await expect(one).toHaveAttribute('aria-checked', String(before[id]));
    await one.click();
    await expect(one).toHaveAttribute('aria-checked', String(!before[id]));
    expect((await settingsOf(game))[id], id).toBe(!before[id]);
  }
  await game.picture('changed', { also: ['small'] });

  const shaken = await game.do((g) => g.diary().haptics.length);
  await leave(game, 'screen-settings');
  expect(await game.do((g) => g.diary().haptics.length), 'the phone lies still in the hand').toBe(shaken);
  await expect
    .poll(async () => (await at(game, 'hud-keeper').boundingBox())!.x, { message: 'on the side of the left hand' })
    .toBeGreaterThan(start + 100);

  await game.reopen();
  await withRealRoom();
  await openSettings(game);
  for (const id of switches)
    await expect(at(game, `switch-${id}`)).toHaveAttribute('aria-checked', String(!before[id]));
});

test('a finger makes the music louder, and a happy voice shows how loud the sounds are', async ({ game }) => {
  await game.open({ age: 'little' });
  await openSettings(game);
  await slide(game, 'volume-music', 1);
  await slide(game, 'volume-sounds', 0.2);
  expect(await settingsOf(game)).toMatchObject({ music: 1, sounds: 0.2 });
  expect((await game.do((g) => g.diary().sounds)).at(-1)).toBe('voice-happy');

  // a finger that pulls the bead goes down a little as well, and the page stays where it is
  const { x, y, width, height } = (await at(game, 'volume-music').boundingBox())!;
  const { mouse } = game.page;
  await mouse.move(x + width - 19, y + height / 2);
  await mouse.down();
  for (let i = 1; i <= 20; i++) await mouse.move(x + width - 19 - i * 6, y + height / 2 + i * 2);
  await mouse.up();
  await game.at('settings');
  const { music } = await settingsOf(game);
  expect(music).toBeGreaterThan(0.2);
  expect(music).toBeLessThan(0.8);
});

test('what the phone asks for is on by itself, and the page says why', async ({ game }) => {
  await game.page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ age: 'adult' });
  await game.do((g) => g.room({ phone: 'ios' }));
  await openSettings(game);
  await expect(game.text('No sound at all? Maybe the phone itself is set to silent.')).toBeAttached();
  await expect(at(game, 'line-calmMotion')).toContainText('Your phone asks for this.');
  await expect(at(game, 'switch-calmMotion')).toHaveAttribute('aria-checked', 'true');
  await expect(at(game, 'switch-calmMotion')).toBeDisabled();
  expect((await settingsOf(game)).calmMotion, 'nothing of it is written down').toBe(false);
  await expect(at(game, 'line-arEncounters'), 'this phone cannot show the real room').toHaveCount(0);
});

// ---------------------------------------------------------------- whoever cannot read

test('a finger on a line tells what it does, and "Read to me" says every change', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little' });
  await openSettings(game);
  const said = async () => (await spoken()).at(-1);
  await at(game, 'line-calmMotion').getByText('Calm pictures').click();
  expect(await said()).toBe('Calm pictures. Less sparkle, and nothing shakes or flies about.');
  await at(game, 'line-music').getByText('Music').click();
  expect(await said()).toBe('Music. Every globe has its own song.');

  const words = (await spoken()).length;
  await touch(game, 'switch-bigButtons');
  await touch(game, 'switch-bigButtons');
  expect((await spoken()).length, 'nobody talks who was not asked').toBe(words);
  await touch(game, 'switch-readAloud');
  expect(await said()).toBe('From now on I read to you.');
  await touch(game, 'switch-bigButtons');
  expect(await said()).toBe('Big buttons: On');
  await touch(game, 'roll-name');
  expect(await said()).toBe((await profileOf(game)).nickname);
  // the globe below has new words as well, and its Wick keeps them to himself
  await touch(game, 'language-es');
  await game.settled(300);
  expect(await said()).toBe('Español');
  await touch(game, 'language-auto');
  await game.settled(300);
  expect(await said(), 'in the words that this phone speaks from now on').toBe('Like the phone');
  await touch(game, 'switch-readAloud');
  await expect.poll(said, { message: 'and it is quiet again' }).toBeNull();
});

// ---------------------------------------------------------------- me

test('the dice throw another name as often as somebody likes, and the old one comes back', async ({ game }) => {
  await game.open({ age: 'kid' });
  const { nickname: old } = await profileOf(game);
  await openSettings(game);
  await expect(at(game, 'my-name')).toHaveText(old);
  await expect(at(game, 'old-name')).toHaveCount(0);

  const thrown = new Set<string>([old]);
  for (let i = 1; i <= 3; i++) {
    await touch(game, 'roll-name');
    const { nickname } = await profileOf(game);
    await expect(at(game, 'my-name')).toHaveText(nickname);
    thrown.add(nickname);
    expect(thrown.size).toBeGreaterThan(i > 2 ? 2 : i);
  }
  await game.picture('another-name', { also: ['small'] });
  // a quick finger touches twice, and the wardrobe comes up to where that button was
  await at(game, 'old-name').dblclick();
  expect((await profileOf(game)).nickname).toBe(old);
  await expect(at(game, 'old-name')).toHaveCount(0);
  await game.settled(300);
  await game.at('settings');

  await touch(game, 'roll-name');
  const { nickname: kept } = await profileOf(game);
  await game.reopen();
  await openSettings(game);
  await expect(at(game, 'my-name')).toHaveText(kept);
  await expect(at(game, 'old-name')).toHaveCount(0);
});

test('Wick helps as much as somebody wants, from the next meeting on', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openSettings(game);
  await touch(game, 'to-help');
  await expect(at(game, 'help')).toBeVisible();
  await game.page.setViewportSize(SIZES.small);
  await expect(
    at(game, 'help-explorer').getByText('When I ask'),
    'three answers, also on a small phone',
  ).toBeInViewport();
  await game.page.setViewportSize(SIZES.phone);
  for (const id of ['little', 'classic', 'explorer'] as const) {
    await touch(game, `help-${id}`);
    await expect(at(game, `help-${id}`)).toHaveAttribute('aria-checked', 'true');
    await expect(at(game, 'help').locator('[aria-checked=true]')).toHaveCount(1);
    expect((await profileOf(game)).helper).toBe(id);
  }
  await game.picture('help', { also: ['small', 'tablet'] });
  await leave(game, 'help');
  await expect(at(game, 'to-help')).toContainText('When I ask');

  const charms = await game.do((g) => {
    g.run({ type: 'outing.start', together: true });
    g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call('snoozle') }, mode: 'steps' });
    return g.state().player.encounter?.charms.length;
  });
  expect(charms).toBe(5);
});

test('another language changes every word, and the finger stays where it was', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openSettings(game);
  const spanish = at(game, 'language-es');
  await spanish.scrollIntoViewIfNeeded();
  await game.settled(300);
  // the plate itself comes up a little as soon as it is chosen, the one beside it stays what it is
  const beside = async (): Promise<number> => (await at(game, 'language-en').boundingBox())!.y;
  const before = await beside();
  await spanish.click();
  await expect(game.text(createTranslator('es')('common.button.settings'))).toBeVisible();
  await expect(spanish).toHaveAttribute('aria-checked', 'true');
  await game.settled(300);
  expect(Math.abs((await beside()) - before)).toBeLessThan(2);
  expect((await profileOf(game)).locale).toMatch(/^es/);
  await game.picture('language', { also: ['small', 'tablet'] });

  await touch(game, 'language-auto');
  expect((await settingsOf(game)).locale).toBe('auto');
  await expect(game.text('Settings')).toBeVisible();
});

test('a phone that is folded at the end of the list is at its end afterwards', async ({ game }) => {
  await game.open({ age: 'kid', size: 'closed' });
  await openSettings(game);
  // a browser holds the place by itself, a phone does not
  await at(game, 'settings-list').evaluate((list) => {
    list.style.overflowAnchor = 'none';
  });
  const end = at(game, 'version');
  await end.scrollIntoViewIfNeeded();
  await game.settled(300);
  for (const size of ['book', 'closed'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.settled();
    await expect(end, size).toBeInViewport();
  }
});

// ---------------------------------------------------------------- something is broken

test('something is broken: a code to read out, and a letter that only a grown-up sends', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openSettings(game);
  await expect(game.text('Tell us what happened.')).toBeAttached();
  await expect(at(game, 'mishap')).toHaveCount(0);
  await leave(game, 'screen-settings');

  await game.do((g) => {
    const mishap = { where: 'globe', what: 'Error: disk', version: '1.0.0' };
    return g.services.local.set('stumbles', [
      { ...mishap, code: 'KFD7X', at: g.now() - 60_000 },
      { ...mishap, code: 'BCD23', at: g.now() - 25 * 3_600_000 },
      { ...mishap, code: 'KFD7X', at: g.now() - 50 * 3_600_000 },
    ]);
  });
  await openSettings(game);
  await expect(at(game, 'mishap')).toHaveText(['KFD7XToday', 'BCD23Yesterday']);
  await expect(at(game, 'mishap').first()).toHaveAttribute('aria-label', 'K F D 7 X, Today');
  await at(game, 'write-to-us').scrollIntoViewIfNeeded();
  await game.picture('broken', { also: ['small', 'tablet'] });

  await game.do((g) => g.grownUp('no'));
  await touch(game, 'write-to-us');
  await game.settled(300);
  expect(await opened(game)).toEqual([]);
  await game.do((g) => g.grownUp('yes'));
  await touch(game, 'write-to-us');
  await expect.poll(() => opened(game)).toEqual([`mailto:${brand.supportEmail}`]);
});

// ---------------------------------------------------------------- the texts of docs/legal

test('every text is there in both languages, and whoever comes back finds the line where they were', async ({
  game,
}) => {
  await game.open({ age: 'adult' });
  const texts = Object.keys(LEGAL.en).filter((id) => id !== 'refunds') as LegalId[];
  expect(texts).toHaveLength(6);
  for (const id of texts) {
    await openText(game, id);
    const page = at(game, `text-${id}`);
    for (const language of ['es', 'en'] as const) {
      // a quick finger touches twice, and where one language was there is the other one now
      await page.getByTestId(`read-in-${language}`).dblclick();
      await expect(page.getByRole('heading').first()).toHaveText(titleOf(id, language));
    }
    await leave(game, `text-${id}`);
  }

  // from one text to the next and back again
  await openText(game, 'terms-of-use');
  const link = at(game, 'text-terms-of-use').getByRole('button', { name: 'Community rules' });
  // as long as a new page takes no touch, a click looks for another place to scroll to
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await link.scrollIntoViewIfNeeded();
  const line = (await link.boundingBox())!.y;
  await link.click();
  await expect(at(game, 'text-community-rules')).toBeVisible();
  await expect(at(game, 'text-community-rules').getByRole('heading').first()).toBeInViewport();
  await leave(game, 'text-community-rules');
  await expect(at(game, 'text-terms-of-use')).toBeVisible();
  await game.settled(300);
  expect(Math.abs((await link.boundingBox())!.y - line)).toBeLessThan(2);

  // whoever has chosen another language reads the next text in it, too, and the first one is still as they left it
  const terms = at(game, 'text-terms-of-use');
  await terms.getByTestId('read-in-es').click();
  await terms.getByRole('button', { name: 'Cómo nos tratamos' }).click();
  await expect(at(game, 'text-community-rules').getByRole('heading').first()).toHaveText(
    titleOf('community-rules', 'es'),
  );
  await leave(game, 'text-community-rules');
  await expect(terms.getByRole('heading').first()).toHaveText(titleOf('terms-of-use', 'es'));
});

test('the text about money opens for a grown-up only, no matter who leads there', async ({ game }) => {
  await game.open({ age: 'kid' });
  await openSettings(game);
  await touch(game, 'read-terms-of-use');
  const terms = at(game, 'text-terms-of-use');
  const money = terms.getByRole('button', { name: 'Purchases and refunds' });

  await game.do((g) => g.grownUp('ask'));
  await money.click();
  await expect(game.page.getByTestId('grown-up-question')).toBeVisible();
  await expect(game.text('This page is for grown-ups.')).toBeAttached();
  await expect(game.page.getByTestId('text-refunds')).toHaveCount(0);
  await game.tap('Cancel');
  await expect(game.page.getByTestId('text-locked')).toHaveCount(0);
  await expect(terms).toBeVisible();

  await game.do((g) => g.grownUp('yes'));
  await money.click();
  await expect(at(game, 'text-refunds').getByRole('heading').first()).toHaveText('Purchases and refunds');
  expect((await game.state()).device.parentOpen, 'the door is shut again behind this one page').toBe(false);
});

test('eight pictures: a voice says one sentence for each of them, and it waits for the child', async ({ game }) => {
  const spoken = await listen(game);
  const last = async () => (await spoken()).filter(Boolean).at(-1);
  await game.open({ age: 'little' });
  await openSettings(game);
  await touch(game, 'read-privacy-for-children');
  await game.at('legal');
  await game.settled();
  expect(await spoken(), 'without "Read to me" nobody talks').toEqual([]);
  await touch(game, 'hear-0');
  expect(await last()).toBe(SENTENCES[0]);
  const { nickname } = await profileOf(game);
  await expect(game.page.getByLabel(`A keeper with a name badge that says "${nickname}"`)).toBeVisible();
  await game.picture('what-we-know', { also: ['small', 'tablet'] });

  await leave(game, 'text-privacy-for-children');
  await touch(game, 'switch-readAloud');
  await touch(game, 'read-privacy-for-children');
  await game.settled();
  expect(SENTENCES).toHaveLength(8);
  for (const [i, sentence] of SENTENCES.entries()) {
    if (i > 0) await touch(game, 'card-next');
    await expect.poll(last).toBe(sentence);
    // the eyes get a hyphen that keeps "grown-up" in one line, the voice gets the one of every other text
    await expect(at(game, 'text-privacy-for-children')).toContainText(unbroken(sentence));
  }
  await game.picture('what-we-know-last', { also: ['small', 'tablet'] });
  await touch(game, 'card-back');
  await expect.poll(last, { message: 'whoever goes back hears it again' }).toBe(SENTENCES[6]);

  // a page that lay under another one says nothing twice. The card comes to rest before: cards that still move lose their place (T-104)
  await game.settled();
  const words = async () => (await spoken()).filter(Boolean).length;
  const before = await words();
  await openText(game, 'privacy-notice');
  await leave(game, 'text-privacy-notice');
  await game.settled();
  expect(await words()).toBe(before);
  await expect(game.page.getByLabel('7 of 8'), 'and it shows the card from before').toBeVisible();
  await leave(game, 'text-privacy-for-children');
  await expect.poll(async () => (await spoken()).at(-1), { message: 'the voice goes with the page' }).toBeNull();
});

test('the phone of a child in a family says who can see its walks, and asks before a page opens outside', async ({
  game: mum,
  anotherPhone,
}) => {
  test.setTimeout(120_000);
  await mum.open({ age: 'adult' });
  await signUp(mum);
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, await addKid(mum));
  await openSettings(kid);
  const row = at(kid, 'read-privacy-for-children');
  await expect(row).toContainText(
    'Your grown-up can see how far and how long you walked, how many Brumigos you helped and how often you talked together.',
  );

  await kid.do((g) => g.grownUp('ask'));
  await touch(kid, 'to-credits');
  await touch(kid, 'credit-map');
  await expect(kid.page.getByTestId('grown-up-question')).toBeVisible();
  await kid.tap('Cancel');
  expect(await opened(kid)).toEqual([]);
});

// ---------------------------------------------------------------- thank you

test('the thank you needs no network, and every part tells who made it and what they allow', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.offline(true));
  await openSettings(game);
  await touch(game, 'to-credits');
  await game.at('credits');
  await game.picture('credits', { also: ['small', 'tablet'] });
  await expect(at(game, 'credit-map')).toContainText('© OpenStreetMap contributors');
  await game.do((g) => g.grownUp('yes'));
  for (const id of ['credit-code', 'credit-map', 'credit-lens', 'credit-towns', 'credit-licence'])
    await touch(game, id);
  await expect
    .poll(() => opened(game))
    .toEqual([
      brand.repository,
      'https://www.openstreetmap.org/copyright',
      'https://policies.google.com/privacy',
      'https://www.geonames.org',
      'https://creativecommons.org/licenses/by/4.0/',
    ]);

  await touch(game, 'credit-letters');
  await expect(
    at(game, 'licence')
      .getByText(/SIL OPEN FONT LICENSE/)
      .first(),
  ).toBeAttached();
  await leave(game, 'licence');
  // when the list does not come, the page stays and another try brings it
  await game.page.route(/licences/, (route) => route.abort(), { times: 1 });
  await touch(game, 'credit-software');
  await expect(game.text('The list does not open.')).toBeVisible();
  await game.tap('Try again');
  const parts = at(game, 'software').getByTestId(/^part-/);
  await expect(parts.first()).toContainText('MIT');
  await parts.first().click();
  await expect(
    at(game, 'licence')
      .getByText(/WITHOUT WARRANT/)
      .first(),
  ).toBeAttached();
});

// ---------------------------------------------------------------- weak eyes

test('letters twice as large as usual: nothing is cut on the smallest phone', async ({ game }) => {
  await game.open({ age: 'adult', size: 'small', letters: 2 });
  const call = (nickname: string) =>
    game.do((g, name) => g.stores.game.getState().run({ type: 'profile.update', patch: { nickname: name } }), nickname);
  await call('Wandering Mushroom');
  await openSettings(game);
  await game.picture('large-letters');
  await at(game, 'language-es').scrollIntoViewIfNeeded();
  await game.picture('large-letters-below');
  await openText(game, 'privacy-for-children');
  await game.picture('large-letters-pictures');
  // the names with the widest words of all, and one of three words: "Champiñón Viajero" and "Luciérnaga con Suerte"
  const badge = at(game, 'name-badge').locator('> *');
  const patch = badge.locator('xpath=ancestor::*[@role="img"]');
  for (const [nickname, locale, picture] of [
    ['Wandering Mushroom', 'en', 'widest-name'],
    ['Wandering Mushroom', 'es', 'widest-name'],
    ['Lucky Ladybird', 'es', 'three-words'],
  ] as const) {
    await call(nickname);
    await game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
    for (const letters of [1, 2]) {
      await game.do((g, times) => g.letters(times), letters);
      await game.settled(300);
      const [name, felt] = [(await badge.boundingBox())!, (await patch.boundingBox())!];
      expect(name.x, `${picture}, ${locale}, ${letters}: beside it is the flame`).toBeGreaterThanOrEqual(felt.x - 0.5);
      expect(name.x + name.width, 'and the loudspeaker').toBeLessThanOrEqual(felt.x + felt.width + 0.5);
      expect(name.y + name.height, 'and below it the sentence').toBeLessThanOrEqual(felt.y + felt.height);
      if (letters === 1) expect(name.y - felt.y, 'and above it there is room for a face').toBeGreaterThan(60);
      expect(await torn(at(game, 'text-privacy-for-children'))).toEqual([]);
    }
    await game.picture(picture, { languages: [locale] });
  }
  await game.do((g) => g.nav.push('credits'));
  await game.at('credits');
  await game.picture('large-letters-credits');
});
