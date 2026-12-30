/** The board with the quests that wait. One thumb and nobody who reads: every present arrives all the same. */
import type { QuestState } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

/** A quest, what has been done for it, and whether its present was collected. */
type Hung = [id: string, progress: number, claimed?: boolean];

/** What hangs on somebody's board is chosen by chance. Here it is what the test needs, and the first one of the family. */
async function putUp(
  game: Game,
  walk: Hung[],
  { stitches = 0, family = {} }: { stitches?: number; family?: Partial<QuestState> } = {},
): Promise<void> {
  await game.do(
    (g, hung) => {
      g.stores.game.setState(({ player, content }) => ({
        player: {
          ...player,
          quests: {
            ...player.quests,
            walk: hung.walk.map(([id, progress, claimed = false]) => ({
              id,
              objective: content.questById.get(id)!.objective,
              progress,
              claimed,
            })),
            family: player.quests.family.map((quest) => ({ ...quest, ...hung.family })),
            stitches: hung.stitches,
          },
        },
      }));
      // from here on it is saved like everything that was really played
      g.run({ type: 'flag', key: 'ui:test', value: 1 });
    },
    { walk, stitches, family },
  );
}
const board = async (game: Game) => (await game.state()).player.quests;
const wallet = async (game: Game) => (await game.state()).player.wallet;
const ids = async (game: Game): Promise<string[]> => (await board(game)).walk.map((quest) => quest.id);

/** Sounds since the start. */
const heard = (game: Game) => game.do((g) => g.diary().sounds);

const COLLECT = /^Collect$/;
const ARROWS = /^Something else instead of/;

test('four small ideas wait, and whoever cannot read touches them and hears them', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.page.evaluate(() => {
    const spoken: Array<string | null> = [];
    Object.assign(globalThis, { spoken });
    speechSynthesis.speak = ({ text }) => void spoken.push(text);
    speechSynthesis.cancel = () => void spoken.push(null);
  });
  const spoken = () => game.page.evaluate(() => (globalThis as unknown as { spoken: Array<string | null> }).spoken);
  await putUp(
    game,
    [
      ['walk-long-way-home', 430],
      ['clear-three', 1],
      ['care-feed-five', 3],
      ['together-once', 0],
    ],
    { stitches: 1, family: { progress: 6, others: 4 } },
  );
  await game.tap(/^Quests$/);
  await game.at('quests');
  await expect(game.page.getByLabel(/^The Long Way Home\. .+ 430\sm of 1\skm\.$/)).toBeVisible();
  await expect(game.control(COLLECT)).toHaveCount(0);
  await game.picture('open', { also: ['small', 'tablet'] });

  await game.text('Three Hellos').click();
  expect((await spoken()).at(-1)).toBe('Three Hellos. Help 3 Brumigos remember. 1 of 3.');
  await game.page.getByTestId('quest-walk-long-way-home').getByLabel('60 buttons').click();
  expect((await spoken()).at(-1), 'nobody knows a present by its picture alone').toBe('60 buttons and Wind Chime.');
  await game.page.getByLabel(/^1 of 3 buttons on the card/).click();
  expect((await spoken()).at(-1)).toBe('1 of 3 buttons on the card. A full card brings a present.');

  // the family counts together, and nobody hears who did how much
  await game.text('A Street Full of Friends').scrollIntoViewIfNeeded();
  await expect(game.page.getByLabel(/^A Street Full of Friends\. .+ 10 of 20\.$/)).toBeVisible();
  await game.picture('open-below', { also: ['small'] });

  await game.page.getByTestId('back').click();
  await expect.poll(async () => (await spoken()).at(-1), { message: 'the voice goes with the board' }).toBeNull();
});

test('one touch collects one present, and every third button brings one more', async ({ game }) => {
  await game.open({ age: 'kid' });
  await putUp(
    game,
    [
      ['walk-two-wells', 2],
      ['clear-shy', 0],
      ['care-hatch', 1],
      ['together-once', 1],
    ],
    { stitches: 1, family: { progress: 6, others: 14 } },
  );
  // the mark on the globe: this many presents wait
  await game.tap('Quests, 4');
  await game.at('quests');
  await expect(game.page.getByLabel('1 of 3 buttons on the card')).toBeVisible();
  await game.picture('ringing', { also: ['small', 'tablet'] });

  const start = await wallet(game);
  // a trembling finger touches twice, and that is one touch all the same
  await game.control(COLLECT).dblclick();
  expect(await wallet(game)).toMatchObject({ buttons: start.buttons + 45, thread: start.thread });
  expect(await board(game)).toMatchObject({ stitches: 2, walk: [{ claimed: true }, {}, { claimed: false }, {}] });
  await expect(game.page.getByLabel('2 of 3 buttons on the card')).toBeVisible();
  await expect.poll(() => heard(game), { message: 'the button is sewn on' }).toContain('sticker-press');
  await game.picture('collected', { also: ['small', 'tablet'] });
  await expect(game.text('They wait for you.'), 'nothing moves while the next one is in sight').toBeInViewport({
    ratio: 1,
  });

  await game.tap(COLLECT);
  await expect(game.page.getByLabel('3 of 3 buttons on the card')).toBeVisible();
  await expect(game.control(COLLECT), 'a full card has its moment').toHaveCount(0);
  expect(await wallet(game)).toMatchObject({ buttons: start.buttons + 45 + 60 + 40, thread: start.thread + 40 + 40 });
  expect((await board(game)).stitches).toBe(0);
  await expect(game.page.getByLabel('0 of 3 buttons on the card')).toBeVisible();

  // for two and for the family there is a present as well, but no button for the card of one's own
  await game.tap(COLLECT);
  await expect(game.page.getByTestId('quest-family-ten-hellos')).toBeInViewport({ ratio: 1 });
  await game.tap(COLLECT);
  await expect(game.control(COLLECT)).toHaveCount(0);
  expect(await board(game)).toMatchObject({ stitches: 0, family: [{ claimed: true }] });

  await game.page.getByTestId('back').click();
  await expect(game.control(/^Quests$/)).toBeVisible();
});

