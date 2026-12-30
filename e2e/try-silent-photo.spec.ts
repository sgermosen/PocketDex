/** The photo spot: friends, globe, stickers, frame, the picture, and what a grown-up may do with it. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { Locator } from '@playwright/test';
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';
import { root, urls } from './support/ports.mjs';

const FOLDER = join(root, '.shots/photo');

interface Friend {
  speciesId: string;
  size?: 'tiny' | 'normal' | 'big';
  prismatic?: boolean;
}
/** Opens the photo spot with these friends. They are written into the store: nobody needs the notes about new friends here. */
async function open(game: Game, friends: Friend[]): Promise<void> {
  await game.do((g, all) => {
    const { player } = g.state();
    const came = all.map(({ speciesId, size = 'normal', prismatic = false }, i) => ({
      uid: `f${i}`,
      speciesId,
      level: 3,
      love: 40,
      prismatic,
      size,
      metAt: i,
      metRealm: player.realm,
      origin: 'walkby' as const,
      buddyMeters: 0,
      sinceGlowUp: 0,
    }));
    const creatures = Object.fromEntries(came.map((one) => [one.uid, one]));
    g.stores.game.setState({ player: { ...player, creatures, team: [], buddy: null } });
    g.nav.push('photo', { uids: came.slice(0, 3).map(({ uid }) => uid) });
  }, friends);
  await game.at('photo');
}
const THREE: Friend[] = [
  { speciesId: 'snoozle' },
  { speciesId: 'fortling', size: 'tiny' },
  { speciesId: 'plumpo', size: 'big' },
];
/** A sticker may lie on a friend: that is what it is for. */
const ON_FRIENDS = [/^"\w+\. (Another|Otra) pose" and ".*" lie on top/];
const checked = (game: Game, name: string): Locator => game.page.getByRole('checkbox', { name });
/** Presses the big button and waits until the paper lies there. */
async function shoot(game: Game): Promise<void> {
  await game.tap('Take the picture');
  await expect(game.control('Another one')).toBeVisible({ timeout: 40_000 });
}
/** The picture is thrown away in the moment in which it has been saved, so the pretend phone makes itself a copy, as a real one does. */
const copySaved = (game: Game): Promise<void> =>
  game.do((g) => {
    const { saveImage } = g.services.device;
    g.services.device.saveImage = async (uri) => {
      const blob = await (await fetch(uri)).blob();
      (globalThis as { kept?: string }).kept = URL.createObjectURL(blob);
      return saveImage(uri);
    };
  });
const copyOf = (game: Game): Promise<string> => game.page.evaluate(() => (globalThis as { kept?: string }).kept ?? '');

/** Writes the picture that the phone would save beside the pictures of the screen, and tells how large it is. */
async function develop(
  game: Game,
  uri: string,
  name: string,
): Promise<{ width: number; height: number; bytes: number; copy: string }> {
  const { data, width, height } = await game.page.evaluate(async (address) => {
    const blob = await (await fetch(address)).blob();
    const image = await createImageBitmap(blob);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let text = '';
    for (const byte of bytes) text += String.fromCharCode(byte);
    return { data: btoa(text), width: image.width, height: image.height };
  }, uri);
  const file = join(FOLDER, `${name}.jpg`);
  mkdirSync(dirname(file), { recursive: true });
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(file, bytes);
  return { width, height, bytes: bytes.length, copy: `data:image/jpeg;base64,${data}` };
}

