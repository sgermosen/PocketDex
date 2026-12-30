/** Takes the picture of a state in both languages, writes its line above it and puts it where the person with the console finds it. */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { CDPSession, Page } from '@playwright/test';
import { boxes, captionsIn } from '../../docs/store/boxes.ts';
import type { Game } from '../support/game.ts';
import { expect, PATIENCE, test } from '../support/game.ts';
import { root } from '../support/ports.mjs';
import type { Colour, Shape, ShapeName } from './frame.ts';
import { bandOf, CORNER, css, inTwo, LINE, letterSize, modelsMissingIn, partsOf, SHAPES } from './frame.ts';

export type Language = 'en' | 'es';
const LANGUAGES: readonly Language[] = ['en', 'es'];
const lines = Object.fromEntries(
  LANGUAGES.map((one) => [one, captionsIn(boxes(`LISTING_${one.toUpperCase()}.md`).get('both.captions') ?? '')]),
) as Record<Language, string[]>;

const app = JSON.parse(readFileSync(join(root, 'apps/mobile/package.json'), 'utf8')) as { version: string };
/** Drafts are too small for a store, so they never lie beside the real ones. */
const version = process.env.STORE_DRAFT ? 'draft' : process.env.APP_VERSION || app.version;
export const STORE = join(root, '.data/store');
export const placeOf = (language: string, store: string, name: string): string =>
  join(STORE, version, language, store, `${name}.png`);

const FONT = readFileSync(
  join(root, 'node_modules/@expo-google-fonts/baloo-2/800ExtraBold/Baloo2_800ExtraBold.ttf'),
).toString('base64');

/** A finger on the glass, in points of the app. The only thing that is ever drawn on top of a picture. */
export interface Finger {
  x: number;
  y: number;
  radius: number;
}

/** 'data:' address of a picture. The browser finds out by itself whether it is a PNG or a JPG. */
const address = (picture: Buffer): string => `data:image/png;base64,${picture.toString('base64')}`;

/** Line and picture on one page, photographed in the exact size. */
async function frame(
  page: Page,
  picture: string,
  { line, shape, fingers = [], alien = false }: { line: string; shape: Shape; fingers?: Finger[]; alien?: boolean },
): Promise<Buffer> {
  const { band, app } = partsOf(shape);
  const corner = Math.round(Math.min(shape.width, 600) * CORNER);
  await page.setViewportSize({ width: shape.width, height: shape.height });
  await page.setContent(`<style>
    @font-face { font-family: Baloo; src: url(data:font/ttf;base64,${FONT}) }
    * { box-sizing: border-box; margin: 0 }
    body { width: ${shape.width}px; height: ${shape.height}px; overflow: hidden; font-family: Baloo }
    #line { height: ${band}px; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; white-space: nowrap; line-height: ${LINE} }
    #app { position: relative; height: ${app.height}px; overflow: hidden; border-radius: ${corner}px ${corner}px 0 0;
      box-shadow: 0 -${corner / 6}px ${corner}px rgb(23 26 58 / .28) }
    #app img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: ${alien ? 'contain' : 'fill'} }
    #app img.behind { object-fit: cover; filter: blur(30px) brightness(.8); transform: scale(1.2) }
    .finger { position: absolute; translate: -50% -50%; border-radius: 50%;
      background: radial-gradient(circle, #fff 0 22%, #ffe9a6 36%, #ffc64d99 60%, #ffb02e00 100%) }
  </style><div id="line"></div><div id="app">${alien ? `<img class="behind" src="${picture}">` : ''}<img id="picture" src="${picture}">${fingers
    .map(
      ({ x, y, radius }) =>
        `<i class="finger" style="left:${x}px;top:${y}px;width:${radius * 2}px;height:${radius * 2}px"></i>`,
    )
    .join('')}</div>`);
  const words = inTwo(line);
  const { edge, widest } = await page.evaluate(async (words) => {
    const image = document.querySelector<HTMLImageElement>('#picture')!;
    await image.decode();
    await document.fonts.load('100px Baloo');
    const canvas = document.createElement('canvas');
    const [width, height] = [32, 1];
    Object.assign(canvas, { width, height });
    const pen = canvas.getContext('2d', { willReadFrequently: true })!;
    pen.drawImage(image, 0, 0, image.naturalWidth, Math.max(1, image.naturalHeight * 0.004), 0, 0, width, height);
    const { data } = pen.getImageData(0, 0, width, height);
    const edge = [0, 1, 2].map((i) => {
      const row = Array.from({ length: width }, (_, x) => data[x * 4 + i]!).sort((a, b) => a - b);
      // the middle one: a branch that reaches into the sky has no say
      return row[width / 2]!;
    });
    pen.font = '100px Baloo';
    return { edge, widest: Math.max(...words.map((one) => pen.measureText(one).width)) / 100 };
  }, words);
  const { above, below, ink } = bandOf(edge as unknown as Colour);
  await page.evaluate(
    ({ words, size, ground, ink, paper }) => {
      const line = document.querySelector<HTMLElement>('#line')!;
      line.style.cssText += `;font-size:${size}px;color:${ink}`;
      document.body.style.background = ground;
      // paper goes on without an edge
      if (paper) document.querySelector<HTMLElement>('#app')!.style.cssText += ';box-shadow:none;border-radius:0';
      line.replaceChildren(...words.map((one) => Object.assign(document.createElement('div'), { textContent: one })));
    },
    {
      words,
      size: letterSize(shape, words.length, widest),
      ground: `linear-gradient(${css(above)}, ${css(below)} ${partsOf(shape).band}px)`,
      ink: css(ink),
      paper: ink[0] < 128,
    },
  );
  return page.screenshot({ scale: 'device' });
}

