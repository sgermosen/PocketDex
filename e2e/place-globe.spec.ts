/**
 * A grown-up puts the globe over the own streets. What this screen promises is played here as well: the place stays on the phone, and everybody
 * gets to the end, without a permission, without a camera and without a network.
 */
import type { LatLng } from '@game/core';
import { BALANCE, project } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { encodeShare, flavourOf } from '@game/globe';
import { front } from './support/everybody.ts';
import { complaints, THUMB, torn, unreachable } from './support/friendly.ts';
import type { Game, PictureOptions } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { urls } from './support/ports.mjs';

const at = (game: Game, id: string) => game.page.getByTestId(id).filter({ visible: true }).first();
const globeOf = (game: Game): Promise<PlacedGlobe | null> => game.do((g) => g.stores.device.getState().globe);
const metresBetween = (a: LatLng, b: LatLng): number => {
  const { x, y } = project(a, b);
  return Math.hypot(x, y);
};

async function enter(game: Game): Promise<void> {
  await game.do((g) => {
    g.parent(true);
    g.nav.push('placeGlobe');
  });
  await game.at('placeGlobe');
}
/** Every street of the window has come and is painted. */
async function streetsAreThere(game: Game): Promise<void> {
  await expect(at(game, 'place-credit')).toBeVisible();
  await expect(at(game, 'place-streets')).toHaveCount(0);
  await game.settled();
}
async function chooseTown(game: Game, typed: string, name: string | RegExp): Promise<void> {
  await at(game, 'place-town').click();
  await at(game, 'place-typed').fill(typed);
  await game.tap(name);
}
/** One finger pushes the map by so many points. */
async function push(game: Game, dx: number, dy: number): Promise<void> {
  const box = (await at(game, 'place-map').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const { mouse } = game.page;
  await mouse.move(x, y - 5);
  await mouse.down();
  // the first few points only tell that it is a push, and the map stays where it is
  await mouse.move(x, y);
  for (let i = 1; i <= 8; i++) await mouse.move(x + (dx * i) / 8, y + (dy * i) / 8);
  await mouse.up();
}
/** The phone shows another app, for example its settings, and then the game again. */
const lookAway = (game: Game, away: boolean): Promise<void> =>
  game.page.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: hidden ? 'hidden' : 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  }, away);
/** What the phone was told about its window: true = nobody can take a picture of it. */
const curtain = (game: Game): Promise<boolean[]> => game.do((g) => g.diary().hidden);
/** How many metres a point of the map is wide: the glass is as wide as the globe. */
async function metresPerPoint(game: Game, radiusM: number): Promise<number> {
  const { width } = (await at(game, 'place-glass').boundingBox())!;
  return (2 * radiusM) / width;
}
/** A quick finger, or a hand that trembles. The second touch was meant for what was there before. */
async function touchTwice(game: Game, id: string): Promise<void> {
  const button = at(game, id);
  const { x, y, width, height } = (await button.boundingBox())!;
  await button.click();
  await game.page.waitForTimeout(120);
  await game.page.mouse.click(x + width / 2, y + height / 2);
}
/** Two touches on the way back, and the second one comes before the page of the first is there: a busy phone can do that. */
const goBackTwice = (game: Game): Promise<void> =>
  game.do(async (g) => {
    g.nav.back();
    for (let i = 0; i < 6; i++) await Promise.resolve();
    g.nav.back();
  });
/** A corner of the map without the glass and without an arrow. The map is only a picture: nothing else tells what it shows. */
async function corner(game: Game): Promise<string> {
  const { x, y } = (await at(game, 'place-map').boundingBox())!;
  const picture = await game.page.screenshot({ clip: { x: x + 4, y: y + 4, width: 110, height: 54 } });
  return `data:image/png;base64,${picture.toString('base64')}`;
}
/** How far the colours of two such corners are from each other: 0 = the same one, 255 = black and white. */
const difference = (game: Game, one: string, other: string): Promise<number> =>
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
      return first!.reduce((sum, value, i) => sum + Math.abs(value - second![i]!), 0) / first!.length;
    },
    [one, other],
  );
/** The same streets at the same place, and as sharp. A busy machine takes a while to paint them. */
const showsAgain = (game: Game, before: string): Promise<void> =>
  expect.poll(async () => difference(game, before, await corner(game))).toBeLessThan(5);
async function place(game: Game): Promise<PlacedGlobe> {
  await touchTwice(game, 'place-it');
  await expect(at(game, 'place-go')).toBeVisible();
  await expect(game.text('Your globe stands.')).toBeVisible();
  return (await globeOf(game))!;
}

/** A question stays in the language in which it was asked, so for a picture it is asked in both of them. The English one is left open. */
async function question(
  game: Game,
  name: string,
  ask: () => Promise<void>,
  also: PictureOptions['also'] = ['small'],
): Promise<void> {
  for (const locale of ['es', 'en'] as const) {
    await game.do((g, to) => g.stores.device.getState().change({ locale: to }), locale);
    await ask();
    await expect(at(game, 'dialog-yes')).toBeVisible();
    await game.picture(name, { languages: [locale], also });
    if (locale === 'en') return;
    const no = at(game, 'dialog-no');
    await ((await no.count()) ? no : at(game, 'dialog-yes')).click();
    await expect(at(game, 'dialog-yes')).toHaveCount(0);
  }
}