/** How far the picture on the screen and the file are from each other, over 24 x 24 patches: their mean, and the worst one. 0 = the same, 255 = black and white. */
async function apart(game: Game, uri: string): Promise<{ mean: number; worst: number }> {
  const clip = (await game.page.getByTestId('photo-window').boundingBox())!;
  const screen = (await game.page.screenshot({ clip })).toString('base64');
  return game.page.evaluate(
    async ([address, seen]) => {
      const patches = async (from: string): Promise<Uint8ClampedArray> => {
        const image = await createImageBitmap(await (await fetch(from)).blob());
        const canvas = new OffscreenCanvas(24, 24);
        const paint = canvas.getContext('2d')!;
        paint.imageSmoothingQuality = 'high';
        paint.drawImage(image, 0, 0, 24, 24);
        return paint.getImageData(0, 0, 24, 24).data;
      };
      const [a, b] = await Promise.all([patches(address!), patches(`data:image/png;base64,${seen}`)]);
      let [sum, worst] = [0, 0];
      for (let i = 0; i < a.length; i++) {
        const far = Math.abs(a[i]! - b[i]!);
        sum += far;
        worst = Math.max(worst, far);
      }
      return { mean: sum / (24 * 24 * 3), worst };
    },
    [uri, screen] as const,
  );
}

test('one, two, three friends and the keeper, and a fourth takes the place of the first', async ({ game }) => {
  await game.open({ age: 'little' });
  await open(game, THREE.slice(0, 1));
  await game.picture('one', { also: ['small', 'tablet'] });
  // the last one cannot be sent away
  await game.tap('Dozibel');
  await expect(checked(game, 'Dozibel')).toHaveAttribute('aria-checked', 'true');
  await game.do((g) => g.nav.back());

  await open(game, [...THREE, { speciesId: 'hellolo', prismatic: true }]);
  await game.picture('three', { also: ['small', 'tablet'] });
  const fourth = game.page.getByRole('checkbox').last();
  await fourth.click();
  await expect(fourth).toHaveAttribute('aria-checked', 'true');
  await expect(checked(game, 'Dozibel')).toHaveAttribute('aria-checked', 'false');
  await game.tap(/^Me$/);
  await game.picture('three-and-me');
  // one goes, two are left
  await game.tap(/^Fortling$/);
  await game.tap('Another pose');
  await game.picture('two-and-me', { also: ['small'] });
});

test('without a friend the keeper stands there alone', async ({ game }) => {
  await game.open({ age: 'little' });
  await open(game, []);
  await expect(checked(game, 'Me')).toHaveAttribute('aria-checked', 'true');
  await game.tap(/^Me$/);
  await expect(checked(game, 'Me')).toHaveAttribute('aria-checked', 'true');
  await game.picture('nobody', { also: ['small'] });
});

test('another globe, eight stickers and every frame', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) =>
    g.stores.game.setState(({ player, content }) => ({
      player: {
        ...player,
        realms: Object.fromEntries(
          content.realms.map(({ id }) => [
            id,
            { ...player.realms[player.realm]!, ...player.realms[id], unlocked: true },
          ]),
        ),
      },
    })),
  );
  await open(game, THREE);
  await game.tap('Globe');
  await game.page.getByRole('radio').nth(4).click();
  await game.picture('globes', { also: ['small'] });

  await game.tap('Stickers');
  for (const name of ['Heart', 'Star', 'Crown', 'Balloon', 'Sun', 'Cuddly bear', 'Rocket', 'Umbrella']) {
    const plate = game.page.getByRole('button', { name, exact: true });
    await plate.scrollIntoViewIfNeeded();
    await plate.click();
  }
  await game.picture('eight-stickers', {
    also: ['small', 'tablet'],
    fine: ON_FRIENDS,
  });

  // a finger drags one, a touch chooses it. The tablet is a phone again only after a moment
  await game.settled();
  const heart = game.control('Heart, top left');
  const from = (await heart.boundingBox())!;
  await game.page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await game.page.mouse.down();
  await game.page.mouse.move(from.x + 90, from.y + 60, { steps: 6 });
  await game.page.mouse.move(from.x + 150, from.y + 160, { steps: 6 });
  await game.page.mouse.up();
  await expect(game.control('Heart, top left')).toHaveCount(0);
  const dragged = game.control(/^Heart, /).last();
  const to = (await dragged.boundingBox())!;
  // the first points of the way only tell that it is a pull and not a touch
  expect(Math.abs(to.x + to.width / 2 - (from.x + 150))).toBeLessThan(14);
  await game.tap('Bigger');
  await game.picture('chosen', { also: ['small'] });
  await game.tap('Bigger');
  await expect(game.control('Small again')).toBeVisible();
  await game.tap('Take it off');
  await expect(game.control(/^Heart, /)).toHaveCount(0);

  await game.tap('Frame');
  for (const [name, title] of [
    ['paper', 'White paper'],
    ['felt', 'Felt'],
    ['stars', 'Stars'],
    ['hearts', 'Hearts'],
    ['sprouts', 'Sprouts'],
  ] as const) {
    await game.page.getByRole('radio', { name: title }).click();
    await game.picture(`frame-${name}`, { languages: ['en'], fine: ON_FRIENDS });
  }
});

