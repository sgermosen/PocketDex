/** The stories of the globes: on a screen of their own, and at the campfire when one was earned on the way. */
import type { Screens } from '../apps/mobile/src/contracts/nav.ts';
import { afterTheNotes, homeIsTheBiggest, turnCard, walkToTheFire } from './support/campfire.ts';
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { goToStage } from './support/journey.ts';
import { listen } from './support/voice.ts';

/** The words of the open bubble. What is not written yet is there already, but nobody can see it. */
const bubble = (game: Game) => game.page.getByTestId('story').locator('[aria-live]');
// a word with a hyphen is an element of its own (ui/text/together.tsx), so it is always the last one
const unwritten = (game: Game) => bubble(game).locator(':scope > *').last();
/** Right after something new has come a touch does nothing yet: nobody can have read it. */
const somethingToRead = (game: Game) => expect(game.page.getByTestId('first-moments')).toHaveCount(0);
/** Touches the picture, far away from every button. */
async function touchTheStory(game: Game): Promise<void> {
  await somethingToRead(game);
  await game.page.mouse.click(game.page.viewportSize()!.width / 2, 200);
  await game.page.waitForTimeout(80);
}
/** Waits for this bubble, until its last word is written. */
async function hear(game: Game, words: RegExp): Promise<void> {
  await expect(bubble(game).filter({ hasText: words })).toBeVisible();
  await expect(unwritten(game)).toHaveText('');
}
/** "4 of 5": which card at the fire is in the middle. */
const cards = (game: Game) => game.page.getByLabel(/^\d of \d$/);
/** A busy machine needs longer for a touch than for a sentence. From now on the letters take their time, so that there is something left to touch. */
const writeSlowly = (game: Game) =>
  game.page.evaluate(() => {
    const usual = window.setInterval.bind(window);
    window.setInterval = ((run: () => void, ms: number) => usual(run, ms * 5)) as typeof window.setInterval;
  });
/** Children touch everything twice, and so does a hand that trembles. */
async function touchTwice(game: Game, testId: string): Promise<void> {
  const { x, y, width, height } = (await game.page.getByTestId(testId).filter({ visible: true }).boundingBox())!;
  const middle = [x + width / 2, y + height / 2] as const;
  await game.page.mouse.click(...middle);
  await game.page.waitForTimeout(120);
  await game.page.mouse.click(...middle);
  await game.page.waitForTimeout(120);
}

test('the first globe tells how it begins, from the first bubble to the last', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('story', { beats: 'intro', realm: 'cozy-hollow' }));
  await hear(game, /This is the Hollow/);
  expect((await game.state()).player.realms['cozy-hollow']?.introSeen).toBe(true);
  await game.picture('nana', { also: ['small', 'tablet'] });
  await touchTheStory(game);
  await hear(game, /It is so foggy/);
  await game.picture('wick', { also: ['small'] });
  await touchTheStory(game);
  await hear(game, /Five minutes ago/);
  await game.picture('hurry', { also: ['small', 'tablet'] });
  await touchTheStory(game);
  await hear(game, /That was my grandson/);
  await touchTheStory(game);
  await game.at('globe');
});

test('nobody has to listen to the end', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('story', { beats: 'intro', stage: 'ch-04' }));
  await expect(game.text('Pyjama Pals')).toBeVisible();
  await game.tap('Skip');
  await game.at('globe');
  expect((await game.state()).player.flags['seen:intro:cozy-hollow']).toBe(4);
});

test('whoever touches everything twice misses no word, and is at the fire again', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'bw-07', { done: true });
  await walkToTheFire(game);
  for (let card = 1; card < 4; card++) await turnCard(game);
  await writeSlowly(game);
  await touchTwice(game, 'campfire-story');
  await game.at('story');
  await somethingToRead(game);
  await touchTwice(game, 'story-next');
  await expect(bubble(game), 'the second touch has not taken the sentence away').toContainText(
    'Four hours for one metre!',
  );
  await expect(unwritten(game), 'the first one has shown the rest of it').toHaveText('');
  await somethingToRead(game);
  await touchTwice(game, 'story-next');
  await hear(game, /Did he just say he had a snail/);
  await somethingToRead(game);
  await touchTwice(game, 'story-next');
  await game.at('campfire');
  await expect(cards(game)).toHaveAttribute('aria-label', '4 of 5');
  await expect(game.control('And then?')).toBeInViewport();
});