/**
 * No arrow lies on the words at the line of a child: with the longest of all names, on the smallest phone, also when its letters are a little
 * larger. Large ones would cover the glass, they stand below the map.
 */
async function wordsAreFree(game: Game): Promise<void> {
  const box = async (id: string) => (await at(game, id).boundingBox())!;
  const before = game.page.viewportSize()!;
  await game.page.setViewportSize(SIZES.small);
  await game.do((g) => {
    g.run({ type: 'profile.update', patch: { nickname: 'Lucky Mushroom' } });
    g.stores.device.getState().change({ locale: 'es' });
  });
  await expect(at(game, 'place-own')).toHaveText('Champiñón con Suerte: hasta 400 m');
  for (const letters of [1, 1.2]) {
    await game.do((g, times) => g.letters(times), letters);
    await game.settled(300);
    const words = await box('place-own');
    expect(words.y + words.height).toBeLessThanOrEqual((await box('place-south')).y);
  }
  await game.do((g) => g.letters(2));
  await game.settled(300);
  const map = await box('place-map');
  expect((await box('place-own')).y).toBeGreaterThan(map.y + map.height);
  await game.do((g) => {
    g.letters(1);
    g.stores.device.getState().change({ locale: 'en' });
  });
  await game.page.setViewportSize(before);
  await game.settled(300);
}

/** Everything that this phone sends from now on. */
function listen({ page }: Game) {
  const sent: Array<{ what: string; url: string; body: string | null; headers: Record<string, string> }> = [];
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith('blob:') || url.startsWith('data:')) return;
    sent.push({ what: `${request.method()} ${url}`, url, body: request.postData(), headers: request.headers() });
  });
  page.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) =>
      sent.push({ what: `SOCKET ${socket.url()}`, url: socket.url(), body: String(payload), headers: {} }),
    ),
  );
  return sent;
}

test('the phone looks once where it is, and only the numbers of large squares leave it', async ({ game }) => {
  await game.open();
  await enter(game);
  await expect(game.text('The place stays on this phone. We never get to know it.')).toBeVisible();
  await game.picture('first', { also: ['small', 'tablet'] });
  await question(game, 'leaves', () => at(game, 'place-leaves').click());
  await expect(game.text(/large squares of the map/)).toBeVisible();
  await at(game, 'dialog-yes').click();

  const sent = listen(game);
  await game.do((g) => {
    g.permit('location', 'unasked', 'granted');
    const { location } = g.services;
    const { once, watch } = location;
    const looks = { once: 0, watch: 0 };
    Object.assign(globalThis, { looks });
    location.once = () => {
      looks.once++;
      return once();
    };
    location.watch = (onFix) => {
      looks.watch++;
      return watch(onFix);
    };
  });
  await touchTwice(game, 'place-here');
  // first the reason, then the question of the phone
  await expect(game.text('This phone looks once where it is, and then not again.')).toBeVisible();
  await game.picture('here', { also: ['small', 'tablet'] });
  expect(await game.do((g) => g.diary().asked)).toEqual([]);
  await at(game, 'place-look').click();
  await streetsAreThere(game);
  await game.picture('map', { also: ['small', 'tablet'] });

  // a finger pulls the map to the left and down: the middle goes east and north
  const home = await game.do((g) => g.services.location.once());
  const { defaultGlobeM } = BALANCE.reach;
  const metres = await metresPerPoint(game, defaultGlobeM);
  await push(game, -80, 40);
  await streetsAreThere(game);
  const globe = await place(game);
  const { x, y } = project(home!, globe.center);
  expect(Math.abs(x - 80 * metres)).toBeLessThan(5 * metres);
  expect(Math.abs(y - 40 * metres)).toBeLessThan(5 * metres);
  expect(globe.radiusM).toBe(defaultGlobeM);
  await expect(game.text('Now your own streets are waiting.')).toBeVisible();
  await game.picture('stands', { also: ['small', 'tablet'] });
  // the second look was the one of this test
  expect(await game.page.evaluate(() => (globalThis as unknown as { looks: object }).looks)).toEqual({
    once: 2,
    watch: 0,
  });

  expect(sent.length).toBeGreaterThan(0);
  const secrets = [globe.salt, ...[home!, globe.center].flatMap(({ lat, lng }) => [lat, lng]).map((n) => n.toFixed(3))];
  for (const { what, url, body, headers } of sent) {
    // the page itself is the app, which lies on a phone: its files are not asked for there
    if (!url.startsWith(urls.app)) {
      expect(what).toMatch(new RegExp(`^GET ${urls.api}/v1/atlas/12/\\d+/\\d+$`));
      expect(body).toBeNull();
      expect(Object.keys(headers)).not.toContain('authorization');
    }
    for (const secret of secrets) expect(`${what} ${body} ${JSON.stringify(headers)}`).not.toContain(secret);
  }

  await at(game, 'place-go').click();
  await game.at('globe');
  const { map } = (await game.state()).world;
  expect(map?.roads).toBeGreaterThan(20);
  expect(map?.radiusM).toBe(defaultGlobeM);
});