test('without a yes of a grown-up nothing leaves, with it one picture is kept, and then it is gone', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await open(game, THREE);
  await game.tap(/^Me$/);
  await game.tap('Stickers');
  await game.page.getByRole('button', { name: 'Heart', exact: true }).click();
  await game.page.getByRole('button', { name: 'Star', exact: true }).click();
  await game.tap('Frame');
  await game.page.getByRole('radio', { name: 'Hearts' }).click();
  await game.picture('ready-to-shoot', { languages: ['en'] });
  await shoot(game);
  await game.picture('print', { also: ['small', 'tablet'] });

  await game.do((g) => g.grownUp('no'));
  await game.tap('Keep it');
  await game.tap('Show it');
  await game.settled();
  expect(await game.do((g) => [...g.diary().saved, ...g.diary().shared])).toEqual([]);
  await expect(game.control('Another one')).toBeVisible();

  await copySaved(game);
  await game.do((g) => g.grownUp('yes'));
  await game.tap('Show it');
  await expect.poll(() => game.do((g) => g.diary().shared.length)).toBe(1);
  // the door is closed again behind every answer
  expect((await game.state()).device.parentOpen).toBe(false);
  await game.tap('Keep it');
  await expect(game.text('Kept. You find it with your photos.')).toBeVisible();
  expect((await game.state()).device.parentOpen).toBe(false);
  const saved = await game.do((g) => [...g.diary().saved]);
  expect(saved).toHaveLength(1);
  const { width, height, bytes, copy } = await develop(game, await copyOf(game), 'kept-painted');
  expect(width).toBe(1440);
  expect(height / width).toBeGreaterThanOrEqual(1);
  expect(height / width).toBeLessThanOrEqual(1.25);
  expect(bytes).toBeGreaterThan(60_000);
  // the friends are there again, with their stickers
  await expect(game.control('Take the picture')).toBeVisible();
  await expect(game.control('Heart, top left')).toBeVisible();
  // and what the family has kept is what the child has seen
  await expect(game.text('Kept. You find it with your photos.')).toBeHidden({ timeout: 15_000 });
  await game.settled();
  expect((await apart(game, copy)).mean).toBeLessThan(8);
});

for (const [name, friends, me] of [
  ['stage-three', THREE, false],
  ['stage-two-and-me', [{ speciesId: 'snoozle' }, { speciesId: 'fortling' }], true],
] as const) {
  test(`with the 3D picture: ${name}`, async ({ game }) => {
    test.setTimeout(240_000);
    await game.open({ age: 'kid', stage: true });
    await open(game, [...friends]);
    if (me) await game.tap(/^Me$/);
    expect(await game.do((g) => g.stage(90_000))).toBe(true);
    await game.settled(4_000);
    await game.picture(name, { also: ['small', 'tablet'], languages: ['en'] });
    await game.tap('Another pose');
    await game.settled(1_500);
    await game.picture(`${name}-waving`, { languages: ['en'] });
    await game.tap('Stickers');
    await game.page.getByRole('button', { name: 'Heart', exact: true }).click();
    await game.tap('Frame');
    await game.page.getByRole('radio', { name: 'Felt' }).click();
    await copySaved(game);
    await game.do((g) => g.grownUp('yes'));
    await shoot(game);
    await game.picture(`${name}-print`);
    await game.tap('Keep it');
    await expect.poll(() => game.do((g) => g.diary().saved.length)).toBe(1);
    const { width, copy } = await develop(game, await copyOf(game), `kept-${name}`);
    expect(width).toBe(1440);
    await expect(game.text('Kept. You find it with your photos.')).toBeHidden({ timeout: 40_000 });
    await game.settled();
    // they breathe and look around, so it is never quite the same
    expect((await apart(game, copy)).mean).toBeLessThan(16);
  });
}

