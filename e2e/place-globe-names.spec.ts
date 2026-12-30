/**
 * The names of the streets on the map on which a grown-up places the globe. The map is only a picture, so these tests compare pictures: the same
 * place with names, without them, and with names that nobody can draw.
 */
import type { AtlasPack } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { urls } from './support/ports.mjs';

type Names = NonNullable<AtlasPack['names']>;
const at = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true }).first();

async function streetsAreThere(game: Game): Promise<void> {
  await expect(at(game, 'place-credit')).toBeVisible();
  await expect(at(game, 'place-streets')).toHaveCount(0);
  await game.settled();
}
/** Looks at a town. Nothing is placed, so every time the squares come from the server again. */
async function lookAt(game: Game, typed: string, town: RegExp): Promise<void> {
  await game.do((g) => {
    g.parent(true);
    g.nav.push('placeGlobe');
  });
  await game.at('placeGlobe');
  await at(game, 'place-town').click();
  await at(game, 'place-typed').fill(typed);
  await game.tap(town);
  await streetsAreThere(game);
}
/** From now on the squares say what `change` makes of their names. */
async function renamed(game: Game, change: (names: Names) => Names | undefined): Promise<void> {
  await game.page.unroute('**/v1/atlas/12/**');
  await game.page.route('**/v1/atlas/12/**', async (route) => {
    const response = await route.fetch();
    const pack = (await response.json()) as AtlasPack;
    await route.fulfill({ response, json: { ...pack, names: change(pack.names ?? []) } });
  });
}
async function mapPicture(game: Game): Promise<string> {
  return `data:image/png;base64,${(await at(game, 'place-map').screenshot()).toString('base64')}`;
}
/** How many of a thousand points have clearly another colour. */
const changed = (game: Game, one: string, other: string): Promise<number> =>
  game.page.evaluate(
    async (pictures) => {
      const [first, second] = await Promise.all(
        pictures.map(async (url) => {
          const picture = new Image();
          picture.src = url;
          await picture.decode();
          const sheet = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!;
          sheet.drawImage(picture, 0, 0);
          return sheet.getImageData(0, 0, picture.width, picture.height).data;
        }),
      );
      let points = 0;
      for (let i = 0; i < first!.length; i += 4)
        if ([0, 1, 2].some((k) => Math.abs(first![i + k]! - second![i + k]!) > 40)) points++;
      return (points * 4_000) / first!.length;
    },
    [one, other],
  );

test('streets have names on every size of the map, and no name leaves the page', async ({ game }) => {
  await game.open();
  const names = new Set<string>();
  const told: string[] = [];
  game.page.on('response', async (response) => {
    if (!response.url().startsWith(`${urls.api}/v1/atlas/`)) return;
    for (const { t } of ((await response.json()) as AtlasPack).names ?? []) names.add(t);
  });
  game.page.on('request', (request) => told.push(`${request.url()} ${request.postData() ?? ''}`));
  game.page.on('console', (message) => told.push(message.text()));

  await lookAt(game, 'madrid', /^Madrid\. Spain/);
  await game.picture('neighbourhood', { also: ['small', 'tablet'] });
  const bead = at(game, 'place-size');
  const { width, height } = (await bead.boundingBox())!;
  await bead.click({ position: { x: 20, y: height / 2 } });
  await streetsAreThere(game);
  await game.picture('streets', { also: ['small', 'tablet'], languages: ['en'] });
  await bead.click({ position: { x: width - 20, y: height / 2 } });
  await streetsAreThere(game);
  await game.picture('town', { also: ['small', 'tablet'], languages: ['en'] });

  // back at a neighbourhood, with the letters of somebody without glasses
  await bead.click({ position: { x: 19 + (width - 38) / 3, y: height / 2 } });
  await game.do((g) => g.letters(1.5));
  await streetsAreThere(game);
  await game.picture('large-letters', { languages: ['es'] });
  // a finger has moved the words of the page away: this is what somebody in a hurry reads
  const map = (await at(game, 'place-map').boundingBox())!;
  await game.page.mouse.move(map.x + map.width * 0.3, map.y + map.height * 0.3);
  await game.page.mouse.down();
  await game.page.mouse.move(map.x + map.width * 0.3 - 60, map.y + map.height * 0.3 - 40, { steps: 6 });
  await game.page.mouse.up();
  await streetsAreThere(game);
  await game.picture('large-letters-moved', { also: ['small', 'tablet'], languages: ['en'] });
  await game.do((g) => g.letters(1));
  await streetsAreThere(game);
  await game.picture('moved', { also: ['small', 'tablet'], languages: ['en'] });

  expect(names.size).toBeGreaterThan(100);
  await at(game, 'place-it').click();
  await expect(at(game, 'place-go')).toBeVisible();
  const page = await game.page.evaluate(() => document.documentElement.outerHTML);
  const state = JSON.stringify(await game.state());
  for (const name of names)
    for (const text of [page, state, ...told])
      if (text.includes(name)) expect.soft(name).toBe('nowhere but on the map');
});

test('names that nobody can draw are left out, and the map is the one that it was without them', async ({ game }) => {
  await game.open();
  const look = async (): Promise<string> => {
    await lookAt(game, 'madrid', /^Madrid\. Spain/);
    const picture = await mapPicture(game);
    await game.do((g) => g.nav.reset('globe'));
    await game.at('globe');
    return picture;
  };
  const named = await look();
  await renamed(game, () => undefined);
  const bare = await look();
  // so many points of the map are letters
  expect(await changed(game, named, bare)).toBeGreaterThan(8);

  const STRANGE = [
    'Οδός Ερμού',
    'شارع النيل',
    '中央通り',
    '🐸🐸🐸',
    '',
    'Two\nLines',
    '\u202eBackwards',
    'x'.repeat(100_000),
  ];
  await renamed(game, (names) =>
    names.map((name, i) => ({ ...name, t: STRANGE[i % 7]! })).concat({ ...names[0]!, t: STRANGE[7]! }),
  );
  expect(await changed(game, bare, await look())).toBeLessThan(0.5);

  // the letters of most of Europe are there
  await renamed(game, (names) =>
    names.map((name, i) => ({ ...name, t: ['Łódź 7', 'Peña', 'Größe', 'Žižka', 'Çeşme', 'Ștefan', 'Витоша'][i % 7]! })),
  );
  await lookAt(game, 'madrid', /^Madrid\. Spain/);
  await game.picture('europe', { languages: ['en'] });
  expect(await changed(game, bare, await mapPicture(game))).toBeGreaterThan(5);
});
