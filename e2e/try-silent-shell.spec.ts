/** What the frame around all screens does by itself: the start, quick fingers, the light of the phone, the rooms of the grown-ups, and links. */
import type { Locator } from '@playwright/test';
import { largeLetters } from './support/evening.ts';
import { complaints } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';

const TYPED = 'lantern@family.test';

test('when the phone cannot be read, Wick says so instead of a picture for ever, and trying again helps', async ({
  game,
}) => {
  const { page } = game;
  // the disk makes one mistake, in the first moment of the first start
  await page.addInitScript(() => {
    if (window.name === 'started before') return;
    window.name = 'started before';
    const open = indexedDB.open.bind(indexedDB);
    let broken = true;
    indexedDB.open = (...name) => {
      if (!broken) return open(...name);
      broken = false;
      throw new Error('disk I/O error');
    };
  });
  await page.goto('/?sky');
  await expect(page.getByTestId('tripped')).toBeVisible();
  await expect(page.getByTestId('opening')).toHaveCount(0);
  await game.picture('tripped-at-the-start', { also: ['small', 'tablet'] });
  // one note for a grown-up, and nobody else stumbled over the same mistake
  expect(game.trouble.splice(0)).toEqual([expect.stringMatching(/Stumble \w{5} in start: Error: disk/)]);
  await game.tap('Try again');
  await page.waitForFunction(() => globalThis.__game?.ready());
  await game.at('welcome');
});

/** The start is over: its picture is gone and everything has come to rest. What touches or measures by itself does not wait for that. */
const opened = async (game: Game): Promise<void> => {
  await game.open({ age: 'little' });
  await expect(game.page.getByTestId('opening')).toHaveCount(0);
  await game.settled();
};
/** The one that is seen now, at rest: the bars slide in when the app opens, and a slow machine measures them before they have arrived. */
const atRest = async (game: Game, id: string): Promise<Locator> => {
  const one = game.page.getByTestId(id).filter({ visible: true }).last();
  await one.click({ trial: true });
  return one;
};
/** Touches the same place again as soon as `next` is there, long before anybody can have read it. Gives the colour of what has caught it. */
const touchTwice = async (game: Game, id: string, next: string): Promise<string> =>
  (await atRest(game, id)).evaluate(async (one: HTMLElement, selector) => {
    one.scrollIntoView({ block: 'center' });
    const { x, y, width, height } = one.getBoundingClientRect();
    one.click();
    while (!document.querySelector(selector)) await new Promise(requestAnimationFrame);
    const caught = document.elementFromPoint(x + width / 2, y + height / 2) as HTMLElement;
    caught.click();
    return getComputedStyle(caught).backgroundColor;
  }, next);

test('the second touch of a quick finger never reaches what has just come', async ({ game }) => {
  await opened(game);
  const ground = await touchTwice(game, 'hud-light', '[data-testid=screen-bag]');
  expect(ground, 'without a colour Android hands drags and taps on the stage through').not.toBe('rgba(0, 0, 0, 0)');
  await game.settled();
  await expect(game.page.getByTestId('screen-bag'), 'the ground of a sheet').toBeVisible();
  await game.page.getByTestId('back').click();

  await game.do((g) => g.nav.push('gallery', { page: 'surfaces' }));
  await touchTwice(game, 'ask', '[data-testid=dialog]');
  await game.settled();
  await expect(game.control('Yes, home'), 'the ground of a question').toBeVisible();
  await game.tap('A little longer');
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);

  await game.do((g) => g.nav.push('gallery', { page: 'type' }));
  await expect(game.page.getByTestId('screen-gallery')).toHaveCount(2);
  await game.settled();
  await touchTwice(game, 'back', '[data-testid=screen-gallery]:not([aria-hidden=true]) [data-testid=ask]');
  await game.settled();
  expect((await game.state()).screen, 'one page back, not two').toBe('gallery');
  await expect(game.page.getByTestId('ask')).toBeVisible();
});

test('a slow phone counts from the first picture of what is new: before that nobody can have seen it', async ({
  game,
}) => {
  await opened(game);
  await (await atRest(game, 'hud-light')).evaluate(async (light: HTMLElement) => {
    const { x, y, width, height } = light.getBoundingClientRect();
    const made = new Promise<void>((done) => {
      const watch = new MutationObserver(() => {
        if (!document.querySelector('[data-testid=screen-bag]')) return;
        watch.disconnect();
        // the bag is there, and so long the phone draws its first picture
        const drawn = performance.now() + 900;
        while (performance.now() < drawn);
        done();
      });
      watch.observe(document.body, { childList: true, subtree: true });
    });
    light.click();
    await made;
    // the second touch has been waiting since then
    for (let picture = 0; picture < 3; picture++) await new Promise(requestAnimationFrame);
    (document.elementFromPoint(x + width / 2, y + height / 2) as HTMLElement).click();
  });
  await game.settled();
  await expect(game.page.getByTestId('screen-bag')).toBeVisible();
  // and it does not stay in the way
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
});

