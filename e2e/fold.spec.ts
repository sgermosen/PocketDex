/**
 * A tablet, and a phone that folds: every screen as it looks there, and what happens to somebody who unfolds the phone in the middle of something.
 *
 *   npm run e2e -- fold                       everything
 *   npm run e2e -- fold -g "in the middle"    only the unfolding
 *   npm run e2e -- fold -g "@album"           one screen in all sizes
 *
 * Pictures of all screens: .shots/fold/<size>.<screen>.png. Side by side they say more than one by one.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { content } from '@game/content';
import type { MoodId, Vec2 } from '@game/core';
import { ELEMENTS, effectOn, MINI_GAMES, miniGameFor, SEAL_PATHS } from '@game/core';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import { complaints, stretched, torn } from './support/friendly.ts';
import type { Game, Size } from './support/game.ts';
import { expect, PATIENCE, SIZES, test } from './support/game.ts';
import { holdTime, pass, play } from './support/games.ts';
import { goToStage, makeFriends, notesAreGone } from './support/journey.ts';
import { drawLine, places, takeTime } from './support/meet.ts';
import { root } from './support/ports.mjs';
import { sameDice } from './support/sizes.ts';

// the machines of GitHub share the files among them, and this one is long
test.describe.configure({ mode: 'parallel' });

const SHOTS = join(root, '.shots/fold');
const everyScreen = { tag: ALL_SCREENS.map((id) => `@${id}`) };
/** -g with the mark of a screen goes only there. */
const wanted = (title: string): ScreenId[] => {
  const asked = new RegExp(process.env.E2E_ASKED ?? '');
  return ALL_SCREENS.filter((id) => asked.test(`${title} @${id}`));
};
const calm = (game: Game) => game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
const shoot = (game: Game, name: string) => game.page.screenshot({ path: join(SHOTS, `${name}.png`) });

for (const [size, letters] of [
  ['phone', 1],
  ['tablet', 1],
  ['book', 1],
  ['square', 1],
  ['closed', 2],
] as ReadonlyArray<[Size, number]>)
  test(`every screen on "${size}"`, everyScreen, async ({ game }) => {
    test.setTimeout(420_000);
    mkdirSync(SHOTS, { recursive: true });
    // the same people, dice and minutes each time: two pictures of the same screen can be laid on top of each other
    await sameDice(game);
    await game.open(openAs({ size, letters }));
    await calm(game);
    const wrong: string[] = [];
    await everywhere(game, wanted(test.info().title), async (_, place) => {
      await game.settled(500);
      await shoot(game, `${size}.${place}`);
      const found = [...(await complaints(game.page)), ...(await torn(front(game))), ...(await stretched(front(game)))];
      wrong.push(...found.map((what) => `${place}: ${what}`));
    });
    expect(wrong).toEqual([]);
  });

test('the letters of a page are larger on a tablet, and exactly as before when the phone is closed again', async ({
  game,
}) => {
  await game.open({ size: 'phone' });
  await game.do((g) => g.nav.push('settings'));
  await game.at('settings');
  const row = game.page.getByTestId('line-calmMotion');
  await row.scrollIntoViewIfNeeded();
  const measures = async () => ({
    letters: await row
      .getByText('Calm pictures', { exact: true })
      .evaluate((one) => Number.parseFloat(getComputedStyle(one).fontSize)),
    row: Math.round((await row.boundingBox())!.height),
  });
  await game.settled();
  const phone = await measures();
  expect(phone.letters).toBe(17);
  await game.page.setViewportSize(SIZES.tablet);
  await game.settled();
  const tablet = await measures();
  expect(tablet.letters).toBeCloseTo(17 * 1.18, 1);
  expect(tablet.row).toBeGreaterThan(phone.row);
  await game.page.setViewportSize(SIZES.phone);
  await game.settled();
  expect(await measures()).toEqual(phone);
});