test('a small child touches whoever speaks, and does not close the story when somebody on the other side begins', async ({
  game,
}) => {
  await game.open({ age: 'little', size: 'small' });
  await game.do((g) => g.nav.push('story', { beats: 'intro', realm: 'cozy-hollow' }));
  const face = game.page.getByTestId('story').getByRole('img', { name: 'Nana Mira' });
  await hear(game, /This is the Hollow/);
  const { x, y, width, height } = (await face.boundingBox())!;
  for (const words of [/It is so foggy/, /Five minutes ago/, /That was my grandson/]) {
    await somethingToRead(game);
    await game.page.mouse.click(x + width / 2, y + height / 2);
    await hear(game, words);
  }
});

test('who is still in the Mist looks like it, and keeps its name to itself', async ({ game }) => {
  const story = game.page.getByTestId('story');
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('story', { beats: 'intro', stage: 'ea-12' }));
  await hear(game, /Now her own name is gone/);
  await touchTheStory(game);
  await hear(game, /You I know/);
  await expect(story.getByText('Somebody in the Mist')).toBeVisible();
  await expect(story.getByText('Memorabelle')).toHaveCount(0);
  await game.picture('misted', { also: ['small', 'tablet'] });
  await game.tap('Skip');
  await expect(story, 'the first story has faded away').toHaveCount(0);
  await game.do((g) => g.nav.push('story', { beats: 'outro', stage: 'ea-12' }));
  await hear(game, /The man with the goose/);
  await expect(story.getByText('Memorabelle')).toBeVisible();
});

test('a stage without a story opens nothing', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('story', { beats: 'outro', stage: 'ch-05' }));
  await game.at('globe');
  await expect(game.page.getByTestId('story')).toHaveCount(0);
});

/** The longest bubble, in letters for weak eyes, on the smallest phone. */
async function tellInVeryLargeLetters(game: Game): Promise<void> {
  await game.open({ age: 'adult', size: 'small' });
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.page.addStyleTag({
    content: '[data-testid=story] [aria-live] { font-size: 30px !important; line-height: 42px !important }',
  });
  await game.do((g) => g.nav.push('story', { beats: 'intro', stage: 'ea-12' }));
  await hear(game, /Tiene una historia para cada foto/);
}
const longest = (game: Game) => game.page.getByTestId('story').getByText(/Tiene una historia/);
/** How much of it cannot be seen yet, in points. A little air below the last line does not count. */
const hidden = (game: Game) =>
  longest(game).evaluate((line) => {
    const box = line.parentElement!.parentElement!;
    return Math.max(0, box.scrollHeight - box.clientHeight - box.scrollTop - 8);
  });
/** The same, as soon as the words stand still. */
async function hiddenAtRest(game: Game): Promise<number> {
  let before = -1;
  for (let now = await hidden(game); now !== before; now = await hidden(game)) {
    before = now;
    await game.page.waitForTimeout(200);
  }
  return before;
}

test('very large letters on the smallest phone: the longest bubble scrolls, and the way on stays where it is', async ({
  game,
}) => {
  await tellInVeryLargeLetters(game);
  const [title, words, onward, face, skip] = await Promise.all(
    [
      game.text('Todos los nombres menos el suyo'),
      longest(game),
      game.page.getByTestId('story-next'),
      game.page.getByTestId('story').getByRole('img', { name: 'Conde Prisas' }),
      game.page.getByTestId('story-skip'),
    ].map((one) => one.boundingBox()),
  );
  expect(words!.y, 'the text begins below the title').toBeGreaterThan(title!.y + title!.height);
  expect(onward!.y + onward!.height).toBeLessThanOrEqual(568);
  // the words need all of the room, so there is no free corner. On the other side stands whoever speaks next
  expect(skip!.x + skip!.width, 'the way to skip stands between the faces').toBeLessThan(face!.x);
  expect(skip!.x).toBeGreaterThan(320 - face!.x);
  await game.picture('large-letters', { languages: ['es'] });

  let before = await hidden(game);
  expect(before).toBeGreaterThan(0);
  while (before > 0) {
    await touchTheStory(game);
    await expect.poll(() => hidden(game), 'a touch shows more of the sentence').toBeLessThan(before);
    before = await hiddenAtRest(game);
  }
  await touchTheStory(game);
  await expect(longest(game), 'after its end a touch turns the page').toHaveCount(0);
});

