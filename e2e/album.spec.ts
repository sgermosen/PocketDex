/** The album: a book that opens where something has happened, and the page of one Brumigo with something to talk about. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const heard = async (game: Game, sound: string): Promise<number> =>
  (await game.do((g) => g.diary().sounds)).filter((id) => id === sound).length;
/** In the real game the page has told it long ago when somebody opens the album. */
const befriend = async (game: Game, ids: string[]): Promise<void> => {
  const names = await game.do((g, all) => {
    g.give(all.map((speciesId) => ({ type: 'creature' as const, speciesId })));
    return all.map((id) => g.stores.game.getState().content.speciesById.get(id)!.name);
  }, ids);
  // one note after the other, with a moment of silence between them
  for (const name of names) {
    const note = game.page.getByText(new RegExp(`^${name} moves into your garden`, 'i'));
    await expect(note).toBeVisible();
    await expect(note).toHaveCount(0);
  }
};
const album = (game: Game) => game.do((g) => g.nav.reset('album'));
const sticker = (game: Game, id: string) => game.page.getByTestId(`sticker-${id}`).filter({ visible: true });
const bookmark = (game: Game, id: string) => game.page.getByTestId(`bookmark-${id}`);
/** All eight places of the page on top. */
const places = (game: Game) => game.page.locator('[data-testid^="sticker-"]').filter({ visible: true });
/** Nobody has looked yet: a friend from the start would press itself in otherwise. */
const looked = (game: Game) => game.do((g) => g.run({ type: 'flag', key: 'ui:album', value: g.services.clock.now() }));

/** Somebody was seen in the Mist, and goes on. */
const meetInTheMist = (game: Game, speciesId: string) =>
  game.do((g, species) => {
    // alone: going out together may be the quest of the day, and its note would lie on the pictures
    g.run({ type: 'outing.start', together: false });
    const id = g.call(species);
    const met = g.run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' });
    if (!met.ok) throw new Error(met.message);
    g.run({ type: 'purify.leave' });
  }, speciesId);

test('an empty book has a clue for each of its places', async ({ game }) => {
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.game.setState(({ player }) => ({ player: { ...player, album: {}, creatures: {} } })));
  await game.tap('Album');
  await game.at('album');
  await expect(places(game)).toHaveCount(8);
  await expect(game.control(/^Nobody here yet\. .+\.$/)).toHaveCount(8);
  await expect(game.text('Room for all your friends')).toBeVisible();
  await expect(game.text('Page 1 of 5')).toBeVisible();
  await expect(game.control('Turn back')).toBeDisabled();
  expect(await heard(game, 'sticker-press')).toBe(0);
  await game.picture('empty', { also: ['small', 'tablet'] });

  await places(game).nth(2).click();
  await game.at('species');
  await expect(game.text('Who could this be?')).toBeVisible();
  await expect(game.text('A little clue')).toBeVisible();
  await game.picture('page-of-nobody', { also: ['small', 'tablet'] });
});

test('a new friend presses itself in once, on its own page', async ({ game }) => {
  await game.open({ age: 'kid' });
  await looked(game);
  await game.do((g) => g.passTime(5_000));
  // number 10 and number 12 are on the second page
  await befriend(game, ['snoozle', 'grandoze']);
  await album(game);
  await expect(game.text('Page 2 of 5')).toBeVisible();
  await expect(sticker(game, 'snoozle')).toHaveAttribute('aria-label', 'Dozibel');
  await expect.poll(() => heard(game, 'sticker-press')).toBe(2);
  await game.picture('fresh', { also: ['small', 'tablet'] });
  expect(await heard(game, 'sticker-press')).toBe(2);

  await game.reopen();
  await album(game);
  await expect(game.text('Page 1 of 5')).toBeVisible();
  await game.tap('Turn the page');
  await expect(sticker(game, 'snoozle')).toBeVisible();
  await game.settled();
  expect(await heard(game, 'sticker-press')).toBe(0);
});