/** Where a 3D picture lies behind the buttons: is somebody large enough, and is nothing cut? */
const ON_STAGE: readonly ScreenId[] = [
  ...(['globe', 'creature', 'glowUp', 'garden', 'shop', 'wardrobe', 'photo', 'match', 'story'] as const),
  ...(['handshake', 'encounter', 'campfire'] as const),
];
for (const [part, mine] of [ON_STAGE.slice(0, 6), ON_STAGE.slice(6)].entries())
  test(`the 3D picture finds its frame in every size, part ${part + 1}`, async ({ game }) => {
    test.setTimeout(600_000);
    mkdirSync(SHOTS, { recursive: true });
    await game.open(openAs({ size: 'closed', stage: true }));
    await calm(game);
    await everywhere(game, mine, async (_, place) => {
      for (const size of ['closed', 'square', 'tablet'] as const) {
        await game.page.setViewportSize(SIZES[size]);
        await game.everythingOnStage();
        await game.settled();
        await shoot(game, `stage-${size}.${place}`);
      }
      await game.page.setViewportSize(SIZES.closed);
    });
  });

// ---------------------------------------------------------------- in the middle of something

const part = (game: Game, id: string | RegExp) => game.page.getByTestId(id).filter({ visible: true });
/** Another size of the window, as a hinge gives it: fingers stay on the glass, and nobody waits for anything. */
async function bend(game: Game, size: Size): Promise<void> {
  await game.page.setViewportSize(SIZES[size]);
  await game.page.waitForTimeout(600);
}
/** Like bend(), with a picture. Nothing stands outside of the window, nothing is cut, and nothing lies on top of something else. */
async function unfold(game: Game, size: Size, moment: string): Promise<void> {
  await bend(game, size);
  mkdirSync(SHOTS, { recursive: true });
  await shoot(game, `middle.${moment}.${size}`);
  expect(await complaints(game.page), `${moment} on "${size}"`).toEqual([]);
}
const middleOf = async (thing: ReturnType<typeof part>): Promise<Vec2> => {
  const { x, y, width, height } = (await thing.boundingBox())!;
  return { x: x + width / 2, y: y + height / 2 };
};

/** A friend in front of its ribbon, and the ways of a finger on it. Shares of the line: 0 = its light, 1 = its end. */
async function toTheRibbon(game: Game) {
  const who = content.speciesById.get('snoozle')!;
  await game.open({ age: 'kid', size: 'closed' });
  await game.do(
    async (g, { id, mood, soft }) => {
      g.run({ type: 'flag', key: 'tip:map', value: 1 });
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: mood });
      const now = () => g.stores.game.getState().player.encounter!;
      while (now().phase === 'soothe') {
        const charm = now().charms.find((one) => soft.includes(one)) ?? now().charms[0]!;
        g.run({ type: 'purify.round', charm, score: 1 });
      }
    },
    { id: who.id, mood: who.mood, soft: ELEMENTS.filter((one) => effectOn(one, who) === 'soft') },
  );
  await game.at('encounter');
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  const line = SEAL_PATHS[who.seal];
  const share = (from: number, to: number) => line.slice(Math.floor(line.length * from), Math.ceil(line.length * to));
  return {
    draw: (from: number, to: number, lifts: boolean) => drawLine(game, share(from, to), { lifts }),
    /** The finger is on the glass already. */
    goOn: async (from: number, to: number) => {
      const place = await places(game);
      const points = share(from, to).filter((_, i) => i % 2 === 0);
      for (const { x, y } of points.map(place)) await game.page.mouse.move(x, y);
    },
    isTied: async () => {
      await expect.poll(async () => (await game.state()).player.encounter).toBeNull();
      await expect(part(game, 'encounter-name')).toBeVisible();
      expect((await game.state()).player.album.snoozle?.purified).toBe(1);
    },
  };
}

test('in the middle of a ribbon: the line stays under the finger', async ({ game }) => {
  const { draw, goOn, isTied } = await toTheRibbon(game);
  await draw(0, 0.4, false);
  await unfold(game, 'book', 'ribbon');
  await goOn(0.4, 0.7);
  await shoot(game, 'middle.ribbon.book-further');
  await unfold(game, 'closed', 'ribbon');
  await goOn(0.7, 1);
  await shoot(game, 'middle.ribbon.closed-end');
  await game.page.mouse.up();
  await isTied();
});