/** The middle of these places as soon as they are there, long before anybody can have seen them. */
const middlesOf = (game: Game, ...ids: string[]): Promise<Array<{ x: number; y: number; id: number }>> =>
  game.page.evaluate(async (wanted) => {
    const find = (id: string) => document.querySelector(`[data-testid=${id}]`);
    while (!wanted.every(find)) await new Promise(requestAnimationFrame);
    return wanted.map((id, finger) => {
      const { x, y, width, height } = find(id)!.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2, id: finger };
    });
  }, ids);
const touchAtOnce = async (game: Game, id: string): Promise<void> => {
  const [middle] = await middlesOf(game, id);
  await game.page.evaluate(({ x, y }) => (document.elementFromPoint(x, y) as HTMLElement).click(), middle!);
};

test('where thumbs are held a quick one counts, and still no second touch sends anybody out alone', async ({
  game,
}) => {
  await game.open({ age: 'tween' });
  await game.tap('Start our walk');
  await touchAtOnce(game, 'handshake-alone');
  await game.settled();
  expect((await game.state()).player.outing, 'nobody has seen "I walk alone today" yet').toBeNull();
  await game.do((g) => g.nav.back());
  await game.at('globe');
  await game.settled();

  const hand = await game.page.context().newCDPSession(game.page);
  await game.tap('Start our walk');
  const touchPoints = await middlesOf(game, 'thumb-big', 'thumb-small');
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
  await expect(game.text(/I’m awake/)).toBeVisible();
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  expect((await game.state()).player.outing).toMatchObject({ together: true });
});

test('two thumbs that are quicker than the picture wake a friend, too, and one touch does nothing yet', async ({
  game,
}) => {
  await opened(game);
  /** A friend that is ready to grow up, and its great moment. A state that takes weeks is written into the store. */
  const ready = (speciesId: string): Promise<void> =>
    game.do((g, id) => {
      const { player } = g.stores.game.getState();
      const [model] = Object.values(player.creatures);
      const friend = { ...model!, uid: id, speciesId: id, love: 1_100, level: 1 };
      const wallet = { ...player.wallet, thread: 900 };
      g.stores.game.setState({
        player: { ...player, wallet, creatures: { ...player.creatures, [id]: friend } },
      });
      g.nav.push('glowUp', { uid: id });
    }, speciesId);
  const now = async (id: string): Promise<string> => (await game.state()).player.creatures[id]!.speciesId;

  await ready('soxolo');
  await touchAtOnce(game, 'glow-start');
  await game.settled();
  expect(await now('soxolo'), 'nobody has seen the button yet').toBe('soxolo');
  await game.do((g) => g.nav.back());
  await game.at('globe');

  await ready('pieceful');
  await touchAtOnce(game, 'not-now');
  await game.settled();
  await game.at('glowUp');
  await game.do((g) => g.nav.back());
  await game.at('globe');

  await ready('pieceful');
  const hand = await game.page.context().newCDPSession(game.page);
  const touchPoints = await middlesOf(game, 'thumb-big', 'thumb-small');
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
  await expect.poll(() => now('pieceful')).toBe('jigsawyer');
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
});

test('with big buttons one touch is a whole thumb, so there a quick one does not count', async ({ game }) => {
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true }));
  await game.tap('Start our walk');
  await touchAtOnce(game, 'thumb-big');
  await game.settled();
  await expect(game.text(/Two thumbs, please/)).toBeVisible();
  await game.tap('Big thumb');
  await expect(game.text(/one warm thumb/)).toBeVisible();
});

test('two touches in one moment are one: they come before the glass has changed', async ({ game }) => {
  const twice = (id: string): Promise<void> =>
    game.page
      .getByTestId(id)
      .filter({ visible: true })
      .last()
      .evaluate((one: HTMLElement) => {
        one.click();
        one.click();
      });
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.nav.push('gallery', { page: 'surfaces' });
    g.nav.push('gallery', { page: 'type' });
  });
  await game.settled();
  await twice('back');
  await game.settled();
  expect((await game.state()).screen).toBe('gallery');

  await twice('ask');
  await game.tap('A little longer');
  await game.settled();
  await expect(game.page.getByTestId('dialog'), 'one question, one answer').toHaveCount(0);

  await game.do((g) => g.nav.push('bag'));
  await expect(game.page.getByTestId('screen-bag')).toBeVisible();
  await game.settled();
  // the ground of the sheet
  await game.page
    .getByTestId('screen-bag')
    .getByTestId('sheet-veil')
    .evaluate((one: HTMLElement) => {
      one.click();
      one.click();
    });
  await game.settled();
  expect((await game.state()).screen).toBe('gallery');
});