test('pages are turned with two arrows, nine bookmarks or a finger', async ({ game }) => {
  await game.open({ age: 'kid' });
  await looked(game);
  await album(game);
  await game.tap('Turn the page');
  await expect(game.text('Page 2 of 5')).toBeVisible();
  // whoever drums on the arrow gets there as well
  for (let i = 0; i < 3; i++) await game.tap('Turn the page');
  await expect(game.text('Page 5 of 5')).toBeVisible();
  await game.tap('Turn the page');
  await expect(game.text('Backyard Wilds wakes up when Cozy Hollow shines again.')).toBeVisible();
  await expect(places(game)).toHaveCount(0);
  await game.picture('asleep', { also: ['small', 'tablet'] });
  await game.tap('Turn back');
  await expect(game.text('Page 5 of 5')).toBeVisible();
  await game.settled();

  const book = (await game.page.getByTestId('book').boundingBox())!;
  const y = book.y + book.height - 14;
  const move = (to: number, steps = 1) => game.page.mouse.move(book.x + book.width * to, y, { steps });
  // the lower left corner, half way
  await move(0.05);
  await game.page.mouse.down();
  await move(0.4, 20);
  await game.page.waitForTimeout(200);
  await game.page.screenshot({ path: '.shots/album/turning.png' });
  await move(0.75, 8);
  await game.page.mouse.up();
  await expect(game.text('Page 4 of 5')).toBeVisible();
  await game.settled();
  // a little is not enough: the page falls back, and no sticker was meant
  await move(0.95);
  await game.page.mouse.down();
  await move(0.8, 30);
  await game.page.waitForTimeout(300);
  await game.page.mouse.up();
  await game.settled();
  await expect(game.text('Page 4 of 5')).toBeVisible();
  await game.at('album');

  await bookmark(game, 'festival').click();
  await expect(game.text('Festival of Home Lights')).toBeVisible();
  await expect(places(game)).toHaveCount(8);
  await game.picture('festivals', { also: ['small', 'tablet'] });
  for (let i = 0; i < 5; i++) await game.tap('Turn the page');
  await expect(game.text('Page 6 of 6')).toBeVisible();
  await expect(game.control('Turn the page')).toBeDisabled();
});

/** One finger, quick or slow, from here to there across the page. Shares of its width. */
async function pull(game: Game, from: number, to: number, { steps = 5, rests = 0 } = {}): Promise<void> {
  const book = (await game.page.getByTestId('book').boundingBox())!;
  const y = book.y + book.height * 0.6;
  await game.page.mouse.move(book.x + book.width * from, y);
  await game.page.mouse.down();
  await game.page.mouse.move(book.x + book.width * to, y, { steps });
  if (rests) await game.page.waitForTimeout(rests);
  await game.page.mouse.up();
}

test('whoever is in a hurry leafs with quick fingers, and no touch gets lost', async ({ game }) => {
  await game.open({ age: 'kid' });
  await looked(game);
  await album(game);
  await expect(game.text('Page 1 of 5')).toBeVisible();
  // the first moments of a new screen belong to the screen before, see FirstMoments
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  // forwards, three times, without waiting for the page before
  for (let i = 0; i < 3; i++) await pull(game, 0.9, 0.3);
  await expect(game.text('Page 4 of 5')).toBeVisible();
  await game.settled();
  await pull(game, 0.1, 0.7);
  await expect(game.text('Page 3 of 5')).toBeVisible();
  await game.settled();
  // a page falls back, and the arrow is quicker
  await pull(game, 0.9, 0.7, { steps: 20, rests: 300 });
  await game.tap('Turn the page');
  await expect(game.text('Page 4 of 5')).toBeVisible();
  await game.settled();
  await expect(game.text('Page 4 of 5')).toBeVisible();
  await game.at('album');
  // two touches on one sticker open its page once, and it stays open
  await places(game).nth(1).dblclick();
  await game.settled();
  await game.at('species');
});

type Happens = 'down' | 'move' | 'up' | 'cancel';
/** Somebody touches the glass: which finger, what it does, and where, in shares of the page. */
type Story = Array<[finger: number, what: Happens, share: number]>;
/** One finger along this way. */
const along = (path: number[], end: Happens = 'up', id = 1): Story => [
  ...path.map((share, i): Story[number] => [id, i ? 'move' : 'down', share]),
  [id, end, path.at(-1)!],
];
/**
 * Everything in one breath, so that a phone gets no chance to draw in between, but the gesture is told that 8 ms lie between two things: a slow
 * computer changes nothing. The mouse of a test is one finger only, and all fingers of its touches leave together. Here each has its own life.
 */
