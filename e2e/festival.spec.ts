/** The poster of a festival. It makes everybody look forward to a walk, and it never says how long there is time. */
import type { EventDef } from '@game/core';
import { nameless, whereabouts } from '../tools/finger/reading.ts';
import { bodyOf } from './support/finger.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';
import { listen } from './support/voice.ts';

const ALL = [
  'home-lights',
  'lantern-friends',
  'color-day',
  'seed-and-spark',
  'together-days',
  'long-light',
  'moon-journey',
  'ice-pop-parade',
  'first-day-brave',
  'harvest-thanks',
  'kind-masks',
  'kindness-week',
] as const;
/** A phone so long that the whole poster fits on it. */
const LONG = { width: 390, height: 2_300 };

/** Every task in the order of the path: so much was done, full = its present waits, collected = it was taken. */
type Path = Array<number | 'full' | 'collected'>;
async function walked(game: Game, path: Path): Promise<void> {
  await game.do((g, wish) => {
    g.stores.game.setState(({ player }) => {
      const { quests } = player;
      const [run, tasks] = Object.entries(quests.events).findLast(([, path]) => path.length)!;
      const now = tasks.map((task, i) => {
        const { count, meters } = task.objective as { count?: number; meters?: number };
        const done = wish[i] ?? 0;
        return {
          ...task,
          progress: typeof done === 'number' ? done : (count ?? meters)!,
          claimed: done === 'collected',
        };
      });
      return { player: { ...player, quests: { ...quests, events: { ...quests.events, [run]: now } } } };
    });
    // from here on it is saved like everything that was really played
    g.run({ type: 'flag', key: 'ui:test', value: 1 });
  }, path);
}
/** The poster was unrolled on another day of this festival. */
const seenBefore = (game: Game, id: string) =>
  game.do((g, festival) => {
    const year = Number(g.state().player.day.dayKey.slice(0, 4));
    return g.run({ type: 'flag', key: `seen:festival:${festival}`, value: year });
  }, id);
