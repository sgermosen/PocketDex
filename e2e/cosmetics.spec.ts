/** Everything to wear and to hold: each plate in the gallery, each glass around the globe, each ribbon in the hand. */
import { rawContent } from '@game/content';
import { BALANCE } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';

test('every plate in the gallery', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open();
  await game.do((g) => g.nav.push('gallery', { page: 'cosmetics' }));
  await expect(game.text('Big Sun Hat')).toBeVisible();
  for (const drawer of ['hat', 'outfit', 'pack', 'lantern', 'ribbon', 'trail', 'globe'])
    for (const size of [null, 'small', 'tablet'] as const) {
      if (size) await game.page.setViewportSize(SIZES[size]);
      await game.page.getByText(drawer, { exact: true }).evaluate((node) => node.scrollIntoView({ block: 'start' }));
      await game.picture([drawer, size].filter(Boolean).join('-'), { languages: ['en'] });
      // a small phone shows only half of a full drawer
      if (size === 'small') {
        const last = rawContent.cosmetics.findLast(({ slot }) => slot === drawer)?.name ?? '';
        await game.page.getByText(last, { exact: true }).evaluate((node) => node.scrollIntoView({ block: 'end' }));
        await game.picture(`${drawer}-small-end`, { languages: ['en'] });
      }
      await game.page.setViewportSize(SIZES.phone);
    }
});

/** A lying S from one side to the other: a ribbon turns, so both of its sides can be seen. */
async function wave(game: Game): Promise<void> {
  const { mouse } = game.page;
  const at = (t: number): [number, number] => [50 + t * 290, 400 + Math.sin(t * Math.PI * 2.5) * 120];
  await mouse.move(...at(0));
  await mouse.down();
  for (let i = 1; i <= 40; i++) await mouse.move(...at(i / 40));
  await mouse.up();
}

test('every ribbon in the hand', async ({ game }) => {
  await game.open();
  await game.do((g) => g.nav.push('gallery', { page: 'effects/ribbon' }));
  const ribbons = [
    'Silver Ribbon',
    'Mint Ribbon',
    'Coral Ribbon',
    'Humming Ribbon',
    'Golden Thread',
    'Candlelight Ribbon',
    'Kindness Ribbon',
    'Rainbow Ribbon',
  ];
  for (const name of ribbons) {
    await game.tap(name);
    await wave(game);
    await game.picture(name.toLowerCase().replace(' ', '-'), { languages: ['en'] });
  }
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  await wave(game);
  await game.picture('rainbow-ribbon-calm', { languages: ['en'] });
});

/** The whole snow globe on its table, as it waits for a family before the handshake. */
async function overview(game: Game): Promise<void> {
  expect(await game.do((g) => g.stage(40_000, true)), 'the scene should be ready').toBe(true);
}
const GLASSES = ['globe-classic', 'globe-berry', 'globe-autumn', 'globe-frosted', 'globe-aurora', 'globe-starry'];

test('every glass around the globe', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g, ids) => g.give(ids.map((id) => ({ type: 'cosmetic', id }))), GLASSES);
  for (const id of GLASSES) {
    const answer = await game.do((g, id) => g.run({ type: 'wardrobe.equip', slot: 'globe', id }), id);
    expect(answer, id).toBeTruthy();
    await overview(game);
    await game.page.waitForTimeout(3_000);
    await game.picture(id, { languages: ['en'], also: ['small'] });
  }
});

test('glass that this version does not know is clear', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => {
    g.give([{ type: 'cosmetic', id: 'globe-berry' }]);
    g.run({ type: 'wardrobe.equip', slot: 'globe', id: 'globe-berry' });
    // the server has sent a newer list
    g.stores.game.setState(({ content }) => ({
      content: {
        ...content,
        cosmetics: content.cosmetics.map((one) =>
          one.id === 'globe-berry' ? { ...one, style: { fx: 'lava', colors: ['#ff3b1f', '#3a0d05'] } } : one,
        ),
      },
    }));
  });
  await overview(game);
  // a small finger drums on the shelf, and the globe goes away in the middle of it
  await game.do(async (g) => {
    g.give([{ type: 'cosmetic', id: 'globe-starry' }]);
    for (let i = 0; i < 24; i++) {
      g.run({ type: 'wardrobe.equip', slot: 'globe', id: i % 2 ? 'globe-starry' : 'globe-berry' });
      if (i === 11) g.scene({ kind: 'title', lit: true });
      if (i === 17) g.scene(null);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    g.run({ type: 'wardrobe.equip', slot: 'globe', id: 'globe-berry' });
  });
  await overview(game);
  await game.picture('globe-unknown', { languages: ['en'] });
});

test('our own edge from close by', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g, ids) => g.give(ids.map((id) => ({ type: 'cosmetic', id }))), GLASSES);
  await game.do(async (g, edge) => {
    g.run({ type: 'outing.start', together: true });
    await g.place(edge);
    await g.move('stroll');
    await g.strollTo(0, edge - 22);
  }, BALANCE.reach.defaultGlobeM);
  await game.do((g) => g.scene({ kind: 'globe', view: 'follow' }));
  for (const id of GLASSES) {
    await game.do((g, id) => g.run({ type: 'wardrobe.equip', slot: 'globe', id }), id);
    expect(await game.do((g) => g.stage(40_000, true)), 'the scene should be ready').toBe(true);
    await game.picture(`edge-${id}`, { languages: ['en'] });
  }
});

test('a picture that cannot be opened leaves its drawing on the plate', async ({ game }) => {
  await game.page.route(/hat-sun[^/]*\.webp/, (route) => route.abort());
  await game.open();
  await game.do((g) => g.nav.push('gallery', { page: 'cosmetics' }));
  const plate = game.page.getByText('Big Sun Hat', { exact: true }).locator('..');
  await expect(plate.locator('svg')).toBeVisible();
  await expect(plate.locator('img')).toHaveCount(0);
});

test('in calm motion the aurora stands still', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => {
    g.stores.device.getState().change({ calmMotion: true });
    g.give([{ type: 'cosmetic', id: 'globe-aurora' }]);
    g.run({ type: 'wardrobe.equip', slot: 'globe', id: 'globe-aurora' });
  });
  expect(await game.do((g) => g.stage(40_000, true)), 'the scene should be ready').toBe(true);
  await game.picture('globe-aurora-calm', { languages: ['en'] });
  // the upper edge of the ball, where nothing else moves
  const edge = () => game.page.screenshot({ clip: { x: 120, y: 176, width: 150, height: 40 } });
  const before = await edge();
  await game.page.waitForTimeout(3_000);
  expect((await edge()).equals(before)).toBe(true);
});

test('on the keeper, from the front, from the side and from behind', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => {
    const equipped = { hat: 'hat-bobble', pack: 'pack-leaf', lantern: 'lantern-quilt', ribbon: 'ribbon-rainbow' };
    const { avatar } = g.state().player.profile;
    g.scene({ kind: 'showcase', subject: { keeper: { avatar, equipped } }, realm: 'cozy-hollow' });
  });
  expect(await game.do((g) => g.stage(40_000, true)), 'the scene should be ready').toBe(true);
  await game.picture('worn-front', { languages: ['en'] });
  const { mouse } = game.page;
  for (const view of ['side', 'back']) {
    await mouse.move(60, 400);
    await mouse.down();
    await mouse.move(330, 400, { steps: 12 });
    await mouse.up();
    await game.page.waitForTimeout(1_500);
    await game.picture(`worn-${view}`, { languages: ['en'] });
  }
});