const onTheGlass = async (game: Game, story: Story): Promise<number> => {
  const book = (await game.page.getByTestId('book').boundingBox())!;
  return game.page.evaluate(
    async ({ x, y, width, height, story }) => {
      let pictures = 0;
      requestAnimationFrame(() => pictures++);
      // a browser only catches fingers that are really there
      Element.prototype.setPointerCapture = () => {};
      Element.prototype.releasePointerCapture = () => {};
      const start = performance.now();
      for (const [i, [pointerId, what, share]] of story.entries()) {
        const clientX = x + width * share;
        const clientY = y + height * 0.6;
        const gone = what === 'up' || what === 'cancel';
        const event = new PointerEvent(`pointer${what}`, {
          ...{ clientX, clientY, pointerId, buttons: gone ? 0 : 1, button: what === 'move' ? -1 : 0 },
          ...{ pointerType: 'touch', bubbles: true, isPrimary: pointerId === 1 },
        });
        Object.defineProperty(event, 'timeStamp', { value: start + i * 8 });
        document.elementFromPoint(clientX, clientY)!.dispatchEvent(event);
        // the gesture tidies up behind itself, which takes no time
        if (gone) for (let tick = 0; tick < 5; tick++) await Promise.resolve();
      }
      return pictures;
    },
    { ...book, story },
  );
};
/** The first page of the album, as soon as a finger counts. */
const openBook = async (game: Game): Promise<void> => {
  await game.open({ age: 'kid' });
  await looked(game);
  await album(game);
  await expect(game.text('Page 1 of 5')).toBeVisible();
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
};
/** The book comes to rest here, and stays there. */
const restsOn = async (game: Game, page: number): Promise<void> => {
  await expect(game.text(`Page ${page} of 5`)).toBeVisible();
  await game.settled();
  await expect(game.text(`Page ${page} of 5`)).toBeVisible();
  await game.at('album');
};
const QUICK = [0.9, 0.8, 0.7, 0.5, 0.3];

test('three fingers that come before a slow phone has drawn once turn three pages', async ({ game }) => {
  await openBook(game);
  expect(await onTheGlass(game, [...along(QUICK), ...along(QUICK), ...along(QUICK)])).toBe(0);
  await restsOn(game, 4);
});

test('a finger that slows down before it lets go turns its page, and one that comes back quickly keeps it', async ({
  game,
}) => {
  await openBook(game);
  // the gesture believes that this one flies backwards
  const lazy = along([0.9, 0.7, 0.54, 0.42, 0.34, 0.3, 0.299, 0.298, 0.297]);
  await onTheGlass(game, [...lazy, ...lazy, ...lazy]);
  await restsOn(game, 4);
  await onTheGlass(game, along([0.9, 0.7, 0.5, 0.3, 0.3, 0.36, 0.44, 0.52]));
  await restsOn(game, 4);
});

test('a finger of which a slow phone hears once counts, one that trembles gets its page, and one that is taken away gets none', async ({
  game,
}) => {
  await openBook(game);
  await onTheGlass(game, along([0.9, 0.3]));
  await restsOn(game, 2);
  await onTheGlass(game, along([0.1, 0.7]));
  await restsOn(game, 1);
  // to the right, where there is no page, and then far to the left
  await onTheGlass(game, along([0.5, 0.56, 0.6, 0.5, 0.3, 0.1]));
  await restsOn(game, 2);
  // the phone goes back when a finger comes from its edge, and a page is no answer to that
  await onTheGlass(game, along([0.02, 0.1, 0.25, 0.4, 0.6], 'cancel'));
  await restsOn(game, 2);
  await onTheGlass(game, along(QUICK));
  await restsOn(game, 3);
});

test('two hands that drum turn a page each, and a thumb that holds the phone disturbs nobody', async ({ game }) => {
  await openBook(game);
  // the next one is there before the last one has gone
  const drum = [1, 2, 3].flatMap(
    (id): Story => [
      [id, 'down', 0.9],
      [id, 'move', 0.86],
      ...(id > 1 ? ([[id - 1, 'up', 0.3]] satisfies Story) : []),
      ...QUICK.slice(1).map((share): Story[number] => [id, 'move', share - 0.05]),
    ],
  );
  await onTheGlass(game, [...drum, [3, 'up', 0.25]]);
  await restsOn(game, 4);
  // the thumb stays, and goes when the page has turned long ago
  await onTheGlass(game, [[1, 'down', 0.05], ...along([0.9, 0.7, 0.55, 0.4], 'up', 2)]);
  await restsOn(game, 5);
  await onTheGlass(game, [
    [1, 'move', 0.07],
    [1, 'up', 0.07],
  ]);
  await restsOn(game, 5);
});

