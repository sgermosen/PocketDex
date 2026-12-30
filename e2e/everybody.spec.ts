/**
 * Every screen of the app, tried as different people. The way through the screens is in support/everybody.ts.
 *
 *   npm run e2e -- everybody                       everybody, everywhere
 *   npm run e2e -- everybody -g garden             one screen as all of them
 *   npm run e2e -- everybody -g "ears only"        one of them everywhere
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createTranslator } from '@game/i18n';
import type { Locator, TestInfo } from '@playwright/test';
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import type { Place } from './support/everybody.ts';
import { ALL_SCREENS, everywhere, front, openAs } from './support/everybody.ts';
import { complaints, THUMB, torn, unreachable } from './support/friendly.ts';
import type { Game, OpenOptions } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { hardToHear } from './support/hearing.ts';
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
/** What a person would complain about, from the top of the page to its end: `complaints` sees only what is in the picture. */
async function beyond(game: Game): Promise<string[]> {
  const found = new Set<string>();
  const place = await scrollTo(game);
  for (let from = 0, last = -1; from !== last && found.size < 40; ) {
    for (const what of await complaints(game.page, THUMB)) if (!FINE.some((fine) => fine.test(what))) found.add(what);
    last = from;
    from = await scrollOn(game);
  }
  await scrollBack(game, place);
  return [...found];
}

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
  look: (screen: ScreenId, place: Place) => Promise<string[]>,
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
  await everywhere(game, screens, async (screen, place) => {
    const found = await look(screen, place);
    wrong.push(...found.filter((what) => !waits(screen, what)).map((what) => `${place}: ${what}`));
    const later = [...new Set(found.filter((what) => waits(screen, what)))];
    if (later.length) console.log(`${place}, waits for its task: ${later.join('; ')}`);
  });
  expect(wrong).toEqual([]);
}
const calm = (game: Game) => game.do((g) => g.stores.device.getState().change({ calmMotion: true }));

for (const [what, person, locale, size, letters] of [
  ['large letters on a small phone, en', 'letters-en', 'en', 'small', 2],
  ['large letters on a small phone, es', 'letters-es', 'es', 'small', 2],
  // no rule for a narrow phone helps here, and the words of Spanish are the longer ones
  ['letters a step larger on the most common phone', 'common-es', 'es', 'android', 1.3],
] as const)
  test(what, everyScreen, async ({ game }) => {
    await goAs(
      game,
      { size, letters },
      async (_, place) => {
        await settled(game);
        await shoot(game, person, place);
        return [...(await beyond(game)), ...(await torn(front(game))), ...(await unreachable(front(game)))];
      },
      async () => {
        await calm(game);
        await speak(game, locale);
      },
    );
  });

