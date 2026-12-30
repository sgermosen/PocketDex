/** What the consoles want beside the eight pictures: one screen per product for the testers of Apple, the wide graphic and the icon. */
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { content } from '@game/content';
import { storeProductId } from '@game/core';
import { signUp } from '../support/family.ts';
import { expect, test } from '../support/game.ts';
import { root } from '../support/ports.mjs';
import { beginFolder, placeOf, shootFor } from './shoot.ts';

/** Testers read English. These are the only pictures with a price, and nobody else ever sees them. */
test('products for the testers', async ({ game }) => {
  beginFolder('apple-review');
  const forSale = content.offers.filter(({ section }) => section === 'family');
  await game.open({ age: 'adult' });
  await signUp(game);
  await game.do((g) => {
    // six are sold on the day of the release. The testers get the picture of the seventh when a lawyer has said yes to it
    g.stores.game.setState(({ content }) => ({
      content: { ...content, live: { ...content.live, flags: { ...content.live.flags, sellShortcuts: true } } },
    }));
    g.grownUp('yes');
    g.nav.push('familyStore');
  });
  const last = (id: string) => game.page.getByTestId(id).filter({ visible: true }).last();
  await last('store-on').click();
  for (const { id } of forSale) {
    await expect(last(`buy-${id}`)).toBeVisible();
    await last(`offer-${id}`).evaluate((offer) => offer.scrollIntoView({ block: 'center' }));
    await shootFor(game, 'apple-review', storeProductId(id));
  }
});

test('graphic and icon', () => {
  beginFolder('graphic');
  const folder = join(dirname(placeOf('.', 'graphic', 'graphic')));
  execFileSync(process.execPath, [join(root, 'apps/mobile/assets/draw/store.mjs'), folder], { stdio: 'inherit' });
});