test('a globe that sleeps says when it wakes up, and the book stays open when it does', async ({ game }) => {
  await game.open({ age: 'little' });
  await looked(game);
  await game.page.evaluate(() => {
    const spoken: string[] = [];
    Object.assign(globalThis, { spoken });
    speechSynthesis.speak = ({ text }) => void spoken.push(text);
  });
  await album(game);
  await bookmark(game, 'puddle-harbor').click();
  await game.tap('Puddle Harbor wakes up when Backyard Wilds shines again.');
  expect(await game.page.evaluate(() => (globalThis as unknown as { spoken: string[] }).spoken)).toEqual([
    'Puddle Harbor wakes up when Backyard Wilds shines again.',
  ]);
  // the other phone of the family has gone on with the journey: four more pages come before this one
  await game.do((g) =>
    g.stores.game.setState(({ player }) => ({
      player: {
        ...player,
        realms: { ...player.realms, 'backyard-wilds': { ...player.realms['cozy-hollow']!, unlocked: true } },
      },
    })),
  );
  await expect(bookmark(game, 'backyard-wilds')).toHaveAttribute('aria-label', 'Backyard Wilds');
  await expect(bookmark(game, 'puddle-harbor')).toHaveAttribute('aria-selected', 'true');
  await expect(game.control(/^Puddle Harbor wakes up/)).toBeVisible();
});

test('calm mode, left hand and big letters keep the book as it is', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true, leftHanded: true, bigButtons: true }));
  await befriend(game, ['snoozle']);
  await game.do((g) => g.nav.reset('album', { realm: 'cozy-hollow' }));
  await expect.poll(() => heard(game, 'sticker-press')).toBeGreaterThan(0);
  await game.tap('Turn the page');
  await game.tap('Turn back');
  await game.settled();
  await sticker(game, 'snoozle').click();
  await game.at('species');
});

test('somebody in the Mist shows its feeling and what it is up to', async ({ game }) => {
  await game.open({ age: 'adult' });
  await looked(game);
  await meetInTheMist(game, 'soxolo');
  await album(game);
  const place = game.control(/^Somebody in the Mist\. /);
  await expect(place).toBeVisible();
  await game.picture('misted');
  await place.click();
  await game.at('species');
  await expect(game.text('Who could this be?')).toBeVisible();
  await expect(game.text('Soxolo')).toHaveCount(0);
  await game.picture('page-in-the-mist', { also: ['small'] });
});

test('the page of a friend tells its moment, and a family talks about it', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.page.evaluate(() => {
    const spoken: string[] = [];
    Object.assign(globalThis, { spoken });
    speechSynthesis.speak = ({ text }) => void spoken.push(text);
  });
  await befriend(game, ['snoozle', 'duvetta']);
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({
      player: {
        ...player,
        album: { ...player.album, snoozle: { ...player.album.snoozle!, prismatic: 1 } },
      },
    }));
    g.nav.reset('album');
    g.nav.push('species', { id: 'snoozle' });
  });
  await game.at('species');
  await expect(game.text(/^Born on a Monday at 7:02/)).toBeVisible();
  await game.picture('friend', { also: ['small', 'tablet'] });
  await game.tap('Read aloud');
  expect(await game.page.evaluate(() => (globalThis as unknown as { spoken: string[] }).spoken)).toEqual([
    expect.stringMatching(/^Born on a Monday/),
  ]);
  await game.page.getByRole('switch', { name: 'Shimmering colours' }).click();
  await expect(game.page.getByRole('switch', { name: 'Shimmering colours' })).toBeChecked();
  await game.page.getByText('Its soft spots').scrollIntoViewIfNeeded();
  // what only this one needs stands before the two that it shares with others
  await expect(game.page.getByTestId('own-spot')).toHaveAttribute('aria-label', /sunbeam on the nose/);
  await game.picture('friend-middle', { also: ['small', 'tablet'] });

  const before = (await game.state()).player.stats.together;
  await game.page.getByTestId('talk').scrollIntoViewIfNeeded();
  await game.picture('friend-end', { also: ['small'] });
  await game.tap('We talked about it');
  await expect(game.page.getByTestId('talked')).toBeVisible();
  expect((await game.state()).player.stats.together).toBe(before + 1);
  await game.picture('talked');

  // the family opens in the same sheet: one step leads back to the book
  await game.tap('Duvetta');
  await expect(game.text('Duvetta')).toBeVisible();
  await expect(game.control('We talked about it')).toHaveCount(1);
  await game.do((g) => g.nav.back());
  await game.at('album');
});

