/** The frame of all screens over the 3D picture: how much of the picture is left, and that a finger still reaches it. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const open = (game: Game, page = 'frame'): Promise<void> =>
  game.do((g, wanted) => g.nav.push('gallery', { page: wanted }), page);
const boxOf = async (game: Game, id: string) => (await game.page.getByTestId(id).boundingBox())!;

test('a panel is as high as its text, and never higher than half of what is free', async ({ game }) => {
  await game.open({ size: 'phone' });
  await open(game);
  await game.picture('short', { also: ['small', 'tablet'] });
  await game.tap('A long panel');
  await game.picture('long', { also: ['small', 'tablet'] });
  const [middle, whole] = [await boxOf(game, 'frame-middle'), game.page.viewportSize()!.height];
  expect(middle.height).toBeGreaterThan(whole * 0.3);
  // the end of the text is there for everybody who pulls
  const end = game.text('In the evening it folds the clouds, because somebody has to.');
  await end.scrollIntoViewIfNeeded();
  await expect(end).toBeInViewport({ ratio: 1 });
  await game.tap('No panel');
  await game.picture('none', { also: ['small', 'tablet'] });
  expect((await boxOf(game, 'frame-middle')).height).toBeGreaterThan(middle.height + 200);
});

test('the picture keeps its place under everything that the shell can show', async ({ game }) => {
  await game.open({ size: 'small' });
  await open(game, 'frame/long');
  await game.tap('HUD and tabs');
  await game.settled();
  const middle = await boxOf(game, 'frame-middle');
  expect(middle.height).toBeGreaterThanOrEqual(90);
  // what is drawn instead of the picture fits into it, beside all three buttons
  const drawing = await boxOf(game, 'frame-instead');
  expect(drawing.y).toBeGreaterThan(middle.y);
  expect(drawing.y + drawing.height).toBeLessThan(middle.y + middle.height);
  expect(drawing.x).toBeGreaterThan(0);
  expect(drawing.x + drawing.width).toBeLessThan((await game.control('A note').boundingBox())!.x);
  await game.picture('everything', { also: ['phone', 'tablet'] });
});

test('the buttons change their side for left-handed people, and a note comes in below whoever talks', async ({
  game,
}) => {
  await game.open({ size: 'phone' });
  await open(game);
  const right = await boxOf(game, 'frame-talk');
  await game.do((g) => g.stores.device.getState().change({ leftHanded: true }));
  const left = await boxOf(game, 'frame-talk');
  expect(right.x).toBeGreaterThan(300);
  expect(left.x).toBeLessThan(40);
  await game.tap('Somebody talks');
  await game.tap('A note');
  const note = (await game.text('Hello!').boundingBox())!;
  const words = (await game.text(/I lie below the title/).boundingBox())!;
  await game.settled(400);
  expect((await game.text('Hello!').boundingBox())!.y).toBeGreaterThan(words.y + words.height);
  expect(note.height).toBeGreaterThan(0);
  await game.picture('left-handed', { also: ['small'] });
});

test('the frame knows how large its parts are, also when the phone does not tell it', async ({ game }) => {
  await game.open({ size: 'small' });
  await open(game, 'frame/long');
  await game.settled();
  const told = await boxOf(game, 'frame-middle');
  await game.do((g) => g.nav.back());
  await game.settled();
  // an Android phone loses this when an animation moves something in the same moment
  await game.page.evaluate(() => {
    ResizeObserver.prototype.observe = () => undefined;
  });
  await open(game, 'frame/long');
  await game.settled();
  expect(await boxOf(game, 'frame-middle')).toEqual(told);
});

test('a finger in the free middle reaches the 3D picture, on the panel it does not', async ({ game }) => {
  await game.open({ size: 'phone', stage: true });
  await open(game, 'frame/long');
  expect(await game.do((g) => g.stage(40_000)), 'the scene should be ready').toBe(true);
  const touched = (id: string) =>
    game.page.evaluate((wanted) => {
      const box = document.querySelector(`[data-testid="${wanted}"]`)!.getBoundingClientRect();
      const found = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return found?.closest('[data-testid]')?.getAttribute('data-testid') ?? null;
    }, id);
  expect(await touched('frame-middle')).toBe('stage-touch');
  expect(await touched('frame-panel')).not.toBe('stage-touch');
  await game.picture('with-stage', { languages: ['en'] });
});
