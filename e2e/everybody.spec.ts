/**
 * Every screen of the app, tried as different people. The way through the screens is in support/everybody.ts.
 *
 *   npm run e2e -- everybody                       everybody, everywhere
 *   npm run e2e -- everybody -g garden             one screen as all of them
 *   npm run e2e -- everybody -g "ears only"        one of them everywhere
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { TestInfo } from '@playwright/test';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import { complaints, THUMB, torn, unreachable } from './support/friendly.ts';
import type { Game, OpenOptions } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { root } from './support/ports.mjs';
import { quickFinger } from './support/quick-finger.ts';

// the machines of GitHub share the files among them, and this one is long: so each person may go to another machine
test.describe.configure({ mode: 'parallel' });

const SHOTS = join(root, '.shots/everybody');
/** -g with the name of a screen finds everybody by these marks, and `wanted` then goes only there. */
const everyScreen = { tag: ALL_SCREENS.map((id) => `@${id}`) };
function wanted({ title }: TestInfo): ScreenId[] {
  const asked = new RegExp(process.env.E2E_ASKED ?? '');
  return ALL_SCREENS.filter((id) => asked.test(`${title} @${id}`));
}
const speak = (game: Game, locale: 'en' | 'es') =>
  game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
/** Panels have finished their way. In calm mode that is a blink. */
const settled = (game: Game) => game.settled(350);
const shoot = (game: Game, person: string, screen: string) =>
  game.page.screenshot({ path: join(SHOTS, `${person}.${screen}.png`) });

/** Smaller than a thumb, and right all the same. */
const FINE = [
  // the handle of a sheet does what the big button beside the title does
  /^"(Handle|Asa)\. [^"]*" is only \d+ x 48 points/,
  // a phone hears a finger 8 points above and below the pills of the HUD, and around the picture beside the hearts (hitSlop, which a browser does not know)
  /^"(Light|Luz): .*" is only \d+ x 44 points/,
  /^"[\d.,]+ (buttons|botones)" is only \d+ x 44 points/,
  /^"(What it can grow into|En quién se puede convertir)" is only (44 x 44|50 x 50) points/,
];
const beyond = async (game: Game): Promise<string[]> =>
  (await complaints(game.page, THUMB)).filter((what) => !FINE.some((fine) => fine.test(what)));

/**
 * Found, but in screens that somebody is building right now. Each one also stands in the "Where it stands" of its task. Whoever repairs it
 * deletes the line here; a repaired one that is still in this list makes nothing red. Nothing new comes in here for a finished screen.
 */
const WAITS: ReadonlyArray<readonly [task: string, screen: ScreenId, what: RegExp]> = [];
const waits = (screen: ScreenId, what: string): boolean =>
  WAITS.some(([, where, words]) => where === screen && words.test(what));

/** Goes through all screens as somebody, collects what is wrong everywhere, and says it at the end. */
async function goAs(
  game: Game,
  options: OpenOptions,
  look: (screen: ScreenId) => Promise<string[]>,
  before: () => Promise<unknown> = async () => {},
  among: readonly ScreenId[] = ALL_SCREENS,
): Promise<void> {
  // under three minutes here; the machines of GitHub are slower
  test.setTimeout(420_000);
  mkdirSync(SHOTS, { recursive: true });
  await game.open(openAs(options));
  await before();
  const wrong: string[] = [];
  const screens = wanted(test.info()).filter((id) => among.includes(id));
  await everywhere(game, screens, async (screen) => {
    const found = await look(screen);
    wrong.push(...found.filter((what) => !waits(screen, what)).map((what) => `${screen}: ${what}`));
    const later = [...new Set(found.filter((what) => waits(screen, what)))];
    if (later.length) console.log(`${screen}, waits for its task: ${later.join('; ')}`);
  });
  expect(wrong).toEqual([]);
}
const calm = (game: Game) => game.do((g) => g.stores.device.getState().change({ calmMotion: true }));

for (const locale of ['en', 'es'] as const)
  test(`large letters on a small phone, ${locale}`, everyScreen, async ({ game }) => {
    await goAs(
      game,
      { size: 'small', letters: 2 },
      async (screen) => {
        await settled(game);
        await shoot(game, `letters-${locale}`, screen);
        return [...(await beyond(game)), ...(await torn(front(game))), ...(await unreachable(front(game)))];
      },
      async () => {
        await calm(game);
        await speak(game, locale);
      },
    );
  });