for (const [size, language] of [
  ['phone', 'en'],
  ['small', 'es'],
  ['tablet', 'en'],
] as const)
  test(`the moment of a full button card, ${size}`, async ({ game }) => {
    await game.open({ age: 'kid', size });
    await game.do((g, locale) => g.stores.device.getState().change({ locale }), language);
    await putUp(
      game,
      [
        ['walk-two-wells', 2, true],
        ['clear-shy', 1, true],
        ['care-hatch', 1],
        ['together-once', 0],
      ],
      { stitches: 2 },
    );
    await game.do((g) => g.nav.push('quests'));
    await game.settled();
    await game.page.getByTestId('collect').click();
    await game.picture(`full-${size}`, { languages: [language] });
  });

test('something else instead: at once, or after a question when it was begun', async ({ game }) => {
  await game.open({ age: 'kid' });
  await putUp(game, [
    ['walk-two-wells', 1],
    ['clear-shy', 0],
    ['care-feed-three', 0],
    ['together-twice', 0],
  ]);
  await game.do((g) => g.nav.push('quests'));
  await game.control('Something else instead of Soft Voice').dblclick();
  expect((await game.state()).player.day.uses['quest.swap']).toBe(1);
  const [walk, purify, ...others] = await ids(game);
  expect(walk).toBe('walk-two-wells');
  expect(purify).not.toBe('clear-shy');
  expect(others).toEqual(['care-feed-three', 'together-twice']);

  // a fast computer would touch again while the board still takes every touch for the second half of the last one
  await game.page.waitForTimeout(500);
  await game.tap('Something else instead of Thirsty Shoes');
  await expect(game.text('Something else instead?')).toBeVisible();
  await game.picture('ask', { also: ['small'], languages: ['en'] });
  await game.tap('Not now');
  expect((await ids(game))[0]).toBe('walk-two-wells');
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.tap('Otra cosa en lugar de Zapatos con sed');
  await game.picture('ask', { also: ['small'], languages: ['es'] });
  await game.tap(/^Otra cosa$/);
  await expect.poll(async () => (await ids(game))[0]).not.toBe('walk-two-wells');
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));

  // the third one was the last one. The arrows are gone, and nobody says a word about it
  await game.control(ARROWS).last().click();
  expect((await ids(game))[3]).not.toBe('together-twice');
  await expect(game.control(ARROWS)).toHaveCount(0);
  await game.picture('without-arrows');
});

test('whoever forgets a present gets it when the board changes', async ({ game }) => {
  await game.open({ age: 'kid' });
  await putUp(game, [
    ['walk-two-wells', 2],
    ['clear-shy', 0],
    ['care-hatch', 0],
    ['together-once', 0],
  ]);
  await game.do((g) => g.nav.push('quests'));
  const { buttons } = await wallet(game);
  await game.tap('Something else instead of Soft Voice');
  expect((await wallet(game)).buttons).toBe(buttons + 45);
  await expect(game.page.getByLabel('1 of 3 buttons on the card')).toBeVisible();
  // there is something new in both places
  const now = await ids(game);
  expect(now).not.toContain('walk-two-wells');
  expect(now).not.toContain('clear-shy');
  await expect(game.control(ARROWS)).toHaveCount(4);
});

test('a note on the walk leads to the board, and the card that rings can be touched as well', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
  await putUp(game, [
    ['walk-long-way-home', 980],
    ['clear-three', 1],
    ['care-feed-five', 3],
    ['together-once', 0],
  ]);
  await game.do((g) => g.walk(40, 45));
  await game.tap(/Done: The Long Way Home/);
  await game.at('quests');
  await game.page.getByTestId('quest-walk-long-way-home').click();
  expect((await board(game)).walk[0]).toMatchObject({ claimed: true });
  await expect(game.page.getByLabel('The Long Way Home. Done.')).toBeVisible();
});