test('in the middle of a ribbon that waits: its light calls the next finger to its end', async ({ game }) => {
  const { draw, isTied } = await toTheRibbon(game);
  await draw(0, 0.5, true);
  await unfold(game, 'book', 'ribbon-waits');
  await draw(0.5, 0.75, true);
  await unfold(game, 'closed', 'ribbon-waits');
  await draw(0.75, 1, true);
  await isTied();
});

test('in the middle of a ring: it goes on closing, and a finger still meets it', async ({ game }) => {
  await game.open({ age: 'kid', size: 'closed' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 9, hearts: 2 });
  await goToStage(game, 'ch-04', { ready: true });
  await notesAreGone(game);
  await game.do((g) => g.nav.push('stage', { id: 'ch-04' }));
  await game.tap('To the Cheer-Off');
  await game.at('match');
  await part(game, 'match-start').click();
  await expect(part(game, 'match-cheer')).toBeEnabled({ timeout: 10_000 * PATIENCE });
  await takeTime(game, 1);
  await holdTime(game);
  await part(game, 'match-cheer').click();
  const ring = part(game, 'match-ring');
  for (let step = 0; step < 150 && !(await ring.isVisible()); step++) await pass(game, 0.2);
  const wide = () => part(game, 'match-light').evaluate((light) => new DOMMatrix(getComputedStyle(light).transform).a);
  for (let step = 0; step < 30 && (await wide()) > 1.8; step++) await pass(game, 0.05);
  const before = await wide();
  await unfold(game, 'book', 'ring');
  expect(await wide(), 'the ring has not begun anew').toBeCloseTo(before, 1);
  for (let step = 0; step < 30 && (await wide()) > 1.4; step++) await pass(game, 0.05);
  await unfold(game, 'closed', 'ring');
  for (let step = 0; step < 60 && (await wide()) > 1.02; step++) await pass(game, 0.02);
  const { width, height } = SIZES.closed;
  await game.page.mouse.move(width * 0.2, height * 0.9);
  await game.page.mouse.down();
  await pass(game, 0.1);
  await game.page.mouse.up();
  await pass(game, 0.6);
  await expect(ring).toHaveCount(0);
});

for (const mood of Object.keys(MINI_GAMES) as MoodId[])
  test(`in the middle of ${MINI_GAMES[mood]}: the finger is still in the game, and the game is still the same`, async ({
    game,
  }) => {
    test.setTimeout(120_000 * PATIENCE);
    const id = MINI_GAMES[mood];
    await game.open({ age: 'kid', size: 'closed' });
    await holdTime(game);
    await game.do((g, page) => g.nav.push('gallery', { page }), `games/${id}`);
    const glass = part(game, 'game-glass');
    for (let i = 0; i < 40 && !(await glass.isVisible()); i++) await pass(game, 0.1);
    await pass(game, 0.6);
    for await (const moment of play(game, { spec: miniGameFor(mood, 'classic', 'common') })) {
      await unfold(game, 'book', `${id}-${moment}`);
      await unfold(game, 'closed', `${id}-${moment}`);
    }
    await pass(game, 1);
    expect(Number(await game.page.getByTestId('game-score').textContent())).toBeGreaterThanOrEqual(0.8);
  });

test('in the middle of a walk while a creature waits', async ({ game }) => {
  await game.open({ age: 'kid', size: 'closed' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.call('snoozle');
    await g.walk(60, 45);
  });
  const hello = game.control('Say hello');
  await expect(hello).toBeEnabled({ timeout: 15_000 * PATIENCE });
  const { outing } = (await game.state()).player;
  for (const size of ['book', 'closed'] as const) {
    await unfold(game, size, 'walk');
    await expect(hello).toBeEnabled();
    const now = (await game.state()).player.outing!;
    expect(now.startedAt).toBe(outing!.startedAt);
    // the last steps may still be counted, and none is lost
    expect(now.meters).toBeGreaterThanOrEqual(outing!.meters);
  }
  await hello.click();
  await game.at('encounter');
});