test('whoever says no finds the town in a list that lies in the phone', async ({ game }) => {
  await game.open();
  await enter(game);
  // a first "no" on Android: the phone would ask once more, so nobody has to go to its settings
  await game.do((g) => g.permit('location', 'unasked', 'unasked'));
  await at(game, 'place-here').click();
  await at(game, 'place-look').click();
  await expect(game.text('No problem')).toBeVisible();
  await expect(at(game, 'place-settings')).toHaveCount(0);
  await goBackTwice(game);
  await expect(at(game, 'place-first')).toBeVisible();

  await game.do((g) => g.permit('location', 'unasked', 'denied'));
  await at(game, 'place-here').click();
  await at(game, 'place-look').click();
  await expect(game.text('No problem')).toBeVisible();
  await expect(at(game, 'place-settings')).toBeVisible();
  await game.picture('denied', { also: ['small', 'tablet'] });

  const sent = listen(game);
  await at(game, 'place-typed').fill('san jose');
  // the same name in many countries, and more than once in some of them
  await expect(game.control(/^San José\. Costa Rica$/)).toBeVisible();
  await expect(game.control(/^San José?\. .+, near .+/).first()).toBeVisible();
  await game.picture('towns', { also: ['small', 'tablet'] });
  await at(game, 'place-typed').fill('qqqqq');
  await expect(game.text('It is not in our list')).toBeVisible();
  await game.picture('no-town', { also: ['small'] });
  expect(sent.filter(({ url }) => !url.startsWith(urls.app))).toEqual([]);
  expect(JSON.stringify(sent)).not.toMatch(/jos|qqq/i);

  await at(game, 'place-typed').fill('santo domingo');
  await game.tap(/^Santo Domingo\. Dominican Republic/);
  await streetsAreThere(game);
  const { center } = await place(game);
  expect(metresBetween(center, { lat: 18.47, lng: -69.89 })).toBeLessThan(10_000);

  // from the settings of the phone back into the app: now it may look
  await game.do((g) => g.nav.back());
  await enter(game);
  await at(game, 'place-elsewhere').click();
  await at(game, 'place-here').click();
  await expect(game.text('No problem')).toBeVisible();
  await at(game, 'place-settings').click();
  expect(await game.do((g) => g.diary().opened)).toEqual(['settings']);
  await lookAway(game, true);
  await game.do((g) => g.permit('location', 'granted'));
  await lookAway(game, false);
  await expect(at(game, 'place-map')).toBeVisible();
});

test('a phone that does not know where it is asks for the town, and one that cannot know it does not offer to look', async ({
  game,
}) => {
  await game.open();
  await enter(game);
  await game.do((g) => {
    g.services.location.once = () =>
      new Promise((done) => Object.assign(globalThis, { nothingFound: () => done(null) }));
  });
  await at(game, 'place-here').click();
  await expect(game.text('It is quicker by a window or outside.')).toBeVisible();
  await game.picture('looking', { also: ['small'] });
  await game.page.evaluate(() => (globalThis as unknown as { nothingFound(): void }).nothingFound());
  await expect(game.text('Not this time')).toBeVisible();
  await expect(at(game, 'place-settings')).toHaveCount(0);
  await game.picture('lost', { also: ['small'] });
  // the way back does not lead into the same dead end
  await game.do((g) => g.nav.back());
  await expect(at(game, 'place-first')).toBeVisible();

  // one that is further north than every map gets a globe that the game can make: at the edge
  await game.do((g) => {
    g.services.location.once = () => Promise.resolve({ lat: 89.9, lng: 20 });
  });
  await at(game, 'place-here').click();
  await at(game, 'place-it').click();
  await expect(at(game, 'place-go')).toBeVisible();
  expect((await game.do((g) => g.stores.device.getState().globe))?.center).toEqual({ lat: 85, lng: 20 });
  await game.do(async (g) => {
    await g.stores.device.getState().removeGlobe();
    g.nav.back();
  });
  await enter(game);

  // a phone that cannot even ask
  await game.do((g) => {
    g.permit('location', 'unasked');
    g.services.location.request = () => Promise.reject(new Error('No answer'));
  });
  await at(game, 'place-here').click();
  await at(game, 'place-look').click();
  await expect(game.text('Not this time')).toBeVisible();
  await game.do((g) => g.nav.back());

  await game.do((g) => {
    g.nav.back();
    Object.assign(g.services.location, { supported: false });
  });
  await enter(game);
  await expect(at(game, 'place-town')).toBeVisible();
  await expect(at(game, 'place-here')).toHaveCount(0);
  await game.picture('no-position', { also: ['small'] });
});