test('a note leaves the title of a sheet and the way back free', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.nav.push('bag'));
  const back = game.page.getByTestId('back').filter({ visible: true });
  await expect(back).toBeVisible();
  await game.do((g) => g.give([{ type: 'xp', amount: 4_000 }]));
  const note = game.control(/^Keeper level \d/);
  await expect(note).toBeVisible();
  await game.settled();
  const [above, below] = [(await note.boundingBox())!, (await back.boundingBox())!];
  expect(above.y).toBeGreaterThan(0);
  expect(above.y + above.height).toBeLessThanOrEqual(below.y);
  await game.picture('a-note-over-a-sheet', { languages: ['en'], also: ['phone'] });
});

for (const { letters, tongue, words, who } of [
  { letters: 1, tongue: 'en', words: /moves into your garden/, who: 'drippopotamus' },
  { letters: 1, tongue: 'es', words: /se muda a tu jardín/, who: 'couchameleon' },
  { letters: 2, tongue: 'en', words: /moves into your garden/, who: 'drippopotamus' },
  { letters: 2, tongue: 'es', words: /se muda a tu jardín/, who: 'couchameleon' },
] as const)
  test(`a long note over a full bag on the smallest phone leaves the way back free, letters ${letters}, ${tongue}`, async ({
    game,
  }) => {
    const { page } = game;
    await game.open({ age: 'kid', size: 'small', letters });
    await game.do((g, locale) => g.stores.device.getState().change({ locale }), tongue);
    await game.do((g) =>
      g.give(['firefly-jar', 'wind-chime', 'warm-milk'].map((id) => ({ type: 'item' as const, id, qty: 2 }))),
    );
    await game.do((g) => g.nav.push('bag'));
    const back = page.getByTestId('back').filter({ visible: true });
    await expect(back).toBeVisible();
    await game.settled();
    // as many as may wait, so that a slow machine has its picture before the last one has gone
    await game.do((g, speciesId) => g.give(Array(5).fill({ type: 'creature', speciesId })), who);
    await expect(page.getByTestId('toast')).toContainText(words);
    // measured inside of the page, in one moment: a note does not wait for questions from outside
    const seen = await page.evaluate(async () => {
      const find = (id: string) => [...document.querySelectorAll(`[data-testid=${id}]`)].at(-1)!;
      const box = (id: string) => find(id).getBoundingClientRect();
      for (let before = Number.NaN; Math.abs(box('toast').top - before) > 0.5 || Number.isNaN(before); ) {
        before = box('toast').top;
        await new Promise((done) => setTimeout(done, 150));
      }
      const [above, below] = [box('toast'), box('back')];
      return {
        covered: Math.min(above.bottom - below.top, below.right - above.left),
        touched: find('back').contains(
          document.elementFromPoint(below.x + below.width / 2, below.y + below.height / 2),
        ),
      };
    });
    expect(seen.covered, 'points of the way back under the note').toBeLessThanOrEqual(0);
    expect(seen.touched, 'a finger on the way back finds it').toBe(true);
    await game.picture(`a-long-note${letters === 1 ? '' : '-large-letters'}`, { languages: [tongue] });
    // nobody has to wait until the notes have gone
    await back.click({ timeout: 5_000 });
    await game.at('globe');
  });

for (const { place, buttons } of [
  { place: 'garden', buttons: ['garden-ways'] },
  { place: 'family', buttons: ['teacup'] },
] as const)
  test(`somebody moves in, and every button of the ${place} still answers, with small and with large letters`, async ({
    game,
  }) => {
    const { page } = game;
    const note = page.getByTestId('toast');
    await game.open({ age: 'kid', size: 'small' });
    await game.do((g, id) => g.nav.reset(id), place);
    await game.at(place);
    for (const [letters, size] of [
      [1, 'small'],
      [2, 'small'],
      [2, 'phone'],
    ] as const) {
      await page.setViewportSize(SIZES[size]);
      await game.do((g, times) => g.letters(times), letters);
      await game.settled();
      await game.do((g) => g.give([{ type: 'creature', speciesId: 'drippopotamus' }]));
      await expect(note).toBeVisible();
      await page.waitForTimeout(600);
      const lost = await page.evaluate(
        (ids) => {
          const { bottom } = document.querySelector('[data-testid=toast]')!.getBoundingClientRect();
          return ids.filter(
            (id) => document.querySelector(`[data-testid=${id}]`)!.getBoundingClientRect().top < bottom,
          );
        },
        buttons as readonly string[],
      );
      expect(lost, `letters ${letters}, ${size}`).toEqual([]);
      await game.picture(`a-note-${place}-${size}-${letters}`, { languages: ['en'] });
      if (await note.count()) await note.click({ timeout: 2_000 }).catch(() => {});
      await expect(note).toHaveCount(0);
    }
  });