/** Notes which pictures lie on the phone, and how many were made. */
const watchFiles = (game: Game): Promise<void> =>
  game.do((g) => {
    const { temporary, discard } = g.services.assets;
    const files: Record<string, number> = {};
    const seen = globalThis as { files?: typeof files; made?: number };
    [seen.files, seen.made] = [files, 0];
    g.services.assets.temporary = (name, data) => {
      files[name] = data.length;
      if (name === 'photo.jpg') seen.made!++;
      return temporary(name, data);
    };
    g.services.assets.discard = (name) => {
      delete files[name];
      return discard(name);
    };
  });
const sizeOf = (game: Game): Promise<number | undefined> =>
  game.page.evaluate(() => (globalThis as { files?: Record<string, number> }).files?.['photo.jpg']);
const madeOf = (game: Game): Promise<number> => game.page.evaluate(() => (globalThis as { made?: number }).made ?? 0);
/** Two fingers in the same moment, before the screen has changed. */
const twice = (game: Game, id: string): Promise<void> =>
  game.page.evaluate((testID) => {
    const toy = document.querySelector<HTMLElement>(`[data-testid="${testID}"]`)!;
    toy.click();
    toy.click();
  }, id);

test('whoever leaves has thrown the picture away', async ({ game }) => {
  await game.open({ age: 'kid' });
  await open(game, THREE.slice(0, 2));
  await watchFiles(game);
  const size = (): Promise<number | undefined> => sizeOf(game);
  await shoot(game);
  expect(await size()).toBeGreaterThan(10_000);
  // the way back leads to the friends first
  await game.do((g) => g.nav.back());
  await expect(game.control('Take the picture')).toBeVisible();
  await game.at('photo');
  expect(await size()).toBeUndefined();
  await shoot(game);
  expect(await size()).toBeGreaterThan(10_000);
  await game.do((g) => g.nav.reset('globe'));
  await game.at('globe');
  await expect.poll(size).toBeUndefined();
});

test('when the phone does not take it, or it got blurry, somebody says so kindly', async ({ game }) => {
  await game.open({ age: 'kid' });
  await open(game, THREE.slice(0, 1));
  await game.do((g) => {
    g.grownUp('yes');
    g.services.device.saveImage = async () => false;
  });
  await shoot(game);
  await game.tap('Keep it');
  await expect(game.text('It was not kept. It is still here.')).toBeVisible();
  await game.picture('not-kept', { also: ['small'] });
  await game.tap('Another one');
  await game.do((g) => {
    g.services.assets.temporary = async () => 1;
  });
  await game.tap('Take the picture');
  await expect(game.text('That one got blurry. Shall we try again?')).toBeVisible();
  await expect(game.control('Take the picture')).toBeEnabled();
  await game.picture('blurry');
});

test('big buttons move a sticker, and the left hand has its own side', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, leftHanded: true, calmMotion: true }));
  await open(game, THREE.slice(0, 2));
  await game.tap('Stickers');
  await game.page.getByRole('button', { name: 'Heart', exact: true }).click();
  await game.picture('big-buttons', { also: ['small'] });
  for (let i = 0; i < 4; i++) await game.tap('To the right');
  await expect(game.control('Heart, at the top')).toBeVisible();
  for (let i = 0; i < 12; i++) await game.tap('Down');
  await expect(game.control('Heart, at the bottom')).toBeVisible();
  const [camera, hand] = await Promise.all(
    ['Take the picture', 'Another pose'].map(async (name) => (await game.control(name).boundingBox())!),
  );
  expect(hand!.x).toBeLessThan(camera!.x);
});