const write = (file: string, picture: Buffer): void => {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, picture);
  console.log(`  ${relative(root, file)}`);
};
const shapeNow = (): { store: ShapeName; shape: Shape } => {
  const store = test.info().project.name as ShapeName;
  return { store, shape: SHAPES[store] };
};

/**
 * Before a picture is taken: the old one goes away. When something goes wrong now, a place stays empty, and nobody uploads the picture of last week.
 * And whoever stands in it has to be there: without `npm run assets` everybody in the app is an egg, and an egg is not red.
 */
export function begin(number: number, who: readonly string[]): void {
  const { store } = shapeNow();
  for (const language of LANGUAGES) rmSync(placeOf(language, store, String(number)), { force: true });
  const list = readFileSync(join(root, 'apps/mobile/src/generated/assets.ts'), 'utf8');
  expect(modelsMissingIn(list, who), 'models that the app does not have: npm run assets').toEqual([]);
}
/** A file that does not come is no reason to stop playing: somebody stays an egg, or has no picture. That is right in the game and wrong in a store. */
export function noFileMissing({ page, trouble }: Game): void {
  const isFile = (url: string): boolean => /\.(glb|webp|png|ttf)(\?|$)/.test(url);
  const lost = (url: string, why: string): unknown => trouble.push(`${new URL(url).pathname} did not come: ${why}`);
  // whoever goes to another page stops waiting for the files of this one
  page.on('requestfailed', (one) => {
    const why = one.failure()?.errorText ?? '';
    if (isFile(one.url()) && why !== 'net::ERR_ABORTED') lost(one.url(), why);
  });
  page.on('response', (one) => {
    // the server of the tests answers with the app itself when it does not know a file
    const isPage = one.headers()['content-type']?.startsWith('text/html');
    if (isFile(one.url()) && (one.status() >= 400 || isPage))
      lost(one.url(), isPage ? 'no such file' : `${one.status()}`);
  });
}
/** What was made for the testers of the last version: a product may have another name now. */
export const beginFolder = (folder: string): void =>
  rmSync(dirname(placeOf('.', folder, 'x')), { recursive: true, force: true });

/** The drawer at the edge belongs to the tests, not to the game. */
export const withoutTools = (game: Game): Promise<unknown> =>
  game.page.addStyleTag({ content: '[data-testid^="harness"]{display:none!important}' });
/** "A new star", "Done": they come and go, and in a picture they would cover somebody. */
export async function withoutNotes(game: Game): Promise<void> {
  const notes = game.page.getByTestId('toast');
  await expect(async () => {
    for (let look = 0; look < 8; look++) {
      expect(await notes.count()).toBe(0);
      await game.page.waitForTimeout(150);
    }
  }).toPass({ timeout: 90_000 * PATIENCE });
}