test('nobody misses a note because of a question or a meeting: it waits, and then it has its whole time', async ({
  game,
}) => {
  const { page } = game;
  // the page has a button of that name, too
  const note = page.getByTestId('toast').filter({ hasText: /moves into your garden/ });
  const friend = (...who: string[]): Promise<unknown> =>
    game.do((g, all) => g.give(all.map((speciesId) => ({ type: 'creature' as const, speciesId }))), who);
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('gallery', { page: 'surfaces' }));
  await game.settled();
  await game.page.getByTestId('ask').click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  await friend('drippopotamus');
  await game.settled();
  await expect(note, 'below a question nobody can read it').toHaveCount(0);
  await game.tap('A little longer');
  await expect(note).toContainText('Drippopotamus');
  // the next question comes over it, and somebody thinks for longer than a note stays
  await game.page.getByTestId('ask').click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  await page.waitForTimeout(7_000);
  await expect(note).toHaveCount(1);
  await game.tap('A little longer');
  await expect(page.getByTestId('dialog')).toHaveCount(0);
  await expect(note).toContainText('Drippopotamus');
  await note.click();
  await expect(note).toHaveCount(0);

  await game.do((g) => g.nav.back());
  await game.at('globe');
  await friend('couchameleon', 'pieceful');
  await expect(note).toBeVisible();
  await game.do((g) => g.nav.push('handshake'));
  await game.at('handshake');
  await expect(note, 'here the two thumbs are what counts').toHaveCount(0);
  await game.do((g) => g.nav.back());
  await game.at('globe');
  await expect(note).toBeVisible();
});

test('the phone stays bright from the first thumb to the good night, without a gap between two screens', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  const switched = async () => (await game.do((g) => g.diary())).awake;
  // the welcome is open for a blink. A sleeping globe is no reason to empty the battery
  await expect.poll(async () => (await switched()).at(-1) ?? false).toBe(false);
  const before = (await switched()).length;
  const light = async () => (await switched()).slice(before);
  await game.tap('Start our walk');
  await game.hold(['Big thumb', 'Little thumb'], () => game.at('globe'));
  await game.do((g) => g.walk(30, 45));
  await game.tap('To the campfire');
  await game.tap('Home');
  await game.at('campfire');
  await game.settled(1_000);
  expect(await light()).toEqual([true]);
  await game.tap('Home');
  await expect(game.control(/Good night, phone/)).toBeVisible();
  expect(await light()).toEqual([true, false]);
});

/** Multiplies like a grown-up and taps the answer. */
async function answerAsGrownUp(game: Game): Promise<void> {
  const { factors } = (await game.do((g) => g.question()))!;
  for (const digit of String(factors[0] * factors[1])) await game.page.getByTestId(`grown-up-key-${digit}`).click();
  await game.page.getByTestId('grown-up-key-sign-check').click();
}
/** The rest of the five minutes passes at once. */
const timeIsOver = (game: Game): Promise<void> =>
  game.do((g) => g.stores.device.setState({ parentUntil: g.services.clock.now() + 1_500 }));