test('the size is said in minutes, and moves with the bead and with two fingers', async ({ game }) => {
  await game.open();
  await enter(game);
  await chooseTown(game, 'madrid', /^Madrid\. Spain/);
  await streetsAreThere(game);
  await expect(at(game, 'place-reach')).toHaveText('800 m, about 16 minutes to the edge');

  const bead = at(game, 'place-size');
  const { x: left, y: top, width, height } = (await bead.boundingBox())!;
  // there and back again before the streets of the large globe are painted: they must not be laid down when nobody wants them any more
  const sharp = await corner(game);
  await game.page.mouse.click(left + width - 20, top + height / 2);
  await game.page.mouse.click(left + 19 + (width - 38) / 3, top + height / 2);
  await expect(at(game, 'place-reach')).toHaveText('800 m, about 16 minutes to the edge');
  await game.settled(2_000);
  await showsAgain(game, sharp);

  await bead.click({ position: { x: width - 20, y: height / 2 } });
  await expect(at(game, 'place-reach')).toHaveText('2 km, about 40 minutes to the edge');
  await streetsAreThere(game);
  await game.picture('large', { also: ['small', 'tablet'] });
  await bead.click({ position: { x: 20, y: height / 2 } });
  await expect(at(game, 'place-reach')).toHaveText('200 m, about 4 minutes to the edge');
  await streetsAreThere(game);
  await game.picture('tiny', { languages: ['en'] });
  // whoever does not catch the bead touches its signs
  await at(game, 'place-size-more').click();
  await at(game, 'place-size-more').click();
  await expect(at(game, 'place-reach')).toHaveText('300 m, about 6 minutes to the edge');
  for (let i = 0; i < 3; i++) await at(game, 'place-size-less').click();
  await expect(at(game, 'place-reach')).toHaveText('200 m, about 4 minutes to the edge');

  // two fingers draw together: more streets, a larger globe
  const box = (await at(game, 'place-map').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  // as a hand does it: from corner to corner
  const fingers = (apart: number) => [
    { x: x - apart, y: y + apart, id: 0 },
    { x: x + apart, y: y - apart, id: 1 },
  ];
  const hand = await game.page.context().newCDPSession(game.page);
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(100).slice(0, 1) });
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: fingers(100) });
  for (let apart = 96; apart >= 32; apart -= 4) {
    await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: fingers(apart) });
    await game.page.waitForTimeout(16);
  }
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await hand.detach();
  const { radiusM } = await place(game);
  // three times as many streets, less what the fingers need until it is clear that they mean it
  expect(radiusM).toBeGreaterThan(300);
  expect(radiusM).toBeLessThanOrEqual(600);
});

test('nothing moves the globe by accident: not the words on the map, and no finger while it is put down', async ({
  game,
}) => {
  await game.open({ size: 'small' });
  await game.do((g) => g.place());
  await enter(game);
  await streetsAreThere(game);
  // on a low phone the words lie on the map, just where the arrow to the south stands
  const words = (await at(game, 'place-say').boundingBox())!;
  await expect(at(game, 'place-north')).toBeVisible();
  await expect(at(game, 'place-south')).toHaveCount(0);
  await game.page.mouse.click(words.x + words.width / 2, words.y + words.height / 2);
  await expect(at(game, 'place-say')).toHaveCount(0);
  await expect(at(game, 'place-south')).toBeVisible();
  await game.settled();
  await expect(at(game, 'place-it')).toHaveCount(0);

  await game.page.setViewportSize(SIZES.phone);
  const { center, radiusM } = (await globeOf(game))!;
  /** It stands where the map was at rest, and that is also what the page shows. */
  const standsAt = async (east: number, north: number): Promise<void> => {
    await expect(at(game, 'place-go')).toBeVisible();
    await game.settled(1_000);
    const { x, y } = project(center, (await globeOf(game))!.center);
    expect([Math.round(x), Math.round(y)]).toEqual([east, north]);
    const shown = await corner(game);
    await game.do((g) => g.nav.back());
    await enter(game);
    await streetsAreThere(game);
    await showsAgain(game, shown);
  };
  const step = radiusM / 4;

  // one finger holds the map and pushes it, another one puts the globe down
  await at(game, 'place-north').click();
  await streetsAreThere(game);
  const map = (await at(game, 'place-map').boundingBox())!;
  const hand = await game.page.context().newCDPSession(game.page);
  const finger = (way: number) => [{ x: map.x + map.width / 2 + way, y: map.y + map.height / 2 + way, id: 0 }];
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: finger(0) });
  for (let way = 6; way <= 60; way += 6)
    await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(way) });
  await at(game, 'place-it').press('Enter');
  await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: finger(70) });
  await expect(at(game, 'place-go')).toBeVisible();
  await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await hand.detach();
  await standsAt(0, step);

  // a phone that takes its time to write the place down
  await game.do((g) => {
    const { secure } = g.services;
    const { set } = secure;
    secure.set = async (key, value) => {
      secure.set = set;
      await new Promise<void>((done) => Object.assign(globalThis, { writes: done }));
      return set.call(secure, key, value);
    };
  });
  await at(game, 'place-west').click();
  await streetsAreThere(game);
  await at(game, 'place-it').click();
  await expect(at(game, 'place-north')).toHaveCount(0);
  await push(game, 70, 50);
  const bead = (await at(game, 'place-size').boundingBox())!;
  await game.page.mouse.click(bead.x + bead.width - 20, bead.y + bead.height / 2);
  await game.page.evaluate(() => (globalThis as unknown as { writes(): void }).writes());
  await standsAt(-step, step);
  expect((await globeOf(game))!.radiusM).toBe(radiusM);
});