test('very large letters on a slow phone: no page is turned while the words are still on their way', async ({
  game,
}) => {
  await tellInVeryLargeLetters(game);
  // so slow that the finger is back before anything has moved
  await game.page.evaluate(() => {
    const scroll = Element.prototype.scroll as (to: ScrollToOptions) => void;
    Element.prototype.scroll = function (to?: ScrollToOptions | number) {
      if (typeof to === 'object' && to.behavior !== 'smooth') scroll.call(this, to);
    };
  });
  let before = await hidden(game);
  expect(before).toBeGreaterThan(0);
  while (before > 0) {
    await touchTheStory(game);
    expect(await hidden(game), 'the words have not moved yet').toBe(before);
    await touchTheStory(game);
    await expect.poll(() => hidden(game), 'the second touch brings them').toBeLessThan(before);
    before = await hidden(game);
  }
  await touchTheStory(game);
  await expect(longest(game)).toHaveCount(0);
});

test('a small story is told at the fire, once', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'ch-03', { done: true });
  await walkToTheFire(game);
  await expect(cards(game)).toHaveAttribute('aria-label', '1 of 5');
  await turnCard(game);
  await turnCard(game);
  const told = async () => (await game.state()).player.flags['seen:outro:cozy-hollow:stages'];
  expect(await told(), 'nobody has seen it yet').toBeUndefined();
  await turnCard(game);
  await expect(game.text('A story for tonight')).toBeInViewport();
  await expect(game.text(/A dream seed! It opens when/)).toBeInViewport();
  await expect(game.control('And then?')).toHaveCount(0);
  expect(await told()).toBe(3);
  await afterTheNotes(game);
  await game.picture('fire-one-bubble', { also: ['small', 'tablet'] });
  await homeIsTheBiggest(game);
  await turnCard(game);
  await expect(game.text('Thank you')).toBeInViewport();
  await game.tap('Home');
  await expect(game.control(/Good night, phone/)).toBeVisible();

  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');
  await walkToTheFire(game);
  await expect(cards(game)).toHaveAttribute('aria-label', '1 of 4');
});

test('the end of a globe is told at the fire, and the fire is still there afterwards', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'ch-12', { done: true });
  await walkToTheFire(game, 'snoozle');
  await turnCard(game);
  await turnCard(game);
  await game.tap('We talked about it');
  await turnCard(game);
  await expect(game.text(/This patch is the first day of school/)).toBeInViewport();
  expect((await game.state()).player.flags['seen:outro:cozy-hollow']).toBeUndefined();
  await afterTheNotes(game);
  await game.picture('fire-long-story', { also: ['small', 'tablet'] });
  await homeIsTheBiggest(game);

  await game.tap('And then?');
  await game.at('story');
  expect((await game.state()).player.flags['seen:outro:cozy-hollow']).toBe(1);
  await hear(game, /This patch is the first day of school/);
  await game.picture('guardian', { also: ['small', 'tablet'] });
  await touchTheStory(game);
  await hear(game, /My blue pyjamas/);
  await touchTheStory(game);
  await hear(game, /He forgot an alarm clock/);
  await touchTheStory(game);
  await hear(game, /One globe is bright again/);
  await touchTheStory(game);
  await game.at('campfire');

  // the same card, and all the others are what they were
  await expect(cards(game)).toHaveAttribute('aria-label', '4 of 5');
  await expect(game.control('And then?')).toBeInViewport();
  await turnCard(game);
  await expect(game.text('Thank you')).toBeInViewport();
  await turnCard(game, 'back');
  await turnCard(game, 'back');
  await expect(game.text(/Dozibel heard every word/)).toBeInViewport();
  await turnCard(game, 'back');
  await turnCard(game, 'back');
  await expect(game.text('Our steps')).toBeInViewport();
  await expect(game.text('320 m')).toBeInViewport();
  expect((await game.state()).player.trail.outings, 'the walk has ended once').toBe(1);
  await game.tap('Home');
  await expect(game.control(/Good night, phone/)).toBeVisible();

  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');
  await walkToTheFire(game);
  await expect(cards(game)).toHaveAttribute('aria-label', '1 of 4');
});

