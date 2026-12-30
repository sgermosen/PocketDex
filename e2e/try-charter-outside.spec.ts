/** Scratch: the five points "Seen from outside" of T-038, looked at in the running game. */
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { largeLetters } from './support/evening.ts';
import { makeFriends, notesAreGone } from './support/journey.ts';

const part = (game: Game, id: string | RegExp) => game.page.getByTestId(id).filter({ visible: true });
const box = async (game: Game, id: string) => {
  const one = await part(game, id).last().boundingBox();
  return one ? [one.x, one.y, one.width, one.height].map(Math.round).join(' ') : 'not there';
};

test('the sleeping globe on the smallest phone', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', size: 'small' });
  await makeFriends(game, ['snoozle']);
  await notesAreGone(game);
  for (const letters of [1, 1.3, 2]) {
    if (letters > 1) await largeLetters(game, letters);
    for (const tongue of ['en', 'es'] as const) {
      await game.do((g, locale) => g.stores.device.getState().change({ locale }), tongue);
      await game.settled();
      const middle = await game.page.evaluate(() => {
        const at = (id: string) => [...document.querySelectorAll(`[data-testid="${id}"]`)].at(-1)?.getBoundingClientRect();
        const say = (one?: DOMRect) => one && [one.x, one.y, one.width, one.height].map(Math.round).join(' ');
        return { globe: say(at('flat-globe')), quests: say(at('quests')), bag: say(at('bag')), go: say(at('start-walk')) };
      });
      console.log(`¶ asleep, letters ${letters}, ${tongue}:`, JSON.stringify(middle));
      await game.photo(`asleep-${letters}-${tongue}`);
    }
  }
});

for (const size of ['small', 'phone'] as const)
  test(`with the 3D picture: who stands under a round button, ${size}`, async ({ game }) => {
    test.setTimeout(400_000);
    await game.open({ age: 'kid', size });
    await game.do(async (g) => {
      g.run({ type: 'flag', key: 'tip:map', value: 1 });
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      await g.walk(60, 45);
    });
    await game.reopen({ stage: true });
    await game.do((g) => g.move('steps'));
    await game.everythingOnStage();
    let worst = { share: 0, name: '' };
    for (const [turn, heading] of [0, 45, 90, 135, 180, 225, 270, 315].entries()) {
      await game.do((g, h) => g.walk(14, h), heading);
      await game.everythingOnStage({ longer: 1.5 });
      const seen = await game.do((g) => g.touchables().map(({ tap, x, y }) => ({ on: tap.on, key: 'key' in tap ? tap.key : '', x: Math.round(x), y: Math.round(y) })));
      const buttons = await game.page.evaluate(() =>
        ['ways', 'bag', 'quests', 'festival', 'on-our-table'].flatMap((id) => {
          const one = [...document.querySelectorAll(`[data-testid="${id}"]`)].at(-1)?.getBoundingClientRect();
          return one ? [{ id, x: Math.round(one.x + one.width / 2), y: Math.round(one.y + one.height / 2), r: Math.round(one.width / 2) }] : [];
        }),
      );
      const { width, height } = SIZES[size];
      const inPicture = seen.filter(({ on, x, y }) => (on === 'creature' || on === 'well') && x > 0 && x < width && y > 0 && y < height);
      const covered = inPicture.flatMap((one) => buttons.filter((b) => Math.hypot(b.x - one.x, b.y - one.y) < b.r + 12).map((b) => `${one.on} ${one.key} under ${b.id}`));
      console.log(`¶ ${size}, heading ${heading}: in the picture ${JSON.stringify(inPicture)}; buttons ${JSON.stringify(buttons)}; covered ${JSON.stringify(covered)}`);
      if (covered.length > worst.share || turn === 0) {
        worst = { share: covered.length, name: `${heading}` };
        await game.photo(`under-a-button-${size}-${heading}`);
      }
    }
  });

test('a friend moves in while the album is open', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', size: 'small' });
  await game.do((g) => g.nav.reset('album'));
  await game.at('album');
  await game.settled();
  for (const [size, letters] of [
    ['small', 1],
    ['small', 2],
    ['phone', 1],
    ['android', 1],
    ['tablet', 1],
  ] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await game.do((g, times) => g.letters(times), letters);
    await game.settled();
    await game.do((g) => g.give([{ type: 'creature', speciesId: 'drippopotamus' }]));
    await expect(part(game, 'toast')).toBeVisible();
    await game.page.waitForTimeout(700);
    const said = { toast: await box(game, 'toast'), first: await box(game, 'bookmark-cozy-hollow'), next: await box(game, 'page-next') };
    console.log(`¶ album, ${size}, letters ${letters}:`, JSON.stringify(said));
    await game.photo(`album-note-${size}-${letters}`);
    await expect(part(game, 'toast')).toHaveCount(0, { timeout: 60_000 });
  }
});

test('every row of tabs with words, in large letters on the smallest phone', async ({ game }) => {
  test.setTimeout(400_000);
  await game.open({ age: 'kid', size: 'small' });
  const [a] = await makeFriends(game, ['snoozle', 'fortling', 'plumpo', 'flaplet', 'blockle', 'mallowink', 'soxolo']);
  await notesAreGone(game);
  await game.do((g) => g.parent(true));
  for (const letters of [1, 1.3, 2]) {
    if (letters > 1) await largeLetters(game, letters);
    for (const tongue of ['en', 'es'] as const) {
      await game.do((g, locale) => g.stores.device.getState().change({ locale }), tongue);
      for (const screen of ['garden', 'shop', 'photo', 'safety', 'report', 'globe'] as const) {
        await game.do((g, [to, uid]) => {
          if (to === 'photo') g.nav.push('photo', { uids: [uid] });
          else if (to === 'garden' || to === 'globe') g.nav.reset(to);
          else g.nav.push(to);
        }, [screen, a!] as const);
        await game.settled();
        if (screen === 'garden') await part(game, 'everybody').first().click().catch(() => undefined);
        await game.settled();
        const tabs = await game.page.evaluate(() =>
          [...document.querySelectorAll('[role=tab]')]
            .filter((one) => one.checkVisibility() && one.textContent)
            .map((one) => {
              const line = [...one.querySelectorAll('div,span')].filter((x) => x.childElementCount === 0 && x.textContent).at(-1) as HTMLElement | undefined;
              return line ? `${line.textContent} ${line.style.fontSize || getComputedStyle(line).fontSize} ${line.scrollWidth > line.clientWidth + 1 ? 'CUT' : 'whole'}` : one.textContent;
            }),
        );
        console.log(`¶ tabs, ${screen}, letters ${letters}, ${tongue}:`, JSON.stringify(tabs));
        if (letters !== 1.3) await game.photo(`tabs-${screen}-${letters}-${tongue}`);
        if (screen !== 'garden' && screen !== 'globe') await game.do((g) => g.nav.back());
      }
    }
  }
});