test('during a festival the board leads to its poster', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.festival('home-lights'));
  await game.tap(/^Quests/);
  await game.at('quests');
  // the globe below has the same button at its side
  const row = game.page.getByTestId('screen-quests').getByTestId('festival');
  await expect(row).toHaveText('Festival of Home Lights');
  await row.scrollIntoViewIfNeeded();
  await game.picture('festival');
  await row.click();
  await game.at('festival');
  await expect(game.page.getByRole('heading', { name: 'Festival of Home Lights' })).toBeVisible();
  // and the way back is the board again
  await game.page.getByTestId('screen-festival').getByTestId('back').click();
  await game.at('quests');
});

test('after a flight to the west the board knows the festivals of the game, not those of the clock', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  const door = game.page.getByTestId('screen-quests').getByTestId('festival');
  await game.do((g) => g.setTime('2028-01-07T23:20+01:00'));
  await game.do((g) => g.nav.push('quests'));
  await game.at('quests');
  await expect(door).toHaveText('Festival of Home Lights');
  // the last midnight passes. Then they land where it is still the evening before
  await game.do((g) => g.setTime('2028-01-08T00:20+01:00'));
  await expect(door).toHaveCount(0);
  await game.do((g) => g.setTime('2028-01-07T18:40-05:00'));
  await game.settled();
  await expect(door, 'it would lead to the poster of the next one').toHaveCount(0);
});

test('two presents lie side by side on every phone', async ({ game }) => {
  await game.open({ age: 'kid' });
  await putUp(game, [
    ['walk-lamp-posts', 430],
    ['clear-three', 1],
    ['care-heart', 0],
    ['together-once', 0],
  ]);
  await game.do((g) => g.nav.push('quests'));
  const presents = ['50 buttons', '25 thread'].map((name) =>
    game.page.getByTestId('quest-walk-lamp-posts').getByLabel(name),
  );
  for (const width of [320, 360, 375, 390, 430]) {
    await game.page.setViewportSize({ width, height: 740 });
    await expect
      .poll(
        async () => {
          const [first, second] = await Promise.all(presents.map((present) => present.boundingBox()));
          return second!.y - first!.y;
        },
        { message: `${width} points wide` },
      )
      .toBe(0);
  }
  await game.page.setViewportSize({ width: 360, height: 740 });
  await game.picture('on-360-points');
});

test('on the smallest phone a second quest looks in from below', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await putUp(game, [
    ['walk-long-way-home', 430],
    ['clear-three', 1],
    ['care-feed-five', 3],
    ['together-once', 0],
  ]);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.do((g) => g.nav.push('quests'));
  await expect(game.text('A casa por el camino largo')).toBeInViewport({ ratio: 1 });
  await expect(game.text('¡Hola, hola, hola!')).toBeInViewport({ ratio: 0.5 });
});

test('leads the eye to what rings, also on the smallest phone', async ({ game }) => {
  await game.open({ age: 'kid', size: 'small' });
  await putUp(game, [
    ['walk-long-way-home', 430],
    ['clear-three', 1],
    ['care-feed-five', 3],
    ['together-once', 1],
  ]);
  await game.do((g) => g.nav.push('quests'));
  await expect(game.page.getByTestId('quest-together-once')).toBeInViewport({ ratio: 1 });
  await expect(game.page.getByTestId('back'), 'the way home stays where it is').toBeInViewport({ ratio: 1 });
  await game.picture('ringing-below');

  // the longest one is higher than the room that is left for it: it shows what it is, not what it brings
  await game.page.getByTestId('back').click();
  await putUp(game, [
    ['clear-three', 1],
    ['walk-round-the-block', 600],
    ['care-feed-five', 3],
    ['together-once', 0],
  ]);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.do((g) => g.nav.push('quests'));
  await expect(game.text('Una vuelta a la manzana')).toBeInViewport({ ratio: 1 });
  await game.picture('higher-than-its-window', { languages: ['es'] });
});

for (const size of ['phone', 'small'] as const)
  test(`everything is done, ${size}: a good end, and no reason to hurry out again`, async ({ game }) => {
    await game.open({ age: 'kid', size });
    await putUp(game, [
      ['walk-two-wells', 2, true],
      ['clear-shy', 1, true],
      ['care-hatch', 1, true],
      ['together-once', 1, true],
    ]);
    await game.do((g) => g.nav.push('quests'));
    await expect(game.text(/^All done\./)).toBeInViewport({ ratio: 1 });
    await expect(game.page.getByTestId('back')).toBeInViewport({ ratio: 1 });
    await expect(game.control(ARROWS)).toHaveCount(0);
    await game.picture(`all-done-${size}`, { also: size === 'phone' ? ['tablet'] : [] });
  });

test('in calm mode a present waits without moving', async ({ game }) => {
  await game.open({ age: 'kid' });
  await putUp(game, [
    ['walk-two-wells', 2],
    ['clear-shy', 0],
    ['care-hatch', 1],
    ['together-once', 0],
  ]);
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  await game.do((g) => g.nav.push('quests'));
  await game.settled(1_500);
  const before = await game.page.screenshot();
  // longer than a small bell rests
  await game.page.waitForTimeout(4_500);
  expect(before.equals(await game.page.screenshot())).toBe(true);
});