test('in the middle of a story: the same bubble, and the next touch goes on', async ({ game }) => {
  await game.open({ age: 'kid', size: 'closed' });
  await game.do((g) => g.nav.push('story', { beats: 'intro', realm: 'cozy-hollow' }));
  const bubble = part(game, 'story-words');
  const written = () => expect(bubble.locator(':scope > *').last()).toHaveText('');
  const touch = async () => {
    await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
    await game.page.mouse.click(game.page.viewportSize()!.width / 2, 200);
  };
  await expect(bubble).toContainText('This is the Hollow');
  await written();
  await touch();
  await expect(bubble).toContainText('It is so foggy');
  await unfold(game, 'book', 'story');
  await expect(bubble).toContainText('It is so foggy');
  await written();
  await unfold(game, 'closed', 'story');
  await expect(bubble).toContainText('It is so foggy');
  await touch();
  await expect(bubble).toContainText('Five minutes ago');
});

test('in the middle of a sheet that is half pulled down', async ({ game }) => {
  await game.open({ size: 'closed' });
  await game.do((g) => g.nav.push('gallery', { page: 'sheets' }));
  await game.at('gallery');
  await game.page.getByRole('button', { name: 'Close' }).last().click();
  await game.tap('A tray, always tall');
  const tray = part(game, 'tray-gallery');
  const list = part(game, 'many-friends');
  await expect(tray).toBeVisible();
  await game.settled();
  const handle = tray.getByRole('button', { name: 'Close' }).first();
  const pull = async (way: number) => {
    const { x, y } = await middleOf(handle);
    await game.page.mouse.move(x, y);
    await game.page.mouse.down();
    await game.page.mouse.move(x, y + way, { steps: 12 });
  };
  /** The list ends where the window ends: the sheet stands where it belongs. */
  const stands = async (size: Size) => {
    const { y, height } = (await list.boundingBox())!;
    expect(Math.round(y + height), size).toBe(SIZES[size].height);
  };
  await pull(70);
  await game.page.waitForTimeout(300);
  await unfold(game, 'book', 'sheet');
  await game.page.mouse.up();
  await game.settled();
  await expect(tray).toBeVisible();
  await stands('book');
  await pull(70);
  await game.page.waitForTimeout(300);
  await unfold(game, 'closed', 'sheet');
  await game.page.mouse.up();
  await game.settled();
  await stands('closed');
  await pull(360);
  await game.page.mouse.up();
  await expect(tray).toHaveCount(0);
});

test('in the middle of a page of the album that is being turned', async ({ game }) => {
  await game.open({ age: 'kid', size: 'closed' });
  await makeFriends(game, ['snoozle']);
  await notesAreGone(game);
  await game.do((g) => g.nav.push('album'));
  await game.at('album');
  await expect(game.text(/^Page \d of 5$/)).toBeVisible();
  await game.settled();
  const move = async (to: number, steps = 12) => {
    const { x, y, width, height } = (await part(game, 'book').boundingBox())!;
    await game.page.mouse.move(x + width * to, y + height - 14, { steps });
  };
  const now = async () => Number(/\d+/.exec((await game.text(/^Page \d of 5$/).textContent())!)![0]);
  const first = await now();
  await move(0.95, 1);
  await game.page.mouse.down();
  await move(0.55, 20);
  await unfold(game, 'book', 'album');
  await move(0.4);
  await unfold(game, 'closed', 'album');
  await move(0.15);
  await game.page.mouse.up();
  await expect(game.text(`Page ${first + 1} of 5`)).toBeVisible();
  await game.settled();
  await shoot(game, 'middle.album.afterwards');
  // and the book still listens
  await game.tap('Turn back');
  await expect(game.text(`Page ${first} of 5`)).toBeVisible();
});

test('in the middle of a form: what is typed stays, and so does the page', async ({ game }) => {
  await game.open({ size: 'closed' });
  await game.do((g) => {
    g.grownUp('yes');
    g.nav.push('account', { step: 'register' });
  });
  await game.at('account');
  await part(game, 'account-next').click();
  await part(game, 'account-year').fill('1985');
  await part(game, 'account-next').click();
  await part(game, 'account-email').fill('teapot@family.test');
  await part(game, 'account-password').fill('four sleepy');
  for (const size of ['book', 'square', 'closed'] as const) {
    await unfold(game, size, 'form');
    await expect(part(game, 'account-email')).toHaveValue('teapot@family.test');
    await expect(part(game, 'account-password')).toHaveValue('four sleepy');
    await expect(part(game, 'account-password'), 'and whoever writes goes on writing').toBeFocused();
  }
});

