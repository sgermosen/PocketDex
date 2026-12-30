/** The bag: a touch is a look, the button does something, and whatever makes no sense now says so and stays inside. */
import { content } from '@game/content';
import { largeLetters } from './support/evening.ts';
import { complaints } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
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
/** Out together. The handshake may finish a quest of the day: its note comes and goes before anybody takes a picture. */
async function walk(game: Game): Promise<void> {
  const finished = await game.do((g) => {
    const result = g.run({ type: 'outing.start', together: true });
    return result.ok && result.events.some(({ type }) => type === 'quest.done');
  });
  if (!finished) return;
  const note = game.text(/^Done: /);
  await expect(note).toBeVisible();
  await expect(note).toHaveCount(0);
}
const pick = (game: Game, id: string) => game.page.getByTestId(`thing-${id}`).click();
/** One note after the other says who has moved in. They would lie on the pictures. */
async function quiet(game: Game, names: readonly string[]): Promise<void> {
  for (const name of names) {
    const note = game.page.getByText(new RegExp(`^${name} moves into your garden`, 'i'));
    await expect(note).toBeVisible();
    await expect(note).toHaveCount(0);
  }
}
/** Who lives around a player is chosen by chance. Here one waits a few houses further on, in the upper half of the picture, and nobody else is there. */
async function onlySomebodyFurtherOn(game: Game): Promise<void> {
  await expect.poll(async () => (await game.state()).world.map).not.toBeNull();
  await game.do((g) => {
    const { game: store, world } = g.stores;
    const change = (part: Partial<ReturnType<typeof g.state>['player']>): void =>
      store.setState(({ player: before }) => ({ player: { ...before, ...part } }));
    for (let seed = 1; seed < 500; seed++) {
      change({ seeds: Object.fromEntries(Object.keys(g.state().player.seeds).map((day) => [day, seed])) });
      const { near, pos } = world.getState();
      const one = near.find((it) => it.pos.y - pos.y > 50 && it.pos.y - pos.y < 80 && Math.abs(it.pos.x - pos.x) < 60);
      if (!one) continue;
      const met = near.flatMap(({ key, from }) =>
        key !== one.key && from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : [],
      );
      return change({ claims: Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER])) });
    }
    throw new Error('Nobody lives there');
  });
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
  await quiet(game, ['Dozibel', 'Plumpo', 'Fortling']);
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
  await quiet(game, ['Dozibel', needs.name]);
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

test('on a rainy day a Cloud Ride sends nobody outside', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, { 'cloud-ride': 2, 'memory-lantern': 1 });
  await open(game, 'cloud-ride');
  const why = game.page.getByTestId('why');
  await expect(why).toHaveText('First we wake the lantern. We can stay at home.');
  await game.picture('ride-at-home', { also: ['small', 'tablet'] });
  await pick(game, 'memory-lantern');
  await expect(why).toHaveText('First we wake the lantern. We can stay at home.');
  await button(game).click();
  await game.at('globe');
  await game.tap('Start our walk');
  await game.at('handshake');
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await game.hold(['Big thumb', 'Little thumb'], () => game.at('globe'));

  // from here on nobody takes a step
  await open(game, 'cloud-ride');
  await button(game).click();
  const guest = game.page.getByTestId(/^guest-/).first();
  const [name] = (await guest.getAttribute('aria-label'))!.split(',');
  await guest.click();
  await game.page.getByTestId('invite').click();
  await game.at('globe');
  await expect(game.control('Say hello')).toBeEnabled();
  // the Mist has come over it on the way: a small child finds the one that it has picked by its name
  await expect(game.page.getByTestId('screen-globe').getByText(name!, { exact: true })).toBeVisible();
  await game.picture('visitor-at-home', { also: ['small'] });
  await game.tap('Say hello');
  const { encounter, outing } = await player(game);
  expect(encounter).toMatchObject({ kind: 'called', atHome: true, phase: 'feel' });
  expect(outing).toMatchObject({ meters: 0 });
});

