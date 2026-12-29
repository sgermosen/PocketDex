/** The short ways that other tests take: friends, stages and won Cheer-Offs. And the pictures of goals and rewards. */

import { signUp } from './support/family.ts';
import { expect, test } from './support/game.ts';
import { goToStage, makeFriends, STRONG, STRONG_TEAM, winCheerOff } from './support/journey.ts';

test('jumps to a Cheer-Off, wins it and stands in front of the next stage', async ({ game }) => {
  await game.open({ age: 'kid' });
  const [first, second] = await makeFriends(game, ['fortling', 'soxolo']);
  await goToStage(game, 'ch-04', { ready: true });
  await winCheerOff(game, 'ch-04');
  // everything of it was saved like something that was really played
  await game.reopen();
  const { player } = await game.state();
  expect(player.realm).toBe('cozy-hollow');
  expect(player.realms['cozy-hollow']).toMatchObject({ stage: 4, stages: { 'ch-04': { cleared: true } } });
  expect(player.team).toEqual([first, second]);
  expect(player.creatures[first!]).toMatchObject({ speciesId: 'fortling', origin: 'starter' });
});

test('jumps into another globe, and a family takes it over', async ({ game }) => {
  await game.open({ age: 'adult' });
  await goToStage(game, 'bw-01');
  const { player } = await game.state();
  expect(player.realm).toBe('backyard-wilds');
  expect(player.realms['cozy-hollow']).toMatchObject({ cleared: true, stage: 12 });
  expect(player.realms['backyard-wilds']).toMatchObject({ unlocked: true, stage: 0 });
  await signUp(game);
  const { player: member } = await game.state();
  expect(member).toMatchObject({ guest: false, realm: 'backyard-wilds' });
  expect(member.realms['cozy-hollow']).toMatchObject({ cleared: true });
});

test('wins the very last Cheer-Off, and can stand behind it', async ({ game }) => {
  await game.open({ age: 'adult' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await goToStage(game, 'dl-12', { ready: true });
  await winCheerOff(game, 'dl-12');
  const last = (await game.state()).player;
  expect(last.realms[last.realm]).toMatchObject({ stage: 11, cleared: false });
  expect(last.personal.some(({ stageId }) => stageId === 'dl-12')).toBe(true);

  await goToStage(game, 'dl-12', { done: true });
  const { realms } = (await game.state()).player;
  expect(Object.values(realms).every(({ cleared }) => cleared)).toBe(true);
});

for (const width of [390, 320])
  test(`goals and rewards are understood without reading, ${width} points wide`, async ({ game, page }) => {
    // the whole list in one picture
    await page.setViewportSize({ width, height: 2_200 });
    await game.open();
    await game.do((g) => g.nav.push('gallery', { page: 'pieces' }));
    const title = game.text('Goals and rewards');
    await title.evaluate((one) => one.scrollIntoView({ block: 'start' }));
    // a row is one thing for a screen reader: what to do, how far it is, and that it is done
    await expect(page.getByLabel('Help 2 Brumigos. 2 of 2. Done')).toBeVisible();
    await expect(page.getByLabel(/^Walk 800\sm\. 450\sm of 800\sm\.$/)).toBeVisible();
    await expect(page.getByLabel('Somebody is waiting for you')).toBeVisible();
    await game.picture(`goals-${width}`);
  });