/**
 * Pixels per point of the phone. Everything is played with one, and only the photo is taken with all of them: a machine without a graphics card
 * draws nine times as long at three. The camera of the browser stays open, because closing it would undo this.
 */
export async function pixelsPerPoint(game: Game, scale: number): Promise<void> {
  if ((await game.page.evaluate(() => devicePixelRatio)) === scale) return;
  const { width, height } = game.page.viewportSize()!;
  const eyes = cameras.get(game.page) ?? (await game.page.context().newCDPSession(game.page));
  cameras.set(game.page, eyes);
  // the stage measures itself only when its size changes
  for (const more of [1, 0]) {
    const size = { width, height: height + more, deviceScaleFactor: scale, mobile: false };
    await eyes.send('Emulation.setDeviceMetricsOverride', size);
    await game.page.waitForTimeout(300);
  }
  await expect
    .poll(() =>
      game.page.evaluate(() =>
        [...document.querySelectorAll('canvas')].every(
          (one) => one.width < 300 || Math.abs(one.width / one.getBoundingClientRect().width - devicePixelRatio) < 0.1,
        ),
      ),
    )
    .toBe(true);
  // a canvas with a new size is empty until the next picture is drawn
  await game.page.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))),
  );
}
const cameras = new WeakMap<Page, CDPSession>();

/** A part of the screen, in shares of its width and height. Mist is white: when it has drifted away the part is darker than `below`, 0 to 255. */
export interface Clear {
  left: number;
  right: number;
  top: number;
  bottom: number;
  below: number;
}
const brightness = (table: Page, picture: string): Promise<number> =>
  table.evaluate(async (picture) => {
    const image = Object.assign(new Image(), { src: picture });
    await image.decode();
    const [width, height] = [64, 64];
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, 0, 0, width, height);
    const { data } = pen.getImageData(0, 0, width, height);
    let light = 0;
    for (let i = 0; i < data.length; i += 4) light += data[i]! + data[i + 1]! + data[i + 2]!;
    return light / (width * height * 3);
  }, picture);

const photo = async (game: Game): Promise<string> =>
  address(await game.page.screenshot({ timeout: 240_000 * PATIENCE }));

/** Waits until the Mist has drifted away from this part. Looked for in small pictures: the stage moves on by no more than a blink until it is sharp. */
async function clearMoment(game: Game, { left, right, top, bottom, below }: Clear): Promise<void> {
  await pixelsPerPoint(game, 1);
  const { width, height } = game.page.viewportSize()!;
  const clip = { x: left * width, y: top * height, width: (right - left) * width, height: (bottom - top) * height };
  const table = await game.page.context().newPage();
  let light = 255;
  for (let take = 0; take < 60 && light > below; take++) {
    await game.page.bringToFront();
    await game.page.waitForTimeout(150);
    light = await brightness(table, address(await game.page.screenshot({ clip })));
  }
  console.log(`  the Mist is ${light > below ? 'STILL THERE' : 'away'}: ${Math.round(light)}`);
  await table.close();
}

/** How much black there is in the column in the middle, where somebody always stands. */
const black = (table: Page, picture: string): Promise<number> =>
  table.evaluate(async (picture) => {
    const image = Object.assign(new Image(), { src: picture });
    await image.decode();
    const [width, height] = [Math.round(image.naturalWidth * 0.14), Math.round(image.naturalHeight * 0.7)];
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, -image.naturalWidth * 0.43, -image.naturalHeight * 0.2);
    const { data } = pen.getImageData(0, 0, width, height);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i]! + data[i + 1]! + data[i + 2]! < 170) count++;
    return count;
  }, picture);
/**
 * Once in twenty-four photos (30 December) the whole scene stood there black for a blink, without its light, and was fine again a second later.
 * So a second photo has to agree with the first one, otherwise both are taken once more.
 */