test.only('after five minutes the rooms of the grown-ups ask who is there, and nothing that was typed gets lost', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  // the workshop has the only field in every test build: here it is a page of the grown-ups
  await game.do((g) => {
    const { define } = g.nav as unknown as { define(id: string): object };
    Object.assign(define('gallery'), { grownUp: true });
    g.nav.push('gallery', { page: 'controls' });
  });
  const question = game.page.getByTestId('grown-up-question');
  await expect(question).toBeVisible();
  await answerAsGrownUp(game);
  await game.at('gallery');
  await game.page.getByLabel('E-mail').fill(TYPED);

  await timeIsOver(game);
  await expect(question).toBeVisible();
  await expect(game.text(/Five minutes are over/)).toBeVisible();
  await game.picture('still-here', { languages: ['en'], also: ['small', 'tablet'] });
  await expect(game.control('Cancel')).toBeInViewport();
  // eyes that need large letters, on the smallest phone: the words give way, never the keys or the way out
  await game.page.setViewportSize(SIZES.small);
  await largeLetters(game);
  for (const id of ['grown-up-sum', 'grown-up-key-sign-check', 'grown-up-cancel'])
    await expect(game.page.getByTestId(id)).toBeInViewport({ ratio: 1 });
  await game.picture('still-here-large-letters', { languages: ['en'] });
  await game.page.setViewportSize(SIZES.phone);
  await answerAsGrownUp(game);
  await expect(question).toHaveCount(0);
  await game.at('gallery');
  await expect(game.page.getByLabel('E-mail')).toHaveValue(TYPED);
  expect((await game.state()).device.parentOpen).toBe(true);

  // now the phone is in the hands of the child. The question is written in the language of the moment when it was asked
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await timeIsOver(game);
  await expect(question).toBeVisible();
  await game.picture('sigue-aqui', { languages: ['es'], also: ['small'] });
  expect((await game.state()).screen).toBe('gallery');
  await game.tap('Cancelar');
  await game.at('globe');
  await expect(question).toHaveCount(0);
  expect((await game.state()).device.parentOpen).toBe(false);
});

test('what was asked in the rooms of the grown-ups goes with them: a child finds no "Remove" to touch', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    const { define } = g.nav as unknown as { define(id: string): object };
    Object.assign(define('gallery'), { grownUp: true });
    g.grownUp('yes');
    g.nav.push('gallery', { page: 'surfaces' });
  });
  await game.page.getByTestId('ask-grown-up').click();
  await expect(game.text('Remove this phone?')).toBeVisible();
  await game.do((g) => g.grownUp('ask'));
  await timeIsOver(game);
  await game.page.getByTestId('grown-up-cancel').click();
  await game.at('globe');
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);
  expect((await game.state()).device.parentOpen).toBe(false);
});

test('the rooms close without a question when nobody is inside', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.parent(true));
  await timeIsOver(game);
  await expect.poll(async () => (await game.do((g) => g.stores.device.getState())).parentUntil).toBe(0);
  expect(await game.do((g) => g.question())).toBeNull();
});

const invite = (game: Game): Promise<void> => game.do((g) => g.link('mirabrilla://join?code=7KQ2M9XW'));

test('an invitation is heard at any time: a new phone stands in the welcome when its camera reads the code', async ({
  game,
}) => {
  await game.open({ as: 'new' });
  await game.at('welcome');
  // anybody can send a link: a grown-up is asked first, and "no" is the end of it
  await invite(game);
  await expect(game.page.getByTestId('grown-up-question')).toBeVisible();
  await game.page.getByTestId('grown-up-cancel').click();
  await expect(game.page.getByTestId('grown-up-question')).toHaveCount(0);
  await game.settled();
  expect((await game.state()).screen).toBe('welcome');

  await invite(game);
  await answerAsGrownUp(game);
  await game.at('joinFamily');
  await game.do((g) => g.nav.back());
  await game.at('welcome');
  await game.settled();
  await expect(game.page.getByTestId('screen-joinFamily'), 'touched twice, opened once').toHaveCount(0);
});

test('an invitation fetches the app back to the front, and is not closed together with the rooms that were left open', async ({
  game,
}) => {
  const appIs = (state: 'hidden' | 'visible'): Promise<void> =>
    game.page.evaluate((now) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: now });
      document.dispatchEvent(new Event('visibilitychange'));
    }, state);
  await game.open({ age: 'kid' });
  // a grown-up was inside and has taken the camera of the phone. It needs longer than the minute in which the rooms stay open
  await game.do((g) => g.parent(true));
  await appIs('hidden');
  await game.do((g) => g.passTime(2 * 60_000));
  // a phone tells about the link first, and then that the app is in front
  await invite(game);
  await appIs('visible');
  await expect(game.page.getByTestId('grown-up-question')).toBeVisible();
  await answerAsGrownUp(game);
  await game.at('joinFamily');
});

test('words that a browser writes and no phone would show are noticed in every picture', async ({ game }) => {
  await opened(game);
  expect(await complaints(game.page)).toEqual([]);
  // as if somebody had written {name} into a view instead of a text
  await game.page.getByTestId('tab-bar').evaluate((bar) => bar.append('Nana'));
  expect(await complaints(game.page)).toContain('a text lies outside of <Text>, and no phone shows it: "Nana"');
});

import { loseSizes } from './support/sizes.ts';
if (process.env.SILENT) test.beforeEach(async ({ game }) => loseSizes(game));