test('in the middle of the question for grown-ups', async ({ game }) => {
  await game.open({ size: 'closed' });
  await game.do((g) => {
    g.grownUp('ask');
    g.nav.push('parents');
  });
  const sum = game.page.getByTestId('grown-up-sum');
  await expect(sum).toBeVisible();
  await game.settled();
  const asked = await sum.textContent();
  await part(game, 'grown-up-key-7').click();
  await part(game, 'grown-up-key-4').click();
  for (const size of ['book', 'square', 'closed'] as const) {
    await unfold(game, size, 'question');
    await expect(sum).toHaveText(asked!);
    await expect(part(game, 'grown-up-answer')).toHaveText('74');
  }
  await part(game, 'grown-up-cancel').click();
  await expect(game.page.getByTestId('grown-up-question')).toHaveCount(0);
});

test('in the middle of a photo in the own room', async ({ game }) => {
  test.setTimeout(420_000);
  await game.open({ age: 'kid', size: 'closed', stage: true });
  await game.do((g) => g.room({ support: 'full' }));
  const [friend] = await makeFriends(game, ['plumpo']);
  await notesAreGone(game);
  await game.do((g, uid) => g.nav.push('photo', { uids: [uid!] }), friend);
  await game.at('photo');
  await part(game, 'photo-open-camera').click();
  await game.page.getByTestId('dialog-yes').click();
  const leave = part(game, 'photo-leave-room');
  await expect(leave).toBeVisible();
  await game.page.waitForTimeout(1_200);
  await game.everythingOnStage();
  for (const size of ['book', 'closed'] as const) {
    await unfold(game, size, 'photo');
    await expect(leave, 'the camera is still open').toBeVisible();
  }
  await expect(game.control('Take the picture')).toBeEnabled();
  await game.tap('Take the picture');
  await expect(game.control('Another one')).toBeVisible({ timeout: 40_000 * PATIENCE });
  await unfold(game, 'book', 'photo-print');
  await expect(game.control('Another one')).toBeVisible();
});

test('in the middle of the window that looks for a code', async ({ game }) => {
  await game.open({ size: 'closed' });
  await game.do((g) => {
    g.permit('camera', 'granted');
    g.nav.push('gallery', { page: 'pieces/scanner' });
  });
  const scanner = game.page.getByTestId('code-scanner');
  await expect(scanner).toBeVisible();
  await scanner.evaluate((one) => one.setAttribute('data-first', 'yes'));
  for (const size of ['book', 'closed'] as const) {
    await unfold(game, size, 'scanner');
    await expect(scanner, 'the camera has not been opened anew').toHaveAttribute('data-first', 'yes');
  }
  expect(await game.do((g) => g.scan('https://example.com/a-stranger'))).toBe(true);
  await expect(game.text('Codes so far: 1')).toBeVisible();
});

test('in the middle of the handshake: two thumbs keep holding, and the lantern wakes up', async ({ game }) => {
  await game.open({ age: 'little', size: 'closed' });
  await game.do((g) => g.nav.push('handshake'));
  await expect(game.text(/Two thumbs, please/)).toBeVisible();
  // three heartbeats take longer, so that there is something left after the phone has been opened and closed
  await takeTime(game, 4);
  await game.hold(['Big thumb', 'Little thumb'], async () => {
    for (const size of ['book', 'closed'] as const) {
      await unfold(game, size, 'handshake');
      await expect(game.control('Big thumb')).toBeChecked();
      await expect(game.control('Little thumb')).toBeChecked();
    }
    await expect(game.text(/I’m awake/)).toBeVisible({ timeout: 20_000 * PATIENCE });
  });
  expect((await game.state()).player.outing).toMatchObject({ together: true });
  // and both fingers were heard when they left
  await game.at('globe');
});
