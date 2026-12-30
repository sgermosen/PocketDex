/** Scratch: the own soft spots on the pages of the album. Three of each globe and four of the festivals, the longest sentences among them. */
import { content, rawContentIn } from '@game/content';
import { expect, test } from './support/game.ts';

const spanish = new Map(rawContentIn('es').species.map((one) => [one.id, one.softSpot?.because ?? '']));
const ofGlobe = new Map<string, { id: string; en: number; es: number }[]>();
for (const one of content.species) {
  const all = ofGlobe.get(one.realm) ?? [];
  all.push({ id: one.id, en: one.softSpot?.because.length ?? 0, es: spanish.get(one.id)?.length ?? 0 });
  ofGlobe.set(one.realm, all);
}

for (const [globe, all] of ofGlobe) {
  const longest = (key: 'en' | 'es') => [...all].sort((a, b) => b[key] - a[key]);
  const chosen = [...new Set([longest('en')[0]!, longest('es')[0]!, all[17]!, all[29]!].map((one) => one.id))].slice(0, 4);
  test(`the own soft spots of ${globe}`, async ({ game }) => {
    test.setTimeout(240_000);
    await game.open({ age: 'kid' });
    // straight into the album: a note for each of them would lie on the pictures
    await game.do((g, ids) => {
      const { player } = g.stores.game.getState();
      const known = { seen: 1, purified: 1, prismatic: 0, firstAt: g.services.clock.now() };
      const album = { ...player.album, ...Object.fromEntries(ids.map((id) => [id, known])) };
      g.stores.game.setState({ player: { ...player, album } });
    }, chosen);
    for (const id of chosen) {
      await game.do((g, species) => {
        g.nav.reset('album');
        g.nav.push('species', { id: species });
      }, id);
      await game.at('species');
      // the page of the one before is still on its way out
      const spot = game.page.getByTestId('own-spot');
      await expect(spot).toHaveCount(1);
      await expect(spot).toBeVisible();
      await spot.scrollIntoViewIfNeeded();
      await game.picture(`${globe}-${id}`, { also: ['small'] });
    }
  });
}
