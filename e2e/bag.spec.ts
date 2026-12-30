/** The bag: a touch is a look, the button does something, and whatever makes no sense now says so and stays inside. */
import { content } from '@game/content';
import { largeLetters } from './support/evening.ts';
import { complaints } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { goToStage, makeFriends } from './support/journey.ts';
import { listen } from './support/voice.ts';

const MAY = '2026-05-25T15:00';
const EVERYTHING = Object.fromEntries(content.items.map(({ id }, i) => [id, (i % 3) + 1]));

const player = async (game: Game) => (await game.state()).player;
const fill = (game: Game, bag: Record<string, number>) =>
  game.do((g, things) => g.stores.game.setState(({ player: before }) => ({ player: { ...before, bag: things } })), bag);
const lantern = (game: Game, light: number) =>
  game.do(
    (g, current) =>
      g.stores.game.setState(({ player: before }) => ({
        player: { ...before, light: { ...before.light, current } },
      })),
    light,
  );
const open = (game: Game, item?: string) => game.do((g, id) => g.nav.push('bag', id ? { item: id } : undefined), item);
const walk = (game: Game) => game.do((g) => g.run({ type: 'outing.start', together: true }));
const pick = (game: Game, id: string) => game.page.getByTestId(`thing-${id}`).click();
/** One note after the other says who has moved in. They would lie on the pictures. */
async function quiet(game: Game, names: readonly string[]): Promise<void> {
  for (const name of names) {
    const note = game.page.getByText(new RegExp(`^${name} moves into your garden`, 'i'));
    await expect(note).toBeVisible();
    await expect(note).toHaveCount(0);
  }
}
const chosen = (game: Game) => game.page.getByTestId('chosen');
const button = (game: Game) => game.page.getByTestId('do');

test('an empty bag knows who likes to fill it', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, {});
  await game.page.getByTestId('hud-light').click();
  await game.at('bag');
  await expect(game.text('Wishing wells like to fill it.')).toBeVisible();
  await expect(chosen(game)).toHaveCount(0);
  await game.picture('empty', { also: ['small', 'tablet'] });
  await game.tap('Let’s go!');
  await game.at('globe');
});

test('all 49 things have their pocket, and every one says what it is', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['snoozle', 'plumpo', 'fortling']);
  await quiet(game, ['Snoozle', 'Plumpo', 'Fortling']);
  await fill(game, EVERYTHING);
  await open(game);
  // the first one that helps right now lies in the hand
  await expect(chosen(game)).toContainText('Firefly Jar');
  await game.picture('full', { also: ['small', 'tablet'] });
  const before = await player(game);
  for (const { id, name } of content.items) {
    await pick(game, id);
    await expect(chosen(game)).toContainText(name);
  }
  // looking at everything has used nothing
  const after = await player(game);
  expect(after.bag).toEqual(before.bag);
  expect(after.seq).toBe(before.seq);
  await game.picture('full-end', { also: ['small'] });
});

test('no name and no word of any thing is cut on the smallest phone', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', at: MAY, size: 'small' });
  await fill(game, EVERYTHING);
  await open(game);
  await game.settled();
  const wrong: string[] = [];
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, to) => g.stores.device.getState().change({ locale: to }), locale);
    for (const { id } of content.items) {
      await pick(game, id);
      await expect(game.page.getByRole('radio', { checked: true })).toHaveCount(1);
      wrong.push(...(await complaints(game.page)).map((one) => `${locale}, ${id}: ${one}`));
    }
  }
  expect(wrong).toEqual([]);
});