test('with the largest letters every soft spot can be read on the smallest phone, and is one thing for a screen reader', async ({
  game,
}) => {
  await game.open({ age: 'adult', size: 'small', letters: 2 });
  await befriend(game, ['snoozle', 'snowmnibus']);
  // the first one has the longest word of all in Spanish: "limpiaparabrisas"
  for (const id of ['snowmnibus', 'snoozle']) {
    await album(game);
    await expect(game.page.getByTestId('own-spot')).toHaveCount(0);
    await game.do((g, one) => g.nav.push('species', { id: one }), id);
    await game.at('species');
    await game.page.getByTestId('own-spot').evaluate((card) => card.scrollIntoView({ block: 'start' }));
    await game.picture(`own-spot-${id}`);
  }
  // sign, reason and whose it is belong together: three sentences for three charms, the own one first
  const labels = await game.page
    .getByTestId('soft-spots')
    .filter({ visible: true })
    .locator('[aria-label]')
    .evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')));
  expect(labels).toEqual([
    'Shine. No alarm clock is as gentle as a sunbeam on the nose. Only Dozibel has this one.',
    'Cozy. Dreams come easily under a blanket.',
    'Tune. A lullaby makes eyes heavy.',
  ]);
});

test('without a network the book can be read, and the postman sleeps', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.offline(true));
  await befriend(game, ['pebblob']);
  await game.do((g) => g.nav.reset('album', { realm: 'backyard-wilds' }));
  await expect(sticker(game, 'pebblob')).toBeVisible();
  await expect(game.text('The postman is asleep. The colours come later.')).toBeVisible();
  await game.picture('postman', { also: ['small'] });
  await sticker(game, 'pebblob').click();
  await game.at('species');
  await expect(game.text('Pebblob')).toBeVisible();
});

test('while the colours of a globe are on their way, a ribbon shows how far they are', async ({ game }) => {
  await game.open({ age: 'kid' });
  await looked(game);
  await game.do((g) => {
    const { assets } = g.services;
    const pack = assets.pack;
    assets.pack = (id) => (id === 'cozy-hollow' ? { state: 'loading', progress: 0.4 } : pack(id));
    assets.ensure = () => new Promise(() => {});
  });
  await album(game);
  await expect(game.page.getByRole('progressbar', { name: 'The colours are on their way' })).toBeVisible();
  await game.picture('ribbon', { also: ['small'] });
});

test('a family with the Keeper Pass has a golden seam, and a full page is a full page', async ({ game }) => {
  await game.open();
  await game.do((g) => {
    g.stores.game.setState(({ player, content }) => ({
      player: {
        ...player,
        passDays: 1,
        flags: { ...player.flags, 'ui:album': g.services.clock.now() },
        album: Object.fromEntries(
          content.species.map(({ id }) => [id, { seen: 1, purified: 1, prismatic: 0, firstAt: 1 }]),
        ),
      },
    }));
    g.nav.reset('album');
  });
  await expect(game.text('368 Brumigos live here')).toBeVisible();
  await game.picture('full', { also: ['small', 'tablet', 'wide'] });
  // the longest names of the Spanish edition lie beside each other here
  await game.do((g) => g.nav.reset('album', { realm: 'echo-attic' }));
  await game.tap('Turn the page');
  await game.settled();
  await game.picture('long-names', { also: ['small'] });
  await bookmark(game, 'festival').click();
  await game.settled();
  await game.picture('full-festivals', { also: ['small'] });
});

test('a page from a newer game has a way back', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.nav.reset('album');
    g.nav.push('species', { id: 'from-the-future' });
  });
  await expect(game.text('This page is not in our album yet')).toBeVisible();
  await game.picture('unknown');
  await game.tap('Back to the album');
  await game.at('album');
});