test('with the largest letters on the smallest phone every page can be read and used', async ({ game }) => {
  await game.open({ size: 'small', letters: 2, age: 'little' });
  // the longer words of both languages
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  const wrong: string[] = [];
  const look = async (page: string): Promise<void> => {
    await game.settled(300);
    const layer = front(game);
    const found = [...(await complaints(game.page, THUMB)), ...(await torn(layer)), ...(await unreachable(layer))];
    wrong.push(...found.map((what) => `${page}: ${what}`));
  };
  await enter(game);
  await look('first');
  await at(game, 'place-leaves').click();
  await expect(at(game, 'dialog-yes')).toBeVisible();
  await look('what is sent');
  await at(game, 'dialog-yes').click();
  await game.do((g) => g.permit('location', 'unasked', 'denied'));
  await at(game, 'place-here').click();
  await look('here');
  await at(game, 'place-look').click();
  await at(game, 'place-typed').fill('san jose');
  await look('towns');
  await game.tap(/^San José\. Costa Rica$/);
  await streetsAreThere(game);
  await look('map');
  await at(game, 'place-it').click();
  await expect(at(game, 'place-go')).toBeVisible();
  await look('stands');
  await at(game, 'place-show').click();
  await look('code');
  await game.picture('code-large', { languages: ['es'] });
  await lookAway(game, true);
  await lookAway(game, false);
  await expect(at(game, 'place-again')).toBeVisible();
  await look('covered');
  await game.picture('covered-large', { languages: ['es'] });
  await game.do((g) => g.nav.back());
  await game.do((g) => g.nav.back());

  await enter(game);
  await streetsAreThere(game);
  await look('again');
  await at(game, 'place-north').click();
  await expect(at(game, 'place-leave')).toBeVisible();
  await look('moved');
  await at(game, 'place-leave').click();
  await at(game, 'place-copy').click();
  await look('scan');
  expect(wrong).toEqual([]);
});

test('without a network the globe stands in a meadow, and the streets come by themselves', async ({ game }) => {
  await game.open();
  await game.do((g) => g.offline(true));
  await enter(game);
  await chooseTown(game, 'lima', /^Lima\. Peru/);
  await expect(at(game, 'place-streets')).toHaveText(
    'The streets are not here yet. You can place the globe all the same.',
  );
  await game.picture('offline', { also: ['small', 'tablet'] });
  await place(game);
  await expect(at(game, 'place-say')).toHaveText(
    'The streets come as soon as there is a connection. Until then it is a meadow.',
  );
  await game.picture('meadow', { also: ['small', 'tablet'] });
  expect((await game.state()).world.map?.attribution).toBe('');

  await game.do((g) => g.offline(false));
  await expect(at(game, 'place-say')).toHaveText('Now your own streets are waiting.');
  await expect.poll(async () => (await game.state()).world.map?.attribution).not.toBe('');
});

test('where nobody has made a map yet the page says so, and asks only once', async ({ game }) => {
  await game.open();
  const asked: string[] = [];
  await game.page.route('**/v1/atlas/12/**', async (route) => {
    asked.push(route.request().url());
    await route.fulfill({
      status: 404,
      headers: { 'access-control-allow-origin': '*' },
      json: { error: 'notFound', message: 'Not found' },
    });
  });
  await enter(game);
  await chooseTown(game, 'nuuk', /^Nuuk/);
  await expect(at(game, 'place-streets')).toContainText('We have no map of this place yet.');
  await game.picture('no-map', { also: ['small', 'tablet'] });
  await push(game, 6, 6);
  await push(game, -6, -6);
  await game.settled(1_500);
  expect(new Set(asked).size).toBe(asked.length);
  await place(game);
  await expect(at(game, 'place-say')).toHaveText('We have no map of this place yet. Until then it is a meadow.');
  await game.picture('no-map-stands', { also: ['small'] });
});

