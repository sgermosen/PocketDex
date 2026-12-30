/**
 * A phone lays every screen out as this browser does, in which they are built and looked at. React Native has habits of its own (docs/ARCHITECTURE.md,
 * section 3), and one of them once emptied the page on which a family puts its globe. No picture had shown it.
 *
 *   npm run e2e -- phone-layout
 */
import type { ScreenId } from '../apps/mobile/src/contracts/nav.ts';
import { ALL_SCREENS, everywhere, openAs } from './support/everybody.ts';
import { expect, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';

test.describe.configure({ mode: 'parallel' });

/**
 * Found, but in a file that somebody is working on. Each one also stands in "Where it stands" of its task. Whoever repairs it deletes the line here;
 * a repaired one that is still in this list makes nothing red.
 */
const WAITS: ReadonlyArray<readonly [task: string, screen: ScreenId, what: RegExp]> = [];
const waits = (screen: ScreenId, what: string): boolean =>
  WAITS.some(([, where, words]) => where === screen && words.test(what));

const PARTS = 4;
for (let part = 1; part <= PARTS; part++)
  test(`a phone lays every screen out as it is here, ${part} of ${PARTS}`, async ({ game }) => {
    test.setTimeout(420_000);
    // the hardest case: hardly any button is only as high as it has to be at least, and the words need every point
    await game.open(openAs({ size: 'small', letters: 2 }));
    const unlike: string[] = [];
    const mine = ALL_SCREENS.filter((_, i) => i % PARTS === part - 1);
    await everywhere(game, mine, async (screen) => {
      await game.settled(500);
      const found = await unlikeOnAPhone(game.page);
      unlike.push(...found.filter((what) => !waits(screen, what)).map((what) => `${screen}: ${what}`));
    });
    expect(unlike).toEqual([]);
  });

test('what a phone would lay out in another way is found: the page of the globe without the rule of the toys', async ({
  game,
}) => {
  await game.open(openAs({ size: 'phone' }));
  await everywhere(game, ['placeGlobe'], async () => {
    await game.settled(500);
    expect(await unlikeOnAPhone(game.page)).toEqual([]);
    const [empty, ...more] = await unlikeOnAPhone(game.page, { toys: false });
    expect(empty).toMatch(/^"Where the globe stands.* points higher on a phone than here$/);
    expect(more).toEqual([]);
  });
});

test('a line that is higher than its box is found: the level on the badge as it was with the largest letters', async ({
  game,
}) => {
  await game.open({ size: 'phone' });
  await game.at('globe');
  await game.settled(500);
  const level = game.page.getByTestId('hud-keeper').locator('[dir="auto"]');
  const said = async (line: number): Promise<string[]> => {
    await level.evaluate((number, line) => {
      number.style.lineHeight = `${line}px`;
    }, line);
    return (await unlikeOnAPhone(game.page)).map((what) => what.replace(/^"\d+" \(.*KeeperMedallion.*\) is/, 'It is'));
  };
  expect(await said(28.5)).toEqual(['It is a dot on a phone: its box is 5.6 points lower than its line']);
  // the badge has room for 23 points: 60.4 pixels, and Android needs 61 for this line
  expect(await said(23)).toEqual(['It is a dot on a phone: its box is 0.2 points lower than its line']);
  expect(await said(22)).toEqual([]);
});