test('the longest story at the fire in very large letters: the way home stays, and the story goes on', async ({
  game,
}) => {
  await game.open({ age: 'adult', size: 'small' });
  await goToStage(game, 'bw-07', { done: true });
  await walkToTheFire(game);
  for (let card = 1; card < 4; card++) await turnCard(game);
  const edges = await game.page
    .getByTestId('campfire-card')
    .evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().bottom)));
  expect(edges).toHaveLength(5);
  expect(new Set(edges), 'all cards stand on the same line').toHaveProperty('size', 1);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await expect(game.text(/Cuatro horas para un metro/)).toBeInViewport();
  await largeLetters(game, 1.7);
  await homeIsTheBiggest(game);
  await game.picture('fire-large-letters', { languages: ['es'] });
  await game.tap('¿Y después?');
  await game.at('story');
});

test('read to me: each line is spoken when it is its turn, and only once', async ({ game }) => {
  const spoken = await listen(game);
  const times = async (words: RegExp) => (await spoken()).filter((line) => line && words.test(line)).length;

  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await goToStage(game, 'ch-12', { done: true });
  await walkToTheFire(game);
  await turnCard(game);
  await turnCard(game);
  expect(await times(/This patch/), 'nobody looks at the card yet').toBe(0);
  await turnCard(game);
  expect(await times(/This patch/)).toBe(1);
  await game.tap('And then?');
  await game.at('story');
  // by now the campfire is asleep. It must not take the voice of the story with it
  await game.page.waitForTimeout(900);
  expect((await spoken()).at(-1)).toMatch(/This patch/);
  await game.tap('Skip');
  expect((await spoken()).at(-1), 'whoever leaves hears no more of it').toBeNull();
  await game.at('campfire');
  await game.page.waitForTimeout(900);
  expect((await spoken()).at(-1), 'nobody says it again').toBeNull();
  expect(await times(/This patch/)).toBe(2);
  // a touch says it once more, on the words or on the face, and nobody talks on when the phone goes to bed
  await game.text(/This patch/).click();
  expect(await times(/This patch/)).toBe(3);
  await game.page.getByTestId('campfire-card').getByRole('img', { name: 'Quiltimoth' }).first().click();
  expect(await times(/This patch/)).toBe(4);
  expect((await spoken()).at(-1)).toMatch(/This patch/);
  await game.tap('Home');
  await expect(game.page.getByTestId('good-night')).toBeVisible();
  expect((await spoken()).at(-1), 'the fire is out').toBeNull();
});

test('read to me: nobody talks on in a pocket', async ({ game }) => {
  const spoken = await listen(game);
  const pocket = (inside: boolean) =>
    game.page.evaluate((hidden) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
    }, inside);
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await game.do((g) => g.nav.push('story', { beats: 'intro', realm: 'cozy-hollow' }));
  await expect.poll(async () => (await spoken()).at(-1)).toMatch(/This is the Hollow/);
  await pocket(true);
  expect((await spoken()).at(-1)).toBeNull();
  await pocket(false);
  await hear(game, /This is the Hollow/);
  expect((await spoken()).at(-1), 'it does not begin again by itself').toBeNull();
  await game.tap('Read it to me');
  expect((await spoken()).at(-1)).toMatch(/This is the Hollow/);
});

/** With the 3D picture, which takes its time without a graphics card: until the guardian is there and the camera stands still. */
async function meetTheGuardian(game: Game, story: Screens['story']): Promise<void> {
  await game.open({ age: 'kid', stage: true });
  await game.do((g, wanted) => g.nav.push('story', wanted), story);
  await expect(game.page.getByTestId('story')).toBeVisible({ timeout: 60_000 });
  await expect(unwritten(game)).toHaveText('', { timeout: 60_000 });
  await game.do((g) => g.stage(40_000, true));
  await game.settled(4_000);
}

test('with the 3D picture: the guardian waits in the Mist until its last stage is over', async ({ game }) => {
  test.setTimeout(170_000);
  await meetTheGuardian(game, { beats: 'intro', stage: 'ch-12' });
  await game.picture('stage-mist', { languages: ['es'] });
});

test('with the 3D picture: afterwards it tells the end in its true colours', async ({ game }) => {
  test.setTimeout(170_000);
  await meetTheGuardian(game, { beats: 'outro', realm: 'cozy-hollow' });
  await game.picture('stage-free', { languages: ['es'], also: ['small'] });
});