test('a second phone reads the same globe from a code, and the code covers itself', async ({ game, anotherPhone }) => {
  await game.open();
  await game.do((g) => g.place(600));
  await enter(game);
  // with a globe the map comes first
  await expect(at(game, 'place-say')).toHaveText('Here it stands. Move the map if it should stand somewhere else.');
  await streetsAreThere(game);
  await game.picture('again', { also: ['small', 'tablet'] });
  // a phone that takes its time to hide the window: until then there is no code in it
  await game.do(({ services: { device } }) => {
    const { hidden } = device;
    device.hidden = (on) =>
      new Promise((done) => {
        const hide = (): void => {
          device.hidden = hidden;
          done(hidden(on));
        };
        Object.assign(globalThis, { hide });
      });
  });
  await at(game, 'place-show').click();
  const careful = game.text(/This code knows where your globe is\./);
  await expect(careful).toBeVisible();
  const code = game.page.getByRole('img', { name: 'Code with the place of your globe' });
  await game.settled(300);
  await expect(code).toHaveCount(0);
  await expect(at(game, 'place-again')).toHaveCount(0);
  await game.page.evaluate(() => (globalThis as unknown as { hide(): void }).hide());
  await expect(code).toBeVisible();
  await game.picture('code', { also: ['small', 'tablet'] });
  // from before the code is there until after it has gone nobody can take a picture of the window
  expect(await curtain(game)).toEqual([true]);
  await lookAway(game, true);
  await expect(code).toHaveCount(0);
  // a phone draws nothing while another app is in front: in its window the code is still there
  await game.settled(300);
  expect(await curtain(game)).toEqual([true]);
  await lookAway(game, false);
  await expect(code).toHaveCount(0);
  await expect.poll(() => curtain(game)).toEqual([true, false]);
  await game.picture('covered', { also: ['small'] });
  const before = (await careful.boundingBox())!.y;
  await at(game, 'place-again').click();
  await expect(code).toBeVisible();
  // covered or not, nothing around it has jumped. A browser cuts half a point off a border
  expect(Math.abs((await careful.boundingBox())!.y - before)).toBeLessThan(1);
  expect(await curtain(game)).toEqual([true, false, true]);
  // whoever opens the page and is gone in the same moment finds it covered
  await game.do((g) => g.nav.back());
  await expect(at(game, 'place-show')).toBeVisible();
  await expect.poll(() => curtain(game)).toEqual([true, false, true, false]);
  await game.settled(500);
  await at(game, 'place-show').evaluate((button) => {
    const leave = (): void => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    (button as HTMLElement).click();
    leave();
  });
  await lookAway(game, false);
  await expect(at(game, 'place-again')).toBeVisible();
  await expect(code).toHaveCount(0);
  await at(game, 'place-again').click();
  await expect(code).toBeVisible();
  const told = await curtain(game);
  expect(told.at(-1)).toBe(true);
  // the page is closed with the code on it, and every other one can be photographed
  await game.do((g) => g.nav.back());
  await expect(at(game, 'place-show')).toBeVisible();
  await expect.poll(() => curtain(game)).toEqual([...told, false]);
  const first = (await globeOf(game))!;

  const second = await anotherPhone({ age: 'kid' });
  await enter(second);
  await at(second, 'place-copy').click();
  await second.picture('scan', { also: ['small', 'tablet'] });
  expect(await second.do((g) => g.scan('https://example.com/not-a-globe'))).toBe(true);
  await expect(second.text('This is not a globe.')).toBeVisible();
  await second.picture('not-a-globe', { languages: ['es'] });
  await question(second, 'same-globe', async () => {
    // a camera tells the same code only once, unless it has seen something else in between
    await second.do((g) => g.scan('https://example.com/not-a-globe'));
    await second.do((g, text) => g.scan(text), encodeShare(first));
  });
  await expect(second.text('Put the same globe on this phone?')).toBeVisible();
  await at(second, 'dialog-yes').click();
  await expect(at(second, 'place-go')).toBeVisible();
  const copy = (await globeOf(second))!;
  expect(copy).toMatchObject({ radiusM: 600, salt: first.salt });
  expect(metresBetween(copy.center, first.center)).toBeLessThan(0.1);
  // the same streets, and the same places in them
  await expect.poll(async () => (await second.state()).world.map).toEqual((await game.state()).world.map);
});

test('"Not now" is an answer, also when the camera still points at the code', async ({ game }) => {
  await game.open();
  await game.do((g) => g.permit('camera', 'granted'));
  await enter(game);
  await at(game, 'place-copy').click();
  await expect(game.page.getByTestId('code-scanner')).toBeVisible();
  // a real camera sees the same picture several times in a second, whatever lies above it
  const globe = encodeShare({ center: { lat: 12.3, lng: -45.6 }, radiusM: 600, salt: 'AAECAwQFBgcICQoLDA0ODw' });
  await game.page.evaluate((text) => {
    const w = window as unknown as { __game: { scan(text: string, timeoutMs: number): unknown } };
    setInterval(() => void w.__game.scan(text, 10), 200);
  }, globe);
  await expect(game.text('Put the same globe on this phone?')).toBeVisible();
  // longer than a code needs to be forgotten
  await game.page.waitForTimeout(3_500);
  await at(game, 'dialog-no').click();
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);
  await game.page.waitForTimeout(3_500);
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);
  await at(game, 'place-without').click();
  await expect(at(game, 'place-first')).toBeVisible();
});