test('the visitor is the newest wish: whom the child has touched on the map before can wait', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await fill(game, { 'cloud-ride': 1 });
  await game.do((g) => g.run({ type: 'flag', key: 'tip:map', value: 1 }));
  await walk(game);
  await onlySomebodyFurtherOn(game);
  const somebody = game.page.getByTestId('flat-creature');
  await expect(somebody).toHaveCount(1);
  await expect(game.page.getByTestId('flat-mist')).toHaveCount(0);
  await game.settled();
  const { x, y } = await somebody.evaluate((node) => node.getBoundingClientRect().toJSON() as DOMRect);
  await game.page.mouse.click(x, y);
  expect(await game.do((g) => g.touched().at(-1))).toMatchObject({ on: 'creature' });
  await expect(game.text(/^about \d+\sm away/)).toBeVisible();
  await expect(game.control('Say hello')).toHaveCount(0);

  await open(game, 'cloud-ride');
  await button(game).click();
  await game.page
    .getByTestId(/^guest-/)
    .first()
    .click();
  await game.page.getByTestId('invite').click();
  await game.at('globe');
  await expect(game.text('right beside you')).toBeVisible();
  await game.tap('Say hello');
  expect((await player(game)).encounter).toMatchObject({ kind: 'called', atHome: true });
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
  await quiet(game, ['Fortling', 'Plumpo', 'Dozibel']);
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
  await quiet(game, ['Dozibel', needs.name]);
  await game.do((g, uid) => g.run({ type: 'creature.rename', uid, nickname: 'Little Bear' }), snoozle!);
  const inside = { [treat]: 2, 'seed-small': 1, [needs.glowUp!.item!]: 1 };
  await fill(game, inside);
  const front = () => game.page.locator('[data-testid^="screen-"]:not([aria-hidden="true"])').last();

  await open(game, treat);
  await game.picture('feed', { also: ['small', 'tablet'] });
  await button(game).click();
  await game.at('creature');
  await expect(front()).toContainText(/Dozibel|Little Bear/);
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

test('when the globe sleeps the bag says good night as well, and sends nobody there', async ({ game }) => {
  const saysOnly = async (words: string, name: string): Promise<void> => {
    await fill(game, { 'cloud-ride': 1, 'wind-chime': 1 });
    await open(game, 'cloud-ride');
    await expect(game.page.getByTestId('why')).toHaveText(words);
    await expect(button(game)).toHaveCount(0);
    await game.picture(name, { also: ['small', 'tablet'] });
    await pick(game, 'wind-chime');
    await expect(game.page.getByTestId('why')).toHaveText(words);
    await expect(button(game)).toHaveCount(0);
  };
  await game.open({ age: 'kid', at: '2026-05-25T20:30' });
  await saysOnly('The globe is sleeping now. Good night!', 'night');

  await game.open({ age: 'kid', at: MAY });
  await game.do((g) =>
    g.stores.game.setState(({ player: before }) => ({
      player: { ...before, day: { ...before.day, activeMs: before.safety.dailyMinutes * 60_000 } },
    })),
  );
  await saysOnly('That was a full day. Good night!', 'full-day');

  // Madrid in summer
  await game.open({ age: 'kid', at: '2027-08-02T10:00+02:00' });
  await saysOnly('Today the moon covers the sun. Put me away, and look up only with eclipse glasses.', 'eclipse');
});

test('large letters, a left hand and a voice', async ({ game }) => {
  test.setTimeout(150_000);
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY });
  await fill(game, EVERYTHING);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true, calmMotion: true, leftHanded: true }));
  await open(game);
  // what lies in the hand already is told as well
  await expect.poll(async () => (await spoken()).at(-1)).toMatch(/^Firefly Jar\. Five friendly fireflies/);
  await pick(game, 'wind-chime');
  await expect
    .poll(async () => (await spoken()).at(-1))
    .toMatch(/^Wind Chime\. Someone new hears it.*First we go for a walk\. Then it can help\.$/);
  // whoever has forgotten it touches the thing or the reason once more
  await chosen(game).click();
  await expect.poll(async () => (await spoken()).at(-1)).toMatch(/^Wind Chime\. Someone new hears it.*walking!$/);
  await game.page.getByTestId('why').click();
  await expect.poll(async () => (await spoken()).at(-1)).toBe('First we go for a walk. Then it can help.');
  await game.settled();
  await largeLetters(game);
  await game.picture('large-letters', { languages: ['en'] });
  // as little room as the smallest phone has with its largest letters: there is still a pocket to choose from
  await game.page.setViewportSize({ width: 320, height: 490 });
  await expect(chosen(game)).not.toContainText('Someone new hears it');
  await expect(game.page.getByTestId('why')).toBeVisible();
  await game.settled();
  await game.picture('no-room', {
    languages: ['en'],
    // behind the bag, on the globe: no phone is as low as this, it only stands for one with larger letters
    fine: [/ in Asleep in OnStage.* is \d+ points (lower|further up) on a phone/],
  });
  const roomForPockets = async (): Promise<number> => (await chosen(game).boundingBox())!.y;
  expect(await roomForPockets()).toBeGreaterThan(200);
  // and the longest words of all, on the smallest phone in its largest letters: more than the name of a pocket can be seen
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.page.setViewportSize(SIZES.small);
  await largeLetters(game, 2);
  await pick(game, 'memory-lantern');
  await expect(game.page.getByTestId('why')).toContainText('Se puede desde casa.');
  await game.settled();
  await game.picture('largest-letters', { languages: ['es'] });
  expect(await roomForPockets()).toBeGreaterThan(225);
});