/** Calm is not dead. What may still move, and why nobody gets dizzy from it. */
const MAY_MOVE: Partial<Record<ScreenId, string>> = {
  welcome: 'a third of the dust floats in the moonlight: specks of three points, slower than breath',
  encounter: 'the Mist drifts at a third of its speed. It says that somebody is in there',
  festival: 'a third of the confetti falls, once, when a festival is seen for the first time',
  gifts:
    'a hand shows how to shake the parcel, at two thirds of its speed. Whoever cannot read learns it from nobody else',
};
/** Pictures from the network, a sentence of Wick and what was just earned have come and gone: that takes four seconds at most. */
async function atRest(game: Game): Promise<void> {
  let before = await game.page.screenshot();
  for (let i = 0; i < 8; i++) {
    await game.page.waitForTimeout(500);
    const now = await game.page.screenshot();
    if (now.equals(before)) return;
    before = now;
  }
}
/** Two pictures with two seconds between them. What is not the same is named by what lies in the middle of the change. */
async function whatMoves(game: Game, first: Buffer): Promise<string[]> {
  await game.page.waitForTimeout(2_000);
  const second = await game.page.screenshot();
  if (first.equals(second)) return [];
  return game.page.evaluate(
    async (pictures) => {
      const [a, b] = (await Promise.all(
        pictures.map(async (data) => {
          const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
          const canvas = new OffscreenCanvas(picture.width, picture.height);
          const pen = canvas.getContext('2d')!;
          pen.drawImage(picture, 0, 0);
          return pen.getImageData(0, 0, picture.width, picture.height);
        }),
      )) as [ImageData, ImageData];
      let [left, top, right, bottom] = [a.width, a.height, -1, -1];
      for (let i = 0; i < a.data.length; i += 4) {
        const far = [0, 1, 2].some((c) => Math.abs(a.data[i + c]! - b.data[i + c]!) > 8);
        if (!far) continue;
        const [x, y] = [(i / 4) % a.width, Math.floor(i / 4 / a.width)];
        [left, right] = [Math.min(left, x), Math.max(right, x)];
        [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
      }
      if (right < 0) return [];
      const scale = a.width / innerWidth;
      const at = document.elementFromPoint((left + right) / 2 / scale, (top + bottom) / 2 / scale);
      const mark = at?.closest('[data-testid]')?.getAttribute('data-testid');
      const [w, h] = [Math.round((right - left) / scale), Math.round((bottom - top) / scale)];
      return [
        `something moves (${w} x ${h} points at ${Math.round(left / scale)}, ${Math.round(top / scale)}) near "${mark}"`,
      ];
    },
    [first.toString('base64'), second.toString('base64')],
  );
}
for (const [who, asks] of [
  ['the switch of the game', 'switch'],
  ['the phone asks for less motion', 'phone'],
] as const)
  test(`calm, ${who}`, everyScreen, async ({ game }) => {
    // the app asks the phone once, when it starts
    if (asks === 'phone') await game.page.emulateMedia({ reducedMotion: 'reduce' });
    await goAs(
      game,
      {},
      async (screen) => {
        await settled(game);
        await atRest(game);
        const first = await shoot(game, `calm-${asks}`, screen);
        return MAY_MOVE[screen] ? [] : whatMoves(game, first);
      },
      async () => {
        if (asks === 'switch') await calm(game);
      },
    );
  });

test('one hand, the left, with big buttons', everyScreen, async ({ game }) => {
  await goAs(
    game,
    { size: 'wide' },
    async (screen) => {
      const wrong: string[] = [];
      for (const locale of ['en', 'es'] as const) {
        await speak(game, locale);
        await settled(game);
        if (locale === 'es') await shoot(game, 'left', screen);
        wrong.push(...(await beyond(game)), ...(await torn(front(game))));
      }
      return [...wrong, ...(await unreachable(front(game)))];
    },
    () =>
      game.do((g) =>
        g.stores.device.getState().change({ bigButtons: true, leftHanded: true, readAloud: true, calmMotion: true }),
      ),
  );
});

/** What a screen reader says, one line for each stop of the finger. */
async function heard(game: Game): Promise<string> {
  // a phone says "selected" also for a button. Browsers know another word for that
  const chosen = (from: string, to: string) =>
    front(game).evaluate(
      (layer, [old, fresh]) => {
        for (const one of layer.querySelectorAll(`[role=button][${old}=true]`)) {
          one.setAttribute(fresh!, 'true');
          one.removeAttribute(old!);
        }
      },
      [from, to],
    );
  await chosen('aria-selected', 'aria-pressed');
  const text = await front(game).ariaSnapshot();
  await chosen('aria-pressed', 'aria-selected');
  return text;
}
const CONTROL = /^\s*- '?(button|link|switch|checkbox|radio|tab|slider|menuitem|textbox)\b(?: "((?:[^"\\]|\\.)*)")?/;
function hardToHear(text: string): string[] {
  const lines = text.split('\n');
  const wrong: string[] = [];
  if (!lines.some((line) => /^\s*- '?heading "/.test(line))) wrong.push('nothing says where I am: there is no heading');
  let before: string | undefined;
  /** How far in the last line with a name stands. A phone reads what has a name as a whole, and nothing of what lies inside. */
  let inside = Number.POSITIVE_INFINITY;
  for (const line of lines) {
    const depth = line.search(/\S/);
    if (depth <= inside)
      inside = /^\s*- '?(img|button|link|checkbox|radio|tab|switch) "/.test(line) ? depth : Number.POSITIVE_INFINITY;
    if (depth <= inside && /^\s*- (img|image)\s*:?$/.test(line)) wrong.push('a picture without a name');
    const control = CONTROL.exec(line);
    if (!control) continue;
    const [, role, name] = control;
    if (!name) wrong.push(`a ${role} without a name`);
    else if (name === before) wrong.push(`two controls in a row are called "${name}"`);
    before = name;
  }
  return wrong;
}
test('ears only', everyScreen, async ({ game }) => {
  await goAs(game, {}, async (screen) => {
    const wrong: string[] = [];
    for (const locale of ['en', 'es'] as const) {
      await speak(game, locale);
      await settled(game);
      const text = await heard(game);
      writeFileSync(join(SHOTS, `ears-${locale}.${screen}.txt`), text);
      wrong.push(...hardToHear(text));
    }
    return wrong;
  });
});

test('eyes without colours', everyScreen, async ({ game }) => {
  const eyes = await game.page.context().newCDPSession(game.page);
  await eyes.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' });
  await goAs(game, {}, async (screen) => {
    await settled(game);
    await shoot(game, 'grey', screen);
    return [];
  });
});

// it touches a few hundred things twice, so it goes in parts: each of them is one start of the app, and may go to another machine
const HANDS = 4;
for (let hand = 0; hand < HANDS; hand++) {
  const mine = ALL_SCREENS.filter((_, i) => i % HANDS === hand);
  test(`a quick finger, part ${hand + 1} of ${HANDS}`, { tag: mine.map((id) => `@${id}`) }, async ({ game }) => {
    // a page of the internet opens outside of the app
    game.page.context().on('page', (page) => void page.close());
    await goAs(
      game,
      {},
      (screen) => quickFinger(game, screen),
      () => calm(game),
      mine,
    );
  });
}

test('a phone that is folded while they play', everyScreen, async ({ game }) => {
  await goAs(
    game,
    { size: 'closed' },
    async (screen) => {
      const wrong: string[] = [];
      const look = async (size: 'closed' | 'book' | 'square'): Promise<void> => {
        await game.page.setViewportSize(SIZES[size]);
        await settled(game);
        await shoot(game, `fold-${size}`, screen);
        wrong.push(...(await beyond(game)).map((what) => `${size}, ${what}`));
      };
      await look('closed');
      const typed = await front(game).locator('input:visible').all();
      for (const field of typed) if ((await field.inputValue()) === '') await field.fill('lantern');
      const written = await front(game)
        .locator('input')
        .evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));
      // a browser holds the place by itself, a phone does not
      await front(game).evaluate((layer) => {
        for (const one of layer.querySelectorAll<HTMLElement>('*'))
          if (['auto', 'scroll'].includes(getComputedStyle(one).overflowY)) one.style.overflowAnchor = 'none';
      });
      const place = await scrollTo(game, 0.6);
      // the finger is gone before anybody folds: in the same picture the app would never hear of the way
      await game.page.waitForTimeout(250);
      await look('book');
      await look('square');
      await game.page.setViewportSize(SIZES.closed);
      await settled(game);
      if ((await game.state()).screen !== screen) wrong.push(`afterwards "${(await game.state()).screen}" is open`);
      const left = await front(game)
        .locator('input')
        .evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));
      if (left.join() !== written.join())
        wrong.push(`typed was "${written.join()}", and now there is "${left.join()}"`);
      const now = await scrollTo(game);
      if (Math.abs(now - place) > 60) wrong.push(`the list has jumped from ${place} to ${now}`);
      return wrong;
    },
    () => calm(game),
  );
});
/** Moves the longest list of the page to a share of its way, and says where it is. */
const scrollTo = (game: Game, share?: number): Promise<number> =>
  front(game).evaluate((layer, to) => {
    const lists = [...layer.querySelectorAll<HTMLElement>('*')].filter(
      (one) => ['auto', 'scroll'].includes(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight + 1,
    );
    const longest = lists.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    if (!longest) return 0;
    if (to !== undefined) longest.scrollTop = (longest.scrollHeight - longest.clientHeight) * to;
    return Math.round(longest.scrollTop);
  }, share);