test('a closed camera is no dead end: without a code it goes on with the town', async ({ game }) => {
  await game.open();
  await game.do((g) => g.permit('camera', 'denied'));
  await enter(game);
  await at(game, 'place-copy').click();
  await expect(game.text('The camera is locked for this app.')).toBeVisible();
  await game.picture('no-camera', { also: ['small'] });
  await at(game, 'place-without').click();
  await expect(at(game, 'place-first')).toBeVisible();

  // the list of towns does not open: it can be tried again, and what was typed is still there
  const list = /\/towns\./;
  await game.page.route(list, (route) => route.abort());
  await at(game, 'place-town').click();
  await at(game, 'place-typed').fill('bogota');
  await expect(game.text(/^Something wobbled/)).toBeVisible();
  await game.picture('no-list', { also: ['small'] });
  await game.page.unroute(list);
  await game.tap('Try again');
  await expect(game.control(/^Bogotá\. Colombia/)).toBeVisible();
  await at(game, 'place-typed').fill('');
  await game.picture('town', { also: ['small', 'tablet'] });
  await at(game, 'place-typed').click();
  await game.do((g) => g.keyboard(260));
  await at(game, 'place-typed').fill('bogota');
  await expect(game.control(/^Bogotá\. Colombia/)).toBeVisible();
  await game.picture('typing', { also: ['small'] });
  await game.tap(/^Bogotá\. Colombia/);
  await game.do((g) => g.keyboard(0));
  await streetsAreThere(game);
});

test('after a move the other phones of the family are not forgotten, and nothing jumps on the way', async ({
  game,
}) => {
  await game.open();
  await game.do((g) => g.place());
  await enter(game);
  await streetsAreThere(game);
  const before = (await globeOf(game))!;
  const map = await at(game, 'place-map').boundingBox();
  await at(game, 'place-east').click();
  await at(game, 'place-east').click();
  await at(game, 'place-south').click();
  await streetsAreThere(game);
  await game.picture('moved', { also: ['small', 'tablet'] });
  expect(await at(game, 'place-map').boundingBox()).toEqual(map);

  // back again: that is the same globe, and nothing has to be placed
  await touchTwice(game, 'place-leave');
  await expect(at(game, 'place-it')).toHaveCount(0);
  await at(game, 'place-east').click();
  await expect(at(game, 'place-it')).toBeVisible();
  await at(game, 'place-west').click();
  await expect(at(game, 'place-it')).toHaveCount(0);

  await at(game, 'place-east').click();
  const after = await place(game);
  expect(project(before.center, after.center).x).toBeCloseTo(before.radiusM / 4, 0);
  expect(after.salt).not.toBe(before.salt);
  expect(await at(game, 'place-map').boundingBox()).toEqual(map);
  await expect(at(game, 'place-show')).toContainText('The other phones of the family still have the old globe.');
  await game.picture('others', { also: ['small', 'tablet'] });
  await at(game, 'place-show').click();
  await expect(game.page.getByRole('img', { name: 'Code with the place of your globe' })).toBeVisible();
  // it has come to stand only once: whoever comes back from the code hears and sees nothing of it any more
  await game.do((g) => g.nav.back());
  await expect(at(game, 'place-map')).toBeVisible();
  await game.settled(800);
  expect((await game.do((g) => g.diary().sounds)).filter((sound) => sound === 'wind-chime')).toHaveLength(1);
});

test('the fourth move of a day waits until tomorrow, but another size and the next street do not', async ({ game }) => {
  await game.open();
  const { globeMovesPerDay } = BALANCE.limits;
  await game.do((g) => g.place());
  const home = (await globeOf(game))!;
  // more than one cell of five kilometres apart, and each of them another area for the rules. The first place of the day counts as well
  const areas: LatLng[] = [];
  for (let i = 1; areas.length < globeMovesPerDay - 1; i++) {
    const center = { lat: home.center.lat + i * 0.1, lng: home.center.lng };
    const last = areas.at(-1) ?? home.center;
    if (flavourOf(center) !== flavourOf(last)) areas.push(center);
  }
  for (const center of areas)
    await game.do(async (g, to) => {
      g.parent(true);
      await g.stores.device.getState().placeGlobe({ center: to, radiusM: 800 });
    }, center);
  const last = (await globeOf(game))!;

  await enter(game);
  await question(game, 'enough', async () => {
    await at(game, 'place-elsewhere').click();
    await chooseTown(game, 'madrid', /^Madrid\. (Spain|España)/);
    await at(game, 'place-it').click();
  });
  await expect(game.text('It stays where it was')).toBeVisible();
  await at(game, 'dialog-yes').click();
  expect(await globeOf(game)).toEqual(last);
  await expect(at(game, 'place-say')).toHaveText('Here it stands. Move the map if it should stand somewhere else.');

  // the next street is not another area
  await streetsAreThere(game);
  await at(game, 'place-north').click();
  await place(game);

  // taken away meanwhile: then there is nothing that stays where it was
  await game.do(async (g) => {
    g.nav.back();
    await g.stores.device.getState().removeGlobe();
  });
  await enter(game);
  await chooseTown(game, 'madrid', /^Madrid\. Spain/);
  await question(game, 'enough-none', () => at(game, 'place-it').click());
  await expect(game.text('Enough for today')).toBeVisible();
  await expect(at(game, 'place-it')).not.toHaveAttribute('aria-busy', 'true');
  await at(game, 'dialog-yes').click();
  expect(await globeOf(game)).toBeNull();
  // the next morning
  await game.do((g) => g.setTime(`${new Date(g.now() + 86_400_000).toISOString().slice(0, 10)}T09:00`));
  await place(game);
});

