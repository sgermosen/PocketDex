/** Spanish words are longer than English ones, and most Brumigos have a Spanish name. On the smallest phone every one of them has to be there from the first to the last letter. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

/** Everybody is a friend, and nobody has to press itself in any more. */
const everybody = async (game: Game): Promise<void> => {
  await game.do((g) => {
    g.stores.device.getState().change({ locale: 'es' });
    g.run({ type: 'flag', key: 'ui:album', value: g.services.clock.now() });
    g.stores.game.setState(({ player, content }) => ({
      player: {
        ...player,
        album: Object.fromEntries(
          content.species.map(({ id }) => [id, { seen: 1, purified: 1, prismatic: 0, firstAt: 1, talked: true }]),
        ),
      },
    }));
  });
};

/** The names on the page on top that are longer than their place. */
const cut = (game: Game) =>
  game.page.locator('[data-testid^="sticker-"]').evaluateAll((places) => {
    const names = places.flatMap((place) => {
      const box = place.getBoundingClientRect();
      const name = [...place.querySelectorAll<HTMLElement>('[dir]')].at(-1);
      return name?.textContent && box.width > 0 && box.right > 0 && box.left < innerWidth ? [name] : [];
    });
    return {
      seen: names.map((name) => name.textContent!),
      cut: names.filter((name) => name.scrollWidth > name.clientWidth).map((name) => name.textContent!),
    };
  });

test('no name in the album is cut, on the smallest phone', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', size: 'small' });
  await everybody(game);
  const chapters = await game.do((g) => [...new Set(g.stores.game.getState().content.species.map((s) => s.realm))]);
  const seen = new Set<string>();
  const wrong = new Set<string>();
  for (const realm of chapters) {
    await game.do((g, id) => g.nav.reset('album', { realm: id }), realm);
    await expect(game.text(/^Página 1 de/)).toBeVisible();
    for (let page = 1; ; page++) {
      await expect(game.text(new RegExp(`^Página ${page} de`))).toBeVisible();
      await game.page.waitForTimeout(500);
      const found = await cut(game);
      for (const name of found.seen) seen.add(name);
      for (const name of found.cut) wrong.add(name);
      if (page === 2 || (realm === 'festival' && page === 1))
        await game.page.screenshot({ path: `.shots/spanish/${realm}-${page}.small.es.png` });
      const [, last] = (await game.text(/^Página \d+ de \d+/).textContent())!.match(/de (\d+)/)!;
      if (page >= Number(last)) break;
      await game.tap('Página siguiente');
    }
  }
  expect([...wrong]).toEqual([]);
  expect(seen.size).toBe(await game.do((g) => g.stores.game.getState().content.species.length));
});

test('the longest names have room on their own page', async ({ game }) => {
  await game.open({ age: 'kid' });
  await everybody(game);
  const longest = await game.do((g) =>
    [...g.stores.game.getState().content.species]
      .sort((a, b) => b.name.length - a.name.length)
      .slice(0, 3)
      .map(({ id }) => id),
  );
  for (const [i, id] of longest.entries()) {
    await game.do((g, species) => g.nav.push('species', { id: species }), id);
    await game.at('species');
    await game.picture(`long-name-${i + 1}`, { also: ['small'], languages: ['es'] });
  }
});

test('a well that fills up says when, also at one o’clock', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-30T12:58' });
  await game.do(async (g) => {
    g.stores.device.getState().change({ locale: 'es' });
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.well();
  });
  await game.tap('Abrir el pozo');
  await expect(game.text('¡Mira lo que salió!')).toBeVisible();
  await expect(game.text(/Próximo deseo: 13:\d\d/)).toBeVisible({ timeout: 30_000 });
  await game.picture('well-rests', { also: ['small'], languages: ['es'] });
});

test('every shelf of the stall has its whole word', async ({ game }) => {
  await game.open({ age: 'kid', at: '2026-05-30T15:00' });
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.do((g) => g.nav.push('shop'));
  await expect(game.control('Merienda')).toBeVisible();
  await game.picture('shelves', { also: ['small'], languages: ['es'] });
});