test('five helpers are one row of badges, and a touch says what each of them does', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY });
  await fill(game, EVERYTHING);
  await walk(game);
  const helpers = ['wind-chime', 'looking-glass', 'silver-thimble', 'picnic-blanket', 'story-lamp'];
  for (const item of helpers) await game.do((g, id) => void g.run({ type: 'item.use', item: id }), item);
  await open(game);
  await game.picture('five-helpers', { also: ['small', 'tablet'] });
  const tops = await Promise.all(
    helpers.map(async (id) => (await game.page.getByTestId(`helper-${id}`).boundingBox())!.y),
  );
  expect(new Set(tops.map(Math.round)).size).toBe(1);
  await game.page.getByTestId('helper-story-lamp').click();
  await expect.poll(async () => (await spoken()).at(-1)).toBe('Story Lamp is helping you');
});

test('a full bag that is opened for one thing shows its plate', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY, size: 'small' });
  await fill(game, EVERYTHING);
  await open(game, 'memory-lantern');
  const plate = game.page.getByTestId('thing-memory-lantern');
  await expect(plate).toBeInViewport({ ratio: 1 });
  await expect
    .poll(async () => {
      const [box, hand] = [await plate.boundingBox(), await chosen(game).boundingBox()];
      return box!.y + box!.height < hand!.y;
    })
    .toBe(true);
  await game.picture('opened-for-one', { languages: ['en'] });
});

test('a small child drums on everything, and nothing is lost', async ({ game }) => {
  test.setTimeout(180_000);
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY, size: 'small' });
  await makeFriends(game, ['snoozle', 'plumpo']);
  await fill(game, EVERYTHING);
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await walk(game);
  await open(game);
  // twice on the button: one tray, and the second touch chooses nobody
  await pick(game, 'cloud-ride');
  await button(game).dblclick();
  await expect.poll(async () => (await spoken()).at(-1)).toBe('Who shall come? Touch the one you would like to see.');
  await expect(game.page.getByTestId('guests')).toHaveCount(1);
  await expect(game.page.getByTestId('invite')).toHaveCount(0);
  const guest = game.page.getByTestId(/^guest-/).first();
  const name = content.speciesById.get((await guest.getAttribute('data-testid'))!.replace('guest-', ''))!.name;
  await guest.dblclick();
  await expect.poll(async () => (await spoken()).at(-1)).toMatch(new RegExp(`^${name}\\. `));
  // back while it is still on its way in
  await game.do((g) => g.nav.back());
  await expect(game.page.getByTestId('guests')).toHaveCount(0);
  await button(game).click();
  await game.page.waitForTimeout(90);
  await game.do((g) => g.nav.back());
  await expect(game.page.getByTestId('guests')).toHaveCount(0);
  await game.at('bag');
  // plates, cards, ribbons and pockets, in any order: no plate uses anything
  const before = (await player(game)).bag;
  const area = (await chosen(game).boundingBox())!;
  let seed = 7;
  const random = (): number => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 2_147_483_647;
  };
  for (let i = 0; i < 70; i++) {
    await game.page.touchscreen.tap(40 + random() * 270, 175 + random() * (area.y + area.height - 185));
    await game.page.waitForTimeout(30 + random() * 90);
  }
  await game.at('bag');
  expect((await player(game)).bag).toEqual(before);
  // twice on the friend: one page of the friend, and the treat is still there
  await pick(game, 'marshmallow');
  await button(game).dblclick();
  await game.at('creature');
  await game.do((g) => g.nav.back());
  await game.at('bag');
  expect((await player(game)).bag).toEqual(before);
});