test('on the phone of a small child it asks for a grown-up, and says where the globe ends for this child', async ({
  game,
}) => {
  await game.open({ age: 'little' });
  await game.do((g) => g.place());
  /** What only somebody can answer who has learned to multiply. */
  const answer = async (): Promise<void> => {
    await expect.poll(() => game.do((g) => g.question() !== null)).toBe(true);
    const { factors } = (await game.do((g) => g.question()))!;
    for (const digit of String(factors[0] * factors[1])) await at(game, `grown-up-key-${digit}`).click();
    await at(game, 'grown-up-key-sign-check').click();
  };
  const timeIsOver = (): Promise<void> => game.do((g) => g.stores.device.setState({ parentUntil: g.now() + 100 }));
  await game.do((g) => {
    g.parent(false);
    g.grownUp('ask');
    g.nav.push('placeGlobe');
  });
  await expect.poll(() => game.do((g) => g.question() !== null)).toBe(true);
  await expect(at(game, 'place-map')).toHaveCount(0);
  await answer();
  await game.at('placeGlobe');
  await streetsAreThere(game);
  await expect(at(game, 'place-own')).toContainText('up to 400 m');
  await game.picture('small-child', { also: ['small', 'tablet'] });
  await at(game, 'place-rules').click();
  await game.at('safety');
  await game.do((g) => g.nav.back());
  await game.at('placeGlobe');

  // looking for the own street takes longer than the rooms of the grown-ups stay open: they ask, and the map waits as it is
  const before = (await globeOf(game))!;
  await at(game, 'place-north').click();
  await expect(at(game, 'place-it')).toBeVisible();
  await game.picture('small-child-moved', { also: ['small'] });
  await wordsAreFree(game);
  await timeIsOver();
  await answer();
  const after = await place(game);
  expect(project(before.center, after.center).y).toBeCloseTo(before.radiusM / 4, 0);

  // without an answer the page is gone, and the globe stays where it is. While they ask nobody can read the code
  await at(game, 'place-show').click();
  const code = game.page.getByRole('img', { name: 'Code with the place of your globe' });
  await expect(code).toBeVisible();
  await timeIsOver();
  await expect.poll(() => game.do((g) => g.question() !== null)).toBe(true);
  await expect(code).toHaveCount(0);
  await expect(at(game, 'place-again')).toHaveCount(1);
  await expect.poll(() => curtain(game)).toEqual([true, false]);
  await game.tap('Cancel');
  await game.at('globe');
  expect(await globeOf(game)).toEqual(after);
});

test('the globe can be taken away, and the phone forgets the place', async ({ game }) => {
  await game.open();
  await game.do((g) => g.place());
  await enter(game);
  await streetsAreThere(game);
  await question(game, 'away', () => at(game, 'place-away').click());
  await expect(game.text('Take the globe away?')).toBeVisible();
  await at(game, 'dialog-no').click();
  expect(await globeOf(game)).not.toBeNull();

  await question(game, 'gone', async () => {
    // for the second language there has to be a globe again
    if (!(await globeOf(game))) {
      await game.do(async (g) => {
        g.nav.back();
        await g.place();
      });
      await enter(game);
    }
    await at(game, 'place-away').click();
    await at(game, 'dialog-yes').click();
    await expect(at(game, 'dialog-no')).toHaveCount(0);
  });
  await expect(game.text('Now you play in the meadow.')).toBeVisible();
  await at(game, 'dialog-yes').click();
  await expect(at(game, 'place-first')).toBeVisible();
  expect(await globeOf(game)).toBeNull();
  const { world, device } = await game.state();
  // the meadow of the game, which nobody has drawn after a real place
  expect(world.map?.attribution).toBe('');
  expect(device.region).toBe('none');
});

test('who has made the map can be read behind the small line, and the streets are still there afterwards', async ({
  game,
}) => {
  await game.open();
  await enter(game);
  await chooseTown(game, 'madrid', /^Madrid\. Spain/);
  await streetsAreThere(game);
  // a picture full of streets takes more bytes than an empty sheet of paper
  const look = async (): Promise<number> => (await at(game, 'place-map').screenshot()).length;
  const before = await look();
  await at(game, 'place-credit').click();
  await game.at('credits');
  await game.do((g) => g.nav.back());
  await game.at('placeGlobe');
  await streetsAreThere(game);
  await expect.poll(look).toBeGreaterThan(before * 0.8);
});