test('every picture sentence, on the smallest phone', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'little', at: MAY, size: 'small' });
  const { species } = content;
  const treat = species.find(({ id }) => id === 'snoozle')!.treat;
  const needs = species.find(({ glowUp }) => glowUp?.item)!;
  await makeFriends(game, ['snoozle', needs.id]);
  await quiet(game, ['Snoozle', needs.name]);
  await fill(game, EVERYTHING);
  await game.do((g) =>
    g.stores.game.setState(({ player: before }) => ({
      player: { ...before, seedBox: [{ id: 's1', speciesId: 'soxolo', meters: 800 }] },
    })),
  );
  await open(game);
  for (const [name, id] of [
    ['chime', 'wind-chime'],
    ['chime-element', 'chime-splash'],
    ['friendship', 'picnic-blanket'],
    ['thread', 'silver-thimble'],
    ['looking-glass', 'looking-glass'],
    ['ride', 'cloud-ride'],
    ['memory', 'memory-lantern'],
    ['key', 'lantern-key'],
    ['treat', treat],
    ['seed', 'seed-small'],
    ['seed-known', 'seed:s1'],
    ['keepsake', needs.glowUp!.item!],
  ] as const) {
    await pick(game, id);
    await game.picture(`says-${name}`);
  }
});

test('a jar of fireflies: a full lantern keeps it, a half one takes it', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await fill(game, { 'firefly-jar': 1, 'sun-bottle': 1, marshmallow: 2 });
  await lantern(game, 20);
  await open(game);
  await pick(game, 'firefly-jar');
  await expect(game.text('Your lantern is full to the brim. Keep it for later.')).toBeVisible();
  await expect(button(game)).toHaveCount(0);
  await game.picture('full-lantern', { also: ['small'] });
  await lantern(game, 6);
  await expect(game.page.getByRole('progressbar', { name: /^6 of/ })).toBeVisible();
  await game.picture('half-lantern', { also: ['small', 'tablet'] });
  // a small finger drums: one jar, and the bottle beside it stays where it is
  const box = (await button(game).boundingBox())!;
  for (let i = 0; i < 12; i++) {
    await game.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await game.page.waitForTimeout(110);
  }
  await expect(game.page.getByTestId('did')).toBeVisible();
  await game.picture('it-glows', { languages: ['en'] });
  expect((await player(game)).light.current).toBe(11);
  expect((await player(game)).bag).toEqual({ 'sun-bottle': 1, marshmallow: 2 });
  // it was the last one: its neighbour moves up, and somebody has to touch the button again
  await expect(chosen(game)).toContainText('Bottled Sunbeam');
  await expect(button(game)).toBeVisible();
  expect((await player(game)).light.current).toBe(11);
});

test('a chime waits for a walk, sings on it, and rests at home', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, { 'wind-chime': 2, 'chime-frost': 1, 'looking-glass': 1, 'silver-thimble': 1 });
  await open(game);
  await expect(game.text('First we go for a walk. Then it can help.')).toBeVisible();
  await expect(button(game)).toHaveText('Let’s go!');
  await game.picture('chime-at-home', { also: ['small', 'tablet'] });
  await walk(game);
  await expect(button(game)).toHaveText('Use');
  await button(game).click();
  await expect(game.text('Can you hear it? Now keep walking.')).toBeVisible();
  await expect(game.page.getByRole('progressbar', { name: 'Wind Chime is helping you' })).toBeVisible();
  await game.picture('chime-sings', { also: ['small'] });
  for (const id of ['looking-glass', 'silver-thimble']) {
    await pick(game, id);
    await button(game).click();
    await expect(game.page.getByTestId('did')).toBeVisible();
  }
  await expect.poll(() => game.do((g) => g.diary().sounds)).toContain('ui-success');
  await pick(game, 'chime-frost');
  await expect(game.text('Another chime is still singing. One song at a time.')).toBeVisible();
  await game.picture('three-helpers', { also: ['small', 'tablet'] });
  // no number says how long, and nothing says "only"
  await expect(game.page.getByTestId('helpers')).not.toContainText(/\d|only/i);
  await game.do((g) => g.passTime(6 * 60_000));
  await game.do((g) => g.run({ type: 'outing.end' }));
  await expect(game.text('It goes on with your next walk.')).toBeVisible();
  await game.picture('helpers-rest', { also: ['small'] });
  expect((await player(game)).bag).toEqual({ 'wind-chime': 1, 'chime-frost': 1 });
});