async function meet(game: Game, ids: string[]): Promise<void> {
  await game.do((g, friends) => {
    g.stores.game.setState(({ player }) => ({
      player: {
        ...player,
        album: {
          ...player.album,
          ...Object.fromEntries(friends.map((id) => [id, { seen: 1, purified: 1, prismatic: 0 }])),
        },
      },
    }));
  }, ids);
}
async function open(game: Game): Promise<void> {
  await game.do((g) => g.nav.push('festival'));
  await game.at('festival');
  // whoever comes for the festival arrives with a pack of its own
  await expect
    .poll(() =>
      game.do((g) =>
        Object.keys(g.state().player.quests.events)
          .map((run) => g.services.assets.pack(run.slice(0, run.indexOf(':'))).state)
          .includes('loading'),
      ),
    )
    .toBe(false);
  await game.settled();
}
/** The eye was led to a present: the whole card can be seen, and it ends above the button that takes it. */
async function inSight(game: Game, card: string): Promise<void> {
  await expect
    .poll(
      async () => {
        const [it, button] = await Promise.all(
          [card, 'collect'].map((id) => game.page.getByTestId(id).last().boundingBox()),
        );
        return it && button ? it.y >= 0 && it.y + it.height < button.y : null;
      },
      { message: `${card} ends above the button` },
    )
    .toBe(true);
}
/** What answers to a touch and would only be called "button" by the screen reader of an Android phone. */
async function mute(game: Game): Promise<string[]> {
  const { hand } = await bodyOf(game);
  const things = (await hand.look()).flatMap((pane) => pane.things);
  return nameless(things).map((one) => whereabouts(things, one));
}
/** How much lighter the middle of a picture is than the darkest line in it: 0 = as dark as that, 255 = white. */
async function paleness(game: Game, id: string): Promise<number> {
  const seen = (await game.page.getByTestId(id).screenshot()).toString('base64');
  return game.page.evaluate(async (picture) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${picture}`)).blob());
    const { width, height } = image;
    const paint = new OffscreenCanvas(width, height).getContext('2d')!;
    paint.drawImage(image, 0, 0);
    const light = (left: number, top: number, wide: number, high: number): number[] => {
      const { data } = paint.getImageData(left, top, wide, high);
      return Array.from({ length: wide * high }, (_, i) => (data[4 * i]! + data[4 * i + 1]! + data[4 * i + 2]!) / 3);
    };
    const middle = light(Math.round(width / 2) - 8, Math.round(height / 2) - 8, 16, 16);
    return Math.round(Math.max(...middle) - Math.min(...light(0, 0, width, height)));
  }, seen);
}
const player = async (game: Game) => (await game.state()).player;
const sounds = (game: Game) => game.do((g) => g.diary().sounds);
const COLLECT = /^Collect$/;
const GO = /^Let’s go!$/;

test('the poster unrolls once. From then on it simply hangs there', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await game.tap('Festival of Home Lights');
  await game.at('festival');
  await expect.poll(() => sounds(game)).toContain('page-turn');
  await expect
    .poll(async () => (await player(game)).flags['seen:festival:home-lights'], { message: 'it hangs' })
    .toBe(2026);
  await expect(game.page.getByRole('heading', { name: 'Festival of Home Lights' })).toBeVisible();
  await expect(game.page.getByLabel('From December 15 to January 7')).toBeVisible();
  await expect(game.page.getByLabel('Comes back every year')).toBeVisible();
  await game.picture('first-visit', { languages: ['en'] });
  await expect(game.page.getByTestId('screen-festival').locator('canvas'), 'the paper has landed').toHaveCount(0);
  await game.picture('home-lights', { also: ['small', 'tablet'] });

  const pages = async () => (await sounds(game)).filter((sound) => sound === 'page-turn').length;
  const before = await pages();
  await game.page.getByTestId('back').click();
  await game.at('globe');
  await game.tap('Festival of Home Lights');
  await game.at('festival');
  await expect(game.page.getByTestId('walk')).toBeVisible();
  await game.settled();
  expect(await pages()).toBe(before);
  await game.control(GO).click();
  await game.at('globe');
});

test('whoever cannot read touches the path and hears it', async ({ game }) => {
  const spoken = await listen(game);
  const last = async () => (await spoken()).at(-1);
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await seenBefore(game, 'home-lights');
  await walked(game, [300, 'collected', 2]);
  await open(game);
  // the first one that is not done lies open
  await expect(game.page.getByTestId('card-hl-1')).toBeVisible();
  const stops = game.page.locator('[data-testid^="task-"]');
  await expect(stops).toHaveCount(5);
  expect(await mute(game)).toEqual([]);
  await stops.nth(2).click();
  await expect(game.page.getByTestId('card-hl-3')).toBeInViewport({ ratio: 1 });
  expect(await last()).toBe('Set the Table. Give 6 treats. 2 of 6.');
  await game.picture('path', { also: ['small', 'tablet'] });
  await game.page.getByTestId('card-hl-3').getByText('Give 6 treats.').click();
  expect(await last(), 'the card says what it brings as well').toBe(
    'Set the Table. Give 6 treats. 2 of 6. 100 thread and Picnic Blanket.',
  );
  await stops.nth(1).click();
  expect(await last()).toBe('Patience, Please. Help 2 festival Brumigos. Done.');
  await game.page.getByTestId('gate').click();
  expect(await last()).toBe('Somebody waits at the end of the path');
  await game.page.getByTestId('listen').click();
  expect(await last()).toMatch(/^Candles, balconies, windows\./);
  // the picture is glad about a finger, and says what stands around it
  await game.page.getByTestId('print').click();
  expect(await last()).toBe('Festival of Home Lights. A light for everyone who is still on the way.');
  await game.page.getByTestId('back').click();
  await expect.poll(last, { message: 'the voice goes with the poster' }).toBeNull();
});

test('every full task has its present, and one touch takes one of them', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.festival('ice-pop-parade'));
  await seenBefore(game, 'ice-pop-parade');
  await walked(game, ['collected', 'full', 1, 'full', 'collected']);
  // the eye is led to the present, also on the smallest phone. Spanish needs more lines, so its card is higher
  for (const locale of ['es', 'en'] as const) {
    await game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
    await open(game);
    await inSight(game, 'card-pp-2');
    if (locale === 'es') await game.do((g) => g.nav.back());
  }
  expect(await mute(game)).toEqual([]);
  await game.picture('present', { also: ['phone', 'tablet'] });

  const { buttons } = (await player(game)).wallet;
  // a trembling finger touches twice, and that is one touch all the same
  await game.control(COLLECT).dblclick();
  expect((await player(game)).wallet.buttons).toBe(buttons + 80);
  await expect(game.text(/^Done$/)).toBeVisible();
  // then the next one shows itself, and the card is as good as the button
  await inSight(game, 'card-pp-4');
  await game.picture('present-to-wear', { also: ['phone', 'tablet'] });
  await game.page.getByTestId('card-pp-4').click();
  expect((await player(game)).wallet.buttons).toBe(buttons + 80 + 120);
  await expect(game.page.getByTestId('card-pp-3')).toBeVisible();
  await expect(game.control(GO)).toBeVisible();
});

test('the last present opens the gate', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('ice-pop-parade'));
  await seenBefore(game, 'ice-pop-parade');
  await walked(game, ['collected', 'collected', 'collected', 'collected', 'full']);
  await open(game);
  await game.control(COLLECT).click();
  await expect(game.text('Sipphony is waiting for you on the next walk')).toBeInViewport({ ratio: 1 });
  await expect(game.text('All done. The festival goes on, and so do the Brumigos.')).toBeVisible();
  expect((await player(game)).personal.map(({ speciesId }) => speciesId)).toContain('sipphony');
  await expect(game.control(COLLECT)).toHaveCount(0);
  await game.settled(1_500);
  await game.picture('waiting', { also: ['small', 'tablet'] });

  // it has come along, and everybody else of this festival as well
  await meet(game, ['sipphony', 'azulolly', 'rainblep', 'wettermelon']);
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({ player: { ...player, personal: [] } }));
  });
  await expect(game.text('Sipphony was happy to see you')).toBeVisible();
  expect(await mute(game)).toEqual([]);
  await game.page.setViewportSize(LONG);
  await game.picture('friends');
  await game.page.getByTestId('guest-rainblep').click();
  await game.at('species');
  await game.do((g) => g.nav.back());
  await game.at('festival');
  await game.control(GO).click();
  await game.at('globe');
});

test('the last midnight passes while the poster is open, and nothing that was earned is lost', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.setTime('2027-01-07T20:00'));
  await game.do((g) => g.run({ type: 'flag', key: 'seen:festival:home-lights', value: 2026 }));
  await walked(game, ['full', 1]);
  await open(game);
  const { buttons } = (await player(game)).wallet;
  // it passes under the finger, and up to half a minute goes by until the game looks at the clock by itself
  await game.do((g) => {
    const clock = g.services.clock as { now: () => number };
    const before = clock.now.bind(clock);
    const later = () => {
      clock.now = () => before() + 5 * 3_600_000;
    };
    addEventListener('pointerdown', later, { capture: true, once: true });
  });
  await game.control(COLLECT).click();
  expect((await player(game)).wallet.buttons, 'at once').toBe(buttons + 60);
  await expect(game.page.getByRole('heading', { name: 'Lantern Friends' })).toBeVisible();
  await expect(game.page.getByLabel('Begins on February 1')).toBeVisible();
  await game.control(GO).click();
  await game.at('globe');
});

test('when the operators take down every festival, nobody stands in front of an empty wall', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await seenBefore(game, 'home-lights');
  await open(game);
  await game.do((g) => {
    g.stores.game.setState(({ content }) => ({ content: { ...content, events: [] } }));
  });
  await game.at('globe');
  await expect(game.page.getByTestId('festival')).toHaveCount(0);
  // an old note on the phone may still lead there
  await game.do((g) => g.nav.push('festival'));
  await game.at('globe');
});

test('for the left hand the thread that arrives lies beside the way back, and not on it', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.festival('home-lights'));
  await game.do((g) => g.stores.device.getState().change({ leftHanded: true }));
  await seenBefore(game, 'home-lights');
  await walked(game, ['collected', 'collected', 'full']);
  await open(game);
  await game.control(COLLECT).click();
  const thread = game.page.getByTestId('hud-thread');
  await expect(thread).toBeVisible();
  const [pill, back] = await Promise.all([thread.boundingBox(), game.page.getByTestId('back').last().boundingBox()]);
  expect(pill!.x).toBeGreaterThanOrEqual(back!.x + back!.width);
});

test('a note on the walk leads to the poster', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    await g.festival('home-lights');
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
  await seenBefore(game, 'home-lights');
  await walked(game, [630]);
  await game.do((g) => g.walk(40, 45));
  await game.tap(/Done: Light in the Window/);
  await game.at('festival');
  await expect(game.page.getByTestId('card-hl-1')).toBeInViewport({ ratio: 1 });
});

test('between two festivals the poster of the next one hangs there, and nothing is asked', async ({ game }) => {
  await game.open({ at: '2026-05-25T15:00' });
  await open(game);
  await expect(game.page.getByRole('heading', { name: 'Long Light' })).toBeVisible();
  await expect(game.page.getByLabel('Begins on June 14')).toBeVisible();
  await expect(game.page.locator('[data-testid^="task-"]')).toHaveCount(0);
  await expect(game.page.getByTestId('memory')).toHaveCount(0);
  await game.picture('next', { also: ['small', 'tablet'] });
  // whoever has such a lantern does not have to wait
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({ player: { ...player, bag: { ...player.bag, 'memory-lantern': 1 } } }));
  });
  await game.page.setViewportSize({ width: 390, height: 1_300 });
  await expect(game.page.getByTestId('memory')).toBeInViewport({ ratio: 1 });
  expect(await mute(game)).toEqual([]);
  await game.picture('next-memory');
  await game.page.setViewportSize({ width: 320, height: 1_400 });
  await game.picture('next-memory-narrow');
  await game.page.getByTestId('memory').click();
  await game.at('bag');
});

test('two festivals at once: the present comes first, and a touch turns to the other poster', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('long-light'));
  // every operator can move a festival, and make up one that nobody has printed
  await game.do((g) => {
    g.stores.game.setState(({ content }) => {
      const [some] = content.events;
      const fair = {
        id: 'street-fair',
        name: 'Street Fair',
        tagline: 'Everybody brings a chair',
        description: 'The street belongs to everybody today.',
        window: { from: '2026-06-13', to: '2026-06-15' },
        theme: { icon: 'sofa', particles: 'confetti' },
        species: [],
        quests: [],
      } as unknown as NonNullable<typeof some>;
      return { content: { ...content, events: [fair, ...content.events] } };
    });
  });
  await seenBefore(game, 'long-light');
  await seenBefore(game, 'street-fair');
  await walked(game, ['full']);
  await open(game);
  await expect(game.page.getByRole('heading', { name: 'Long Light' })).toBeVisible();
  await expect(game.page.getByTestId('card-ll-1')).toBeInViewport({ ratio: 1 });
  await game.picture('two', { languages: ['en'], also: ['small', 'tablet'] });
  await game.tap('Street Fair');
  await expect(game.page.getByRole('heading', { name: 'Street Fair' })).toBeVisible();
  await expect(game.page.getByLabel('Comes back every year'), 'this one comes once').toHaveCount(0);
  await expect(game.control(GO)).toBeVisible();
  await expect(game.control('Long Light, 1'), 'the present on the other poster is not forgotten').toBeVisible();
  await game.settled();
  expect(await mute(game)).toEqual([]);
  await game.picture('made-up', { languages: ['en'], also: ['small', 'tablet'] });
});

test('operators may fill in their form as they like: one day, white, a long name, and more presents than fit into a line', async ({
  game,
}) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => {
    const day = g.state().player.day.dayKey;
    g.stores.game.setState(({ content }) => {
      const grants = (['buttons', 'thread', 'light', 'xp'] as const).map((type) => ({ type, amount: 1_250 }));
      const task = {
        id: 'np-1',
        tier: 'event' as const,
        eventId: 'neighbours',
        title: 'Bring a Chair',
        text: 'Go for a walk and ask at every door.',
        objective: { kind: 'walk' as const, meters: 800 },
        rewards: grants,
      };
      const party = {
        id: 'neighbours',
        name: 'Neighbourhood Lantern and Pumpkin Parade',
        tagline: 'Everybody brings a chair, a cake and somebody whom the others do not know yet',
        description: 'The street belongs to everybody today.',
        window: { from: day, to: day },
        theme: { icon: 'sofa', accent: '#ffffff' },
        species: [],
        spawnShare: 0,
        quests: [task],
      };
      return {
        content: { ...content, events: [party], questById: new Map([...content.questById, [task.id, task]]) },
      };
    });
    g.run({ type: 'tick', activeMs: 0 });
  });
  await seenBefore(game, 'neighbours');
  await walked(game, ['full']);
  await open(game);
  await expect(game.page.getByLabel('On May 30')).toBeAttached();
  await inSight(game, 'card-np-1');
  // the look-over finds what sticks out of the screen
  await game.picture('any-form', { languages: ['en'], also: ['phone', 'tablet'] });
  expect(await unlikeOnAPhone(game.page)).toEqual([]);
  await game.page.setViewportSize(LONG);
  await game.picture('any-form-whole', { languages: ['en'] });
  // on a tablet the presents lie beside the words, and leave them half of the card
  await game.page.setViewportSize({ width: 820, height: 1_180 });
  const title = game.page.getByTestId('card-np-1').getByText('Bring a Chair');
  await expect.poll(async () => (await title.boundingBox())!.height, { message: 'one line' }).toBeLessThan(40);
});

test('a newer server may send a festival that this app knows only in parts: nothing stumbles, and every present can be taken', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    const day = g.state().player.day.dayKey;
    const task = (id: string, title: string, objective: object, rewards: object[]) => ({
      id,
      tier: 'event',
      eventId: 'dragon-boats',
      title,
      text: 'Everybody rows, and somebody has to drum.',
      objective,
      rewards,
    });
    const quests = [
      task('db-1', 'One, Two, Splash', { kind: 'row', count: 3 }, [
        { type: 'stardust', amount: 5 },
        { type: 'item', id: 'paddle', qty: 2 },
      ]),
      task('db-2', 'All in One Boat', { kind: 'purify', count: 1, eventId: 'dragon-boats' }, [
        { type: 'cosmetic', id: 'hat-of-tomorrow' },
        { type: 'meet', speciesId: 'dragon-of-tomorrow' },
      ]),
    ];
    const boats = {
      id: 'dragon-boats',
      name: 'Dragon Boats',
      tagline: 'Everybody has a paddle',
      description: 'You can hear the drum from far away.',
      window: { from: day, to: day },
      theme: { icon: 'boat-of-tomorrow', particles: 'splashes' },
      species: ['azulolly', 'dragon-of-tomorrow'],
      spawnShare: 0.2,
      quests,
      bonus: { paddles: 2 },
      // what a newer version of the game writes fits into no type of this one
    } as unknown as EventDef;
    g.stores.game.setState(({ content }) => ({
      content: {
        ...content,
        events: [boats],
        eventById: new Map([[boats.id, boats]]),
        questById: new Map([...content.questById, ...boats.quests.map((quest) => [quest.id, quest] as const)]),
      },
    }));
    g.run({ type: 'tick', activeMs: 0 });
  });
  await seenBefore(game, 'dragon-boats');
  await open(game);
  await expect(game.page.getByTestId('card-db-1')).toBeVisible();
  await expect(game.page.getByTestId(/^guest-/)).toHaveCount(1);
  await game.page.setViewportSize({ width: 390, height: 1_700 });
  await game.picture('from-tomorrow', { languages: ['en'] });
  await walked(game, ['full', 'full']);
  await game.control(COLLECT).click();
  await inSight(game, 'card-db-2');
  await game.control(COLLECT).click();
  await expect(game.control(GO)).toBeVisible();
  const { bag, personal } = await player(game);
  expect([bag['paddle'], personal.map(({ speciesId }) => speciesId)]).toEqual([2, ['dragon-of-tomorrow']]);
});

test('a shadow is as dark as the ink, also that of somebody made of jelly', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('moon-journey'));
  await seenBefore(game, 'moon-journey');
  await open(game);
  // the picture of somebody made of jelly or glass is half transparent. Here everybody is
  await game.page.addStyleTag({ content: '[data-testid^="guest-"] img { opacity: 0.7 }' });
  await expect.poll(() => paleness(game, 'guest-bravelly')).toBeLessThan(8);
});

for (const third of [0, 1, 2])
  test(`all twelve posters, ${third + 1} of 3`, async ({ game }) => {
    test.setTimeout(120_000);
    await game.open({ age: 'kid' });
    for (const id of ALL.filter((_, i) => i % 3 === third)) {
      await game.do((g, festival) => g.festival(festival), id);
      await seenBefore(game, id);
      await walked(game, ['collected', 1]);
      await game.page.setViewportSize(LONG);
      await open(game);
      const words = await game.page.getByTestId('poster').innerText();
      expect(words, 'nobody is hurried').not.toMatch(
        /\b(\d+ (days?|hours?) left|last (chance|days?)|hurry|ends (in|soon))\b/i,
      );
      await game.picture(`poster-${id}`);
      await game.do((g) => g.nav.back());
    }
  });

test('large letters, a left hand, big buttons, a voice and calm pictures on the smallest phone', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', size: 'small', letters: 2 });
  await game.do((g) => g.festival('kind-masks'));
  await game.do((g) =>
    g.stores.device.getState().change({ readAloud: true, calmMotion: true, leftHanded: true, bigButtons: true }),
  );
  await walked(game, ['full']);
  await open(game);
  await expect
    .poll(async () => (await spoken()).at(-1))
    .toBe('Night of Kind Masks. Be anybody you like. Just be home for soup. A present is waiting.');
  expect(await sounds(game), 'nothing unrolls in calm mode').not.toContain('page-turn');
  expect((await player(game)).flags['seen:festival:kind-masks']).toBe(2026);
  await expect(game.page.getByTestId('card-km-1')).toBeInViewport();
  await game.picture('large-letters');
  await game.page.setViewportSize({ width: 320, height: 3_200 });
  await game.picture('large-letters-whole');
});

test('no word is too long for its line, and a phone lays everything out as this browser does', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small', letters: 2 });
  // the one with the longest words
  await game.do((g) => g.festival('first-day-brave'));
  await seenBefore(game, 'first-day-brave');
  await walked(game, ['collected', 'full', 1]);
  await open(game);
  for (const [locale, name] of [
    ['en', 'First-Day Brave'],
    ['es', 'Valientes del Primer Día'],
  ] as const) {
    await game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
    await expect(game.page.getByRole('heading', { name })).toBeVisible();
    await game.settled(700);
    expect(await unlikeOnAPhone(game.page), locale).toEqual([]);
  }
});

test('on the smallest phone the longest ticket has room for its words', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.do((g) => g.festival('moon-journey'));
  await seenBefore(game, 'moon-journey');
  await open(game);
  const words = game.page.getByText('Los Guardafaroles aprenden más estos días');
  const lines = () =>
    words.evaluate((one) => one.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(one).lineHeight));
  // the two that belong together were torn apart, and it had four
  await expect.poll(lines).toBeCloseTo(3, 1);
});

test('the poster runs out softly above the button, on every phone and with its shadow', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await seenBefore(game, 'home-lights');
  await open(game);
  const end = await game.page.getByTestId('poster').evaluate((one) => one.getBoundingClientRect().bottom);
  const soft = await game.page
    .getByTestId('edges')
    .evaluate(({ lastElementChild }) => lastElementChild!.getBoundingClientRect().toJSON() as DOMRect);
  // a phone rounds to whole pixels. What ends exactly with the poster ends one row too early on one phone in eight
  expect(soft.bottom, 'a bright line of paper above the button').toBeGreaterThan(end + 0.9);
  // the shadow of the sheet reaches the sides of a phone, and was cut off there
  expect([soft.left, soft.right], 'from side to side').toEqual([0, 390]);
});