test('small hands that drum on everything make one picture, and lose nothing', async ({ game }) => {
  await game.open({ age: 'little' });
  await open(game, THREE);
  await watchFiles(game);
  await copySaved(game);
  await game.tap('Stickers');
  await twice(game, 'photo-take');
  // everybody jumps already, and one more heart comes: it is on the picture as well
  await game.page.getByRole('button', { name: 'Heart', exact: true }).click();
  await expect(game.control('Another one')).toBeVisible({ timeout: 40_000 });
  expect(await madeOf(game)).toBe(1);

  // the phone takes its time, and an impatient finger must not pull the picture away from it
  await game.do((g) => {
    g.grownUp('yes');
    const { saveImage } = g.services.device;
    g.services.device.saveImage = async (uri) => {
      await new Promise((done) => setTimeout(done, 1_200));
      return saveImage(uri);
    };
  });
  await twice(game, 'photo-keep');
  await game.page.waitForTimeout(300);
  await game.do((g) => g.nav.back());
  await expect(game.page.getByTestId('photo-print')).toBeVisible();
  await expect(game.text('Kept. You find it with your photos.')).toBeVisible();
  expect(await game.do((g) => g.diary().saved.length)).toBe(1);
  expect(await sizeOf(game)).toBeUndefined();
  const { copy } = await develop(game, await copyOf(game), 'kept-late-heart');
  await expect(game.text('Kept. You find it with your photos.')).toBeHidden({ timeout: 15_000 });
  await game.settled();
  const far = await apart(game, copy);
  expect(far.worst).toBeLessThan(90);

  // one sticker after the other, faster than they can fly
  for (let i = 0; i < 12; i++) await game.page.getByRole('button', { name: 'Star', exact: true }).click({ delay: 0 });
  await expect(game.page.getByTestId(/^sticker-\d+$/)).toHaveCount(8);
  // out of the screen in the middle of the jump
  await game.tap('Take the picture');
  await game.do((g) => g.nav.back());
  await game.at('globe');
  await game.page.waitForTimeout(1_500);
  expect(await sizeOf(game)).toBeUndefined();
});

test('no picture is made while something else lies over the photo spot', async ({ game }) => {
  await game.open({ age: 'kid' });
  await open(game, THREE.slice(0, 1));
  await watchFiles(game);
  await game.tap('Take the picture');
  await game.do((g) => g.nav.push('album'));
  await game.page.waitForTimeout(1_500);
  expect(await madeOf(game)).toBe(0);
  await game.do((g) => g.nav.back());
  await game.at('photo');
  await expect(game.text('That one got blurry. Shall we try again?')).toBeHidden();
  await shoot(game);
  expect(await madeOf(game)).toBe(1);
});

test('large letters, big buttons and calm: a grandmother finds her way on the smallest phone', async ({ game }) => {
  await game.open({ age: 'adult', size: 'small' });
  await open(game, THREE);
  for (const locale of ['en', 'es'] as const) {
    await game.do(
      (g, tongue) => g.stores.device.getState().change({ locale: tongue, bigButtons: true, calmMotion: true }),
      locale,
    );
    const words = locale === 'en' ? ['Stickers', 'Heart'] : ['Stickers', 'Corazón'];
    await game.tap(words[0]!);
    await game.settled();
    await game.page.getByRole('button', { name: words[1]!, exact: true }).click();
    await largeLetters(game);
    await game.picture(`large-letters-sticker-${locale}`, { languages: [locale] });
    // the shelf comes back for the next one
    await game.page.getByTestId('sticker-done').click();
    await game.page.getByRole('button', { name: words[1]!, exact: true }).click();
    await game.page.getByTestId('sticker-done').click();
    await game.page.getByTestId('photo-take').click();
    await expect(game.page.getByTestId('photo-another')).toBeVisible({ timeout: 40_000 });
    await game.settled();
    await largeLetters(game);
    await game.picture(`large-letters-print-${locale}`, { languages: [locale] });
    await game.page.getByTestId('photo-another').click();
  }
});