test('a Cloud Ride brings the one that the child has chosen', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, { 'cloud-ride': 2 });
  await walk(game);
  await open(game);
  await game.picture('ride', { also: ['small'] });
  await button(game).click();
  const guests = game.page.getByTestId(/^guest-/);
  await expect(guests).toHaveCount(3);
  await game.picture('guests', { also: ['small', 'tablet'] });
  const second = (await guests.nth(1).getAttribute('data-testid'))!.replace('guest-', '');
  await guests.nth(1).click();
  await game.picture('guest-chosen', { also: ['small', 'tablet'] });
  expect((await player(game)).bag['cloud-ride']).toBe(2);
  await game.page.getByTestId('invite').dblclick();
  await game.at('globe');
  const { personal, bag } = await player(game);
  expect(personal.filter(({ kind }) => kind === 'called').map(({ speciesId }) => speciesId)).toEqual([second]);
  expect(bag['cloud-ride']).toBe(1);
  await expect(game.page.getByTestId('chosen')).toHaveCount(0);
});

test('somebody from before is a friend, and six of a day are plenty for the sofa', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, { 'cloud-ride': 1 });
  await walk(game);
  await open(game);
  await button(game).click();
  const first = (await game.page
    .getByTestId(/^guest-/)
    .first()
    .getAttribute('data-testid'))!.replace('guest-', '');
  await game.do((g) => g.nav.back());
  await makeFriends(game, [first]);
  await button(game).click();
  await expect(game.control(/, A friend$/)).toHaveCount(1);
  await game.picture('guest-friend', { also: ['small'] });
  // while the child is choosing it has become enough: the bag says why
  await game.control(/, A friend$/).click();
  await game.do((g) =>
    g.stores.game.setState(({ player: before }) => ({
      player: { ...before, day: { ...before.day, strollPurified: 6 } },
    })),
  );
  await game.page.getByTestId('invite').click();
  await expect(game.text('That is plenty for the sofa today. The others will come another day.')).toBeVisible();
  await game.picture('sofa', { also: ['small'] });
  expect((await player(game)).bag['cloud-ride']).toBe(1);
});

test('a key opens a gate after a question, and stays inside when there is none', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle']);
  const { stages } = content.realms[0]!;
  const gate = stages.find(({ goals }) => goals.some(({ kind }) => kind === 'walk') && goals.length > 1)!;
  await goToStage(game, gate.id);
  await fill(game, { 'lantern-key': 2, 'cloud-ride': 1 });
  await open(game, 'lantern-key');
  await expect(chosen(game)).toContainText('Lantern Key');
  await game.picture('key', { also: ['small'] });
  const { stats } = await player(game);
  await game.tap('Open the gate');
  await expect(game.text(/It opens this gate as if you had walked/)).toBeVisible();
  await game.picture('key-asks', { also: ['small'] });
  await game.tap('Not now');
  expect((await player(game)).bag['lantern-key']).toBe(2);
  await game.tap('Open the gate');
  await game.control('Open the gate').last().click();
  await expect(game.text('The gate is open!')).toBeVisible();
  await game.picture('key-did', { languages: ['en'] });
  expect((await player(game)).bag['lantern-key']).toBe(1);
  expect((await player(game)).stats.meters).toBe(stats.meters);
  // one key a day is the end of it
  await expect(game.text('That is enough for today. Tomorrow is another day.')).toBeVisible();
  await game.do((g) => g.setTime('2026-05-26T15:00'));
  await expect(game.text('There is no gate to open right now. Keep it for another day.')).toBeVisible({
    timeout: 40_000,
  });
  await game.picture('no-gate', { also: ['small'] });
});

test('the poster of a festival opens it with the Memory Lantern in the hand', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, { 'firefly-jar': 1, 'memory-lantern': 1 });
  await walk(game);
  await open(game, 'memory-lantern');
  await expect(chosen(game)).toContainText('Memory Lantern');
  await game.picture('memory', { also: ['small'] });
  await button(game).dblclick();
  await game.at('globe');
  const [guest] = (await player(game)).personal.filter(({ kind }) => kind === 'called');
  expect(content.speciesById.get(guest!.speciesId)?.eventId).toBeTruthy();
  expect((await player(game)).bag).toEqual({ 'firefly-jar': 1 });
});