const NO_LIGHT = 1.5;
async function inTheLight(game: Game, table: Page, pose?: () => Promise<unknown>): Promise<string> {
  for (let take = 0; take < 4; take++) {
    await game.page.bringToFront();
    // "and now smile"
    await pose?.();
    const [picture, proof] = [await photo(game), await photo(game)];
    if ((await black(table, picture)) <= (await black(table, proof)) * NO_LIGHT + 200) return picture;
    console.log('  the light was gone: once more');
  }
  throw new Error('The scene stands in the dark in every photo');
}
/** Whoever is photographed blinks. Eyes are the only black in the middle that comes and goes: of three photos the one with the most of it counts. */
async function eyesOpen(game: Game, table: Page, first: string): Promise<string> {
  const photos = [first];
  while (photos.length < 3) {
    await game.page.bringToFront();
    await game.page.waitForTimeout(500);
    photos.push(await photo(game));
  }
  const seen: number[] = [];
  for (const one of photos) seen.push(await black(table, one));
  console.log(`  eyes: ${seen.join(', ')}`);
  const inLight = seen.filter((one) => one <= Math.min(...seen) * NO_LIGHT + 200);
  return photos[seen.indexOf(Math.max(...inLight))]!;
}

/** The state that is on the screen, as picture `number` of the listing, in both languages. */
export async function shoot(
  game: Game,
  number: number,
  {
    fingers,
    still = 700,
    pose,
    clear,
    keeper = false,
  }: {
    fingers?: Finger[];
    still?: number;
    pose?: () => Promise<unknown>;
    /** Something drifts through the picture: the photo waits until this part is seen well. */
    clear?: Clear;
    /** The keeper looks at us in the middle of the picture. */
    keeper?: boolean;
  } = {},
): Promise<void> {
  const { store, shape } = shapeNow();
  await withoutTools(game);
  await withoutNotes(game);
  for (const language of LANGUAGES) {
    await game.do((g, locale) => g.stores.device.getState().change({ locale }), language);
    if (clear) await clearMoment(game, clear);
    await pixelsPerPoint(game, test.info().project.use.deviceScaleFactor!);
    await game.settled(clear ? 0 : still);
    const table = await game.page.context().newPage();
    const first = await inTheLight(game, table, pose);
    const picture = keeper ? await eyesOpen(game, table, first) : first;
    // a model that did not come, a text that is missing: the test would be red, and its picture would lie there all the same
    expect(game.trouble, 'nothing may go wrong behind a picture').toEqual([]);
    write(
      placeOf(language, store, String(number)),
      await frame(table, picture, { line: lines[language][number - 1]!, shape, ...(fingers ? { fingers } : {}) }),
    );
    await table.close();
  }
}

/**
 * Picture 6 is a photo of a real kitchen, made by a person with a real phone. kitchen.es.png wins over kitchen.png, because the words in the app
 * are part of it, kitchen.ipad.png wins on the iPad, and a .jpg is as good. As long as there is none, a sign hangs in its place that nobody can upload by mistake.
 */
export async function shootKitchen(page: Page): Promise<void> {
  const { store, shape } = shapeNow();
  for (const language of LANGUAGES) {
    const photo = [`kitchen.${store}.${language}`, `kitchen.${store}`, `kitchen.${language}`, 'kitchen']
      .flatMap((name) => ['png', 'jpg', 'jpeg'].map((kind) => join(STORE, `${name}.${kind}`)))
      .find(existsSync);
    const [done, missing] = [placeOf(language, store, '6'), placeOf(language, store, '6-is-missing')];
    for (const old of [done, missing]) rmSync(old, { force: true });
    if (!photo)
      console.log(
        `  MISSING: picture 6 is a photo of a real kitchen. Put it into .data/store/kitchen.png (${language}, ${store})`,
      );
    const sign = `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 440 440" width="440" height="440"><rect width="440" height="440" fill="#fff3d9"/><g font-family="sans-serif" font-size="22" font-weight="700" text-anchor="middle" fill="#a83a08"><text x="220" y="200">MISSING</text><text x="220" y="234">a photo of a real kitchen</text><text x="220" y="268">.data/store/kitchen.png</text></g></svg>`,
    )}`;
    write(
      photo ? done : missing,
      await frame(page, photo ? address(readFileSync(photo)) : sign, { line: lines[language][5]!, shape, alien: true }),
    );
  }
}

/** A picture that only testers see: the app alone, in the size of the store. */
export async function shootFor(game: Game, folder: string, name: string): Promise<void> {
  await withoutTools(game);
  await withoutNotes(game);
  await game.settled();
  expect(game.trouble, 'nothing may go wrong behind a picture').toEqual([]);
  write(placeOf('.', folder, name), await game.page.screenshot());
}