test('a Spanish family without network, and somebody who has everything', async ({ game }) => {
  await game.open({ age: 'kid' });
  const many = await game.do((g) => {
    const { player, content } = g.stores.game.getState();
    const creatures = Object.fromEntries(
      content.species.map(({ id }, i) => [
        `all-${i}`,
        {
          uid: `all-${i}`,
          speciesId: id,
          level: 9,
          love: 90,
          prismatic: i % 5 === 0,
          size: 'normal' as const,
          metAt: i,
          metRealm: player.realm,
          origin: 'walkby' as const,
          buddyMeters: 0,
          sinceGlowUp: 0,
        },
      ]),
    );
    const realms = Object.fromEntries(
      content.realms.map(({ id }) => [id, { ...player.realms[player.realm]!, ...player.realms[id], unlocked: true }]),
    );
    g.stores.game.setState({ player: { ...player, creatures, realms, team: [], buddy: null } });
    g.stores.device.getState().change({ locale: 'es' });
    return content.species.length;
  });
  expect(many).toBeGreaterThan(300);
  await game.page.context().route(`${urls.api}/**`, (route) => route.abort());
  // the last ones live on a globe whose pack is not on this phone
  await game.do((g, last) => g.nav.push('photo', { uids: ['all-0', 'all-5', `all-${last}`] }), many - 1);
  await game.at('photo');
  await game.tap('Yo');
  // behind the shoulder of a friend: the face can be touched, and whoever touches the shoulder means the friend
  const behind = [/^"Yo\. Otra pose" and ".*" lie on top/];
  await game.picture('has-everything', { also: ['small', 'tablet'], languages: ['es'], fine: behind });
  await game.tap('Globo');
  await game.page.getByRole('radio').last().click();
  await game.tap('Otra pose');
  await game.picture('has-everything-far-away', { languages: ['es'], fine: behind });
  await game.page.getByTestId('photo-take').click();
  await expect(game.page.getByTestId('photo-another')).toBeVisible({ timeout: 40_000 });
  await game.picture('has-everything-print', { languages: ['es'] });
});

test('for the ear: everything has a name, in the order in which it is needed', async ({ game }) => {
  await game.open({ age: 'kid' });
  await open(game, THREE.slice(0, 2));
  await game.tap('Stickers');
  await game.page.getByRole('button', { name: 'Heart', exact: true }).click();
  const names = await game.page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[role=button],[role=tab],[role=checkbox],[role=radio]')]
      .filter((one) => !one.closest('[aria-hidden=true]') && !one.closest('[data-testid^=harness]') && one.offsetParent)
      .map((one) => one.getAttribute('aria-label') ?? one.textContent ?? ''),
  );
  const order = ['Dozibel. Another pose', 'Heart, top left', 'Friends', 'Heart', 'Take the picture', 'Another pose'];
  const places = order.map((name) => names.indexOf(name));
  expect(places.every((place) => place >= 0)).toBe(true);
  expect(places).toEqual([...places].sort((a, b) => a - b));
});

test('three friends and a heart: three touches with pictures on them, and nothing to read', async ({ game }) => {
  await game.open({ age: 'little', stage: true });
  await open(game, THREE);
  const began = Date.now();
  // found by their pictures and places, not by their words
  await game.page.getByRole('tab').nth(2).click();
  await game.page.getByTestId('photo-panel').getByRole('button').first().click();
  await game.page.getByTestId('photo-take').click();
  await expect(game.page.getByTestId('photo-print')).toBeVisible({ timeout: 55_000 * PATIENCE });
  // also here, where the 3D picture is drawn without a graphics card
  expect(Date.now() - began).toBeLessThan(60_000 * PATIENCE);
});


test.beforeEach(async ({ game }) => loseSizes(game));
import { loseSizes } from './support/sizes.ts';