test('treats, seeds and keepsakes lead to the place where they are good for something', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  const needs = content.species.find(({ glowUp }) => glowUp?.item)!;
  const { treat } = content.speciesById.get('snoozle')!;
  const [snoozle, other] = await makeFriends(game, ['snoozle', needs.id]);
  await quiet(game, ['Snoozle', needs.name]);
  await game.do((g, uid) => g.run({ type: 'creature.rename', uid, nickname: 'Little Bear' }), snoozle!);
  const inside = { [treat]: 2, 'seed-small': 1, [needs.glowUp!.item!]: 1 };
  await fill(game, inside);
  const front = () => game.page.locator('[data-testid^="screen-"]:not([aria-hidden="true"])').last();

  await open(game, treat);
  await game.picture('feed', { also: ['small', 'tablet'] });
  await button(game).click();
  await game.at('creature');
  await expect(front()).toContainText(/Snoozle|Little Bear/);
  // the page of the friend lies on top: the bag is still open below it
  await game.do((g) => g.nav.back());
  await game.at('bag');
  await pick(game, needs.glowUp!.item!);
  await expect(button(game)).toHaveText(`Show it to ${needs.name}`);
  await game.picture('show-it', { also: ['small'] });
  await button(game).click();
  await game.at('creature');
  expect(await game.do((g, uid) => Boolean(g.state().player.creatures[uid]), other!)).toBe(true);
  await game.do((g) => g.nav.back());
  await pick(game, 'seed-small');
  await game.picture('plant', { also: ['small'] });
  await button(game).click();
  await game.at('garden');
  // nothing was given away on the way
  expect((await player(game)).bag).toEqual(inside);
});

test('three jars, then it is enough for today', async ({ game }) => {
  await game.open({ age: 'little', at: MAY });
  await fill(game, { 'firefly-jar': 5 });
  await open(game);
  for (let i = 0; i < 3; i++) {
    await lantern(game, 1);
    await button(game).click();
    await expect(game.page.getByTestId('did')).toBeVisible();
    await expect(game.page.getByTestId('did')).toHaveCount(0);
  }
  await lantern(game, 1);
  await expect(game.text('That is enough for today. Tomorrow is another day.')).toBeVisible();
  await expect(button(game)).toHaveCount(0);
  await game.picture('enough', { also: ['small'] });
  expect((await player(game)).bag['firefly-jar']).toBe(2);
});

test('after sunset everybody is asleep, and a full doorstep comes first', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, { 'cloud-ride': 1, 'moon-button': 1, marshmallow: 1 });
  await walk(game);
  await game.do((g) => {
    for (const id of ['snoozle', 'plumpo', 'fortling', 'soxolo'])
      g.call(id, { kind: 'called', expiresAt: g.now() + 40 * 86_400_000 });
  });
  await open(game);
  await pick(game, 'cloud-ride');
  await expect(game.text('Somebody is waiting for you already. Say hello first.')).toBeVisible();
  await game.picture('visitors', { also: ['small'] });
  await pick(game, 'marshmallow');
  await expect(game.text('Soon you will meet somebody who loves this.')).toBeVisible();
  await game.picture('nobody-yet', { also: ['small'] });
  await pick(game, 'moon-button');
  await expect(game.text('It is safe in here until a very special Glow-Up.')).toBeVisible();
  await game.picture('keepsake-waits', { also: ['small'] });
  await game.do((g) =>
    g.stores.game.setState(({ player: before }) => ({
      player: { ...before, outing: before.outing && { ...before.outing, sunset: true } },
    })),
  );
  await pick(game, 'cloud-ride');
  await expect(game.text('The Brumigos have gone to bed. Time for the campfire.')).toBeVisible();
  await game.picture('sleepy', { also: ['small'] });
});

test('large letters, a left hand and a voice', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY });
  await fill(game, EVERYTHING);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true, calmMotion: true, leftHanded: true }));
  await open(game);
  await pick(game, 'wind-chime');
  await expect
    .poll(async () => (await spoken()).at(-1))
    .toMatch(/^Wind Chime\. Someone new hears it.*First we go for a walk\. Then it can help\.$/);
  await game.settled();
  await largeLetters(game);
  await game.picture('large-letters', { languages: ['en'] });
});