/** The words that say why a grown-up is asked are the only thing that gives way there, and one line of them says nothing. */
test('large letters and the question for grown-ups on the smallest phone', async ({ game }) => {
  mkdirSync(SHOTS, { recursive: true });
  await game.open(openAs({ size: 'small' }));
  await calm(game);
  const phone = await game.page.context().newCDPSession(game.page);
  for (const [letters, bar, locale] of [
    [1.3, 0, 'en'],
    [1.3, 0, 'es'],
    // a phone that keeps an edge at the top and at the bottom for itself. With usual letters the question was larger there, and its reason one line
    [1, 24, 'es'],
    [2, 24, 'en'],
    [2, 24, 'es'],
  ] as const) {
    await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: bar, bottom: bar } });
    await game.do((g, times) => g.letters(times), letters);
    await speak(game, locale);
    const reason = createTranslator(locale)('shell.door.stillHere');
    await game.do((g, why) => {
      g.grownUp('ask');
      void g.ask(why);
    }, reason);
    const question = game.page.getByTestId('grown-up-question');
    await expect(question).toBeVisible();
    await settled(game);
    await shoot(game, `letters-${locale}`, `question${bar ? `-bars-${letters}` : ''}`);
    const words = question.getByText(reason);
    expect(await linesInSight(words), 'lines of the reason that can be read').toBeGreaterThanOrEqual(2);
    // only grown-ups press these keys
    expect([...(await complaints(game.page, { child: 48, grownUp: 48 })), ...(await torn(question))]).toEqual([]);
    // the window of the reason would cut a title that is too wide, and nobody would complain
    const title = question.getByText(createTranslator(locale)('common.button.askGrownUp'));
    await expect(title).toBeInViewport({ ratio: 1 });
    for (const id of ['grown-up-sum', 'grown-up-answer', 'grown-up-key-sign-check', 'grown-up-cancel'])
      await expect(game.page.getByTestId(id)).toBeInViewport({ ratio: 1 });
    // what an ear hears between the reason and the keys: the numbers, and what was typed
    await game.page.getByTestId('grown-up-key-7').click();
    await expect(question.getByLabel(/ × .*\. 7$/)).toBeVisible();
    await game.page.getByTestId('grown-up-cancel').click();
    await expect(question).toHaveCount(0);
  }
});
/** Whole lines of a text that lie in the window it scrolls in. */
const linesInSight = (words: Locator): Promise<number> =>
  words.evaluate((element) => {
    let window = element.parentElement!;
    while (!['auto', 'scroll'].includes(getComputedStyle(window).overflowY)) window = window.parentElement!;
    const { top, bottom } = window.getBoundingClientRect();
    const all = document.createRange();
    all.selectNodeContents(element);
    const seen = [...all.getClientRects()].filter((line) => line.top > top - 1 && line.bottom < bottom + 1);
    return new Set(seen.map((line) => Math.round(line.top))).size;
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
/**
 * Pictures from two seconds. Never at the same distance: what comes and goes ten times in two seconds looks the same after two seconds.
 * Each look may meet the light half of a flicker by chance, all ten of them do not. What is not the same is named by what lies in the middle of the change.
 */
const LOOKS_MS = [130, 270, 90, 310, 170, 230, 70, 290, 110, 330];
async function whatMoves(game: Game, first: Buffer, may: boolean): Promise<string[]> {
  for (const ms of LOOKS_MS) {
    await game.page.waitForTimeout(ms);
    const wrong = await difference(game, first, await game.page.screenshot(), may);
    if (wrong.length) return wrong;
  }
  return [];
}
/** may = something moves here, and is allowed to. A large part of the picture that gets much lighter or darker is a flash all the same. */
async function difference(game: Game, first: Buffer, second: Buffer, may: boolean): Promise<string[]> {
  if (first.equals(second)) return [];
  return game.page.evaluate(
    async ({ pictures, may, share }) => {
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
      const light = (from: ImageData, i: number) =>
        0.3 * from.data[i]! + 0.59 * from.data[i + 1]! + 0.11 * from.data[i + 2]!;
      let flashed = 0;
      for (let i = 0; i < a.data.length; i += 4) {
        const far = [0, 1, 2].some((c) => Math.abs(a.data[i + c]! - b.data[i + c]!) > 8);
        if (!far) continue;
        if (Math.abs(light(a, i) - light(b, i)) > 40) flashed++;
        const [x, y] = [(i / 4) % a.width, Math.floor(i / 4 / a.width)];
        [left, right] = [Math.min(left, x), Math.max(right, x)];
        [top, bottom] = [Math.min(top, y), Math.max(bottom, y)];
      }
      if (right < 0 || (may && flashed < share * a.width * a.height)) return [];
      const scale = a.width / innerWidth;
      const at = document.elementFromPoint((left + right) / 2 / scale, (top + bottom) / 2 / scale);
      const mark = at?.closest('[data-testid]')?.getAttribute('data-testid');
      const [w, h] = [Math.round((right - left) / scale), Math.round((bottom - top) / scale)];
      return [
        `something moves (${w} x ${h} points at ${Math.round(left / scale)}, ${Math.round(top / scale)}) near "${mark}"`,
      ];
    },
    { pictures: [first.toString('base64'), second.toString('base64')], may, share: FLASH },
  );
}
/** So much of the picture may change its light where something is allowed to move. The guides against photosensitive epilepsy begin at a quarter. */
const FLASH = 0.05;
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
      async (screen, place) => {
        await settled(game);
        await atRest(game);
        const first = await shoot(game, `calm-${asks}`, place);
        const may = !!MAY_MOVE[screen];
        if (!(await whatMoves(game, first, may)).length) return [];
        // something has come once and is allowed to go again: the drawing beside the camera stays for three seconds, and a tip needs twenty until it
        // comes, when a slow machine is still there. What goes on moving is found again
        await game.page.waitForTimeout(5_000);
        await atRest(game);
        return whatMoves(game, await game.page.screenshot(), may);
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
    async (_, place) => {
      const wrong: string[] = [];
      for (const locale of ['en', 'es'] as const) {
        await speak(game, locale);
        await settled(game);
        if (locale === 'es') await shoot(game, 'left', place);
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
test('ears only', everyScreen, async ({ game }) => {
  await goAs(game, {}, async (_, place) => {
    const wrong: string[] = [];
    for (const locale of ['en', 'es'] as const) {
      await speak(game, locale);
      await settled(game);
      const text = await heard(game);
      writeFileSync(join(SHOTS, `ears-${locale}.${place}.txt`), text);
      wrong.push(...hardToHear(text));
    }
    return wrong;
  });
});

test('eyes without colours', everyScreen, async ({ game }) => {
  const eyes = await game.page.context().newCDPSession(game.page);
  await eyes.send('Emulation.setEmulatedVisionDeficiency', { type: 'achromatopsia' });
  await goAs(game, {}, async (_, place) => {
    await settled(game);
    await shoot(game, 'grey', place);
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
      (screen, place) => quickFinger(game, screen, place),
      () => calm(game),
      mine,
    );
  });
}

const FOLDS = ['closed', 'book', 'square'] as const;
const fold = async (game: Game, size: (typeof FOLDS)[number]): Promise<void> => {
  await game.page.setViewportSize(SIZES[size]);
  await settled(game);
};
/** Nobody scrolls in between: whoever does has chosen another place, and the app is right to keep that one. */
test('a phone that is folded while they play', everyScreen, async ({ game }) => {
  await goAs(
    game,
    { size: 'closed' },
    async (screen) => {
      const wrong: string[] = [];
      await fold(game, 'closed');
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
      const stood = await scrollTo(game, 0.6);
      // the finger is gone before anybody folds: in the same picture the app would never hear of the way
      await game.page.waitForTimeout(250);
      for (const size of ['book', 'square', 'closed'] as const) {
        await fold(game, size);
        // longer than the app holds its place after a fold: whoever plays leaves the phone open for a while
        await game.page.waitForTimeout(300);
      }
      if ((await game.state()).screen !== screen) wrong.push(`afterwards "${(await game.state()).screen}" is open`);
      const left = await front(game)
        .locator('input')
        .evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value));
      if (left.join() !== written.join())
        wrong.push(`typed was "${written.join()}", and now there is "${left.join()}"`);
      const now = await scrollTo(game);
      if (Math.abs(now - stood) > 60) wrong.push(`the list has jumped from ${stood} to ${now}`);
      return wrong;
    },
    () => calm(game),
  );
});
test('a phone that folds: closed, open like a book, and bent', everyScreen, async ({ game }) => {
  await goAs(
    game,
    { size: 'closed' },
    async (_, place) => {
      const wrong: string[] = [];
      for (const size of FOLDS) {
        await fold(game, size);
        await shoot(game, `fold-${size}`, place);
        wrong.push(...(await beyond(game)).map((what) => `${size}, ${what}`));
      }
      await fold(game, 'closed');
      return wrong;
    },
    () => calm(game),
  );
});

/** Lays something bad at the end of a page, below everything that can be seen at once. It comes back when the page is opened anew. */
const spoil = (game: Game, screen: ScreenId, bad: string): Promise<void> =>
  game.page.evaluate(
    ({ screen, bad }) => {
      const world = globalThis as { __spoiled?: ReturnType<typeof setInterval> };
      clearInterval(world.__spoiled);
      for (const old of document.querySelectorAll('.spoiled')) old.remove();
      const lay = (): void => {
        const page = document.querySelector(`[data-testid="screen-${screen}"]:not([aria-hidden=true])`);
        const rows = page?.querySelectorAll('[role=button],[role=heading]');
        const last = rows?.[rows.length - 1];
        if (!last || page?.querySelector('.spoiled')) return;
        const box = document.createElement('div');
        box.className = 'spoiled';
        box.innerHTML = bad;
        last.parentElement!.append(box);
        for (const one of box.querySelectorAll<HTMLElement>('[data-does]')) {
          const does = one.dataset.does;
          const start = performance.now();
          const now = () => performance.now() - start;
          if (does === 'flicker')
            setInterval(() => {
              one.style.opacity = Math.floor(now() / 100) % 2 ? '1' : '0';
            }, 25);
          if (does === 'slide')
            setInterval(() => {
              one.style.transform = `translateX(${6 * Math.sin((now() / 1_000) * Math.PI)}px)`;
            }, 25);
          if (does === 'asks')
            one.onclick = () => {
              const next = one.cloneNode(true) as HTMLElement;
              next.onclick = () => next.replaceWith('Everything is gone');
              one.replaceWith(next);
              box.append('Shall everything go?');
            };
        }
      };
      lay();
      world.__spoiled = setInterval(lay, 50);
    },
    { screen, bad },
  );
/** A machine that is always green is worse than none. So everything that it has to see is done wrong here, one thing after the other. */
test('it says no: every kind of mistake is found, also at the lower end of a page', async ({ game }) => {
  test.setTimeout(180_000);
  await game.open(openAs({ size: 'small' }));
  await calm(game);
  const block = (style: string, inside = '') => `<div style="width:60px;height:60px;${style}">${inside}</div>`;
  const cases: Array<[what: string, bad: string, look: () => Promise<string[]>, says: RegExp]> = [
    [
      'a button of 30 points',
      '<div role="button" aria-label="Tiny" style="width:30px;height:30px"></div>',
      () => beyond(game),
      /"Tiny" is only 30 x 30 points/,
    ],
    [
      'a button without a name',
      '<div role="button" style="width:60px;height:60px"></div>',
      () => beyond(game),
      /a control without a name/,
    ],
    [
      'a text that is cut',
      block('height:20px;overflow:hidden;white-space:nowrap;font-size:16px', 'Whispering Marmalade'),
      () => beyond(game),
      /a text is cut: "Whispering/,
    ],
    [
      'letters that nobody can read',
      block('font-size:9px', 'tiny'),
      () => beyond(game),
      /too small to read \(9 px\): "tiny"/,
    ],
    [
      'a word that is torn apart',
      block('overflow-wrap:anywhere;font-size:20px', 'Wardrobes'),
      () => torn(front(game)),
      /"Wardrobes" is torn apart/,
    ],
    [
      'a word that ends a line behind its hyphen',
      block('width:100px;font-size:20px', 'For your grown-ups'),
      () => torn(front(game)),
      /"grown-ups" is torn apart/,
    ],
    [
      'a question mark alone in its line',
      block('width:9.5ch;overflow-wrap:anywhere;font:20px monospace', 'caminamos?'),
      () => torn(front(game)),
      /"caminamos\?" is torn apart/,
    ],
    [
      'a button that nobody can reach',
      '<div style="height:60px;overflow:hidden"><div role="button" aria-label="Far" style="margin-top:90px;height:60px"></div></div>',
      () => unreachable(front(game)),
      /"Far"/,
    ],
  ];
  const quiet: string[] = [];
  await everywhere(game, ['credits', 'trades'], async (screen) => {
    if (screen === 'credits')
      for (const [what, bad, look, says] of cases) {
        await spoil(game, screen, bad);
        await settled(game);
        if (!says.test((await look()).join('\n'))) quiet.push(what);
      }
    else {
      const still = async (): Promise<string[]> => {
        await settled(game);
        return whatMoves(game, await game.page.screenshot(), false);
      };
      await spoil(game, screen, '');
      await atRest(game);
      expect(await still(), 'nothing moves before it is spoiled').toEqual([]);
      for (const does of ['flicker', 'slide']) {
        await spoil(game, screen, block('background:#d33', '').replace('<div', `<div data-does="${does}"`));
        if (!/something moves/.test((await still()).join())) quiet.push(does);
      }
      const asks = '<div role="button" aria-label="Yes" data-does="asks" style="width:60px;height:60px"></div>';
      await spoil(game, screen, asks);
      await settled(game);
      const answered = (await quickFinger(game, screen, screen)).join();
      if (!answered.includes('the second touch of "Yes" lands on "Yes"'))
        quiet.push('a question that is answered twice');
    }
  });
  expect(quiet, 'nobody has said a word about').toEqual([]);
});

/** Moves the longest list of the page to a share of its way, or on by a part of its window, and says where it is. */
const scroll = (game: Game, to: { share?: number; by?: number; at?: number }): Promise<number> =>
  front(game).evaluate((layer, { share, by, at }) => {
    const lists = [...layer.querySelectorAll<HTMLElement>('*')].filter(
      (one) => ['auto', 'scroll'].includes(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight + 1,
    );
    const longest = lists.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    if (!longest) return 0;
    if (share !== undefined) longest.scrollTop = (longest.scrollHeight - longest.clientHeight) * share;
    if (by !== undefined) longest.scrollTop += longest.clientHeight * by;
    if (at !== undefined) longest.scrollTop = at;
    return Math.round(longest.scrollTop);
  }, to);
const scrollTo = (game: Game, share?: number): Promise<number> => scroll(game, share === undefined ? {} : { share });
/** What a long list has not drawn yet needs a moment. */
async function scrollOn(game: Game): Promise<number> {
  const at = await scroll(game, { by: 0.7 });
  await game.page.waitForTimeout(120);
  return at;
}
const scrollBack = async (game: Game, at: number): Promise<void> => {
  await scroll(game, { at });
  await game.page.waitForTimeout(60);
};
