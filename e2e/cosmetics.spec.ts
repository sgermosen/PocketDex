/** Everything to wear and to hold: each plate in the gallery, each glass around the globe, each ribbon in the hand. */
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

/** The whole snow globe on its table. It is the same picture that waits for a family before the handshake. */
async function overview(game: Game): Promise<void> {
  expect(await game.do((g) => g.stage(40_000, true)), 'the scene should be ready').toBe(true);
}
const GLASSES = ['globe-classic', 'globe-berry', 'globe-autumn', 'globe-frosted', 'globe-aurora', 'globe-starry'];

test('every glass around the globe', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g, ids) => g.give(ids.map((id) => ({ type: 'cosmetic', id }))), GLASSES);
  await game.do((g) => g.scene({ kind: 'globe', view: 'overview' }));
  for (const id of GLASSES) {
    const answer = await game.do((g, id) => g.run({ type: 'wardrobe.equip', slot: 'globe', id }), id);
    expect(answer, id).toBeTruthy();
    await overview(game);
    await game.page.waitForTimeout(3_000);
    await game.picture(id, { languages: ['en'] });
  }
});

test('our own edge from close by', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => g.give([{ type: 'cosmetic', id: 'globe-starry' }]));
  await game.do(async (g, edge) => {
    g.run({ type: 'outing.start', together: true });
    await g.place(edge);
    await g.move('stroll');
    await g.strollTo(0, edge - 22);
  }, BALANCE.reach.defaultGlobeM);
  await game.do((g) => g.scene({ kind: 'globe', view: 'follow' }));
  for (const id of ['globe-classic', 'globe-starry']) {
    await game.do((g, id) => g.run({ type: 'wardrobe.equip', slot: 'globe', id }), id);
    expect(await game.do((g) => g.stage(40_000, true)), 'the scene should be ready').toBe(true);
    await game.picture(`edge-${id}`, { languages: ['en'] });
  }
});
