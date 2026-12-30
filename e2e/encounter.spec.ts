/**
 * A whole meeting, from the Mist to the true colours, and every way out of it. The globe opens the screen by itself as soon as the
 * rules know an encounter. Everything is done without the 3D picture; the last tests only take the pictures with it.
 */
import { content } from '@game/content';
import type { AgeBand, ElementId, MoodId, PersonalSpawn, Profile, SpeciesId } from '@game/core';
import { charmEffect, ELEMENTS, effectOn } from '@game/core';
import type { Locator } from '@playwright/test';
import type { Game, Size } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';
import {
  drawBesideThumb,
  drawDuet,
  drawLine,
  drawRibbon,
  goOn,
  places,
  stopTime,
  stopTimeAt,
  takeTime,
} from './support/meet.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';
import { listen } from './support/voice.ts';

const known = (id: SpeciesId) => content.speciesById.get(id)!;
const part = (game: Game, id: string | RegExp): Locator => game.page.getByTestId(id).filter({ visible: true });
const encounter = async (game: Game) => (await game.state()).player.encounter;

interface Meeting {
  who?: SpeciesId;
  age?: AgeBand;
  /** Default: the one for this age. */
  helper?: Profile['helper'];
  size?: Size;
  letters?: number;
  stage?: boolean;
  /** No beat ends by itself until goOn(). */
  stopped?: boolean;
}

/** Out together. The first steps can finish quests of the day: their notes come and go before anybody is met. */
async function walk(game: Game, helper?: Profile['helper']) {
  await game.do(async (g, mode) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    if (mode) g.run({ type: 'profile.update', patch: { helper: mode } });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  }, helper);
  await noMoreNotes(game);
}
async function noMoreNotes(game: Game) {
  const note = game.text(/^Done: /);
  const another = () =>
    note.waitFor({ timeout: 1_500 }).then(
      () => true,
      () => false,
    );
  do await expect(note).toBeHidden();
  while (await another());
}

/** Somebody sits in the Mist right in front of the family. Everybody has walked there before the 3D picture comes: it makes every note slow. */
async function meet(game: Game, { who = 'snoozle', age = 'kid', helper, stopped, stage, ...rest }: Meeting = {}) {
  await game.open({ age, ...rest });
  await walk(game, helper);
  if (stage) await game.reopen({ stage });
  if (stopped) await stopTime(game);
  await game.do((g, id) => {
    g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
  }, who);
  await game.at('encounter');
}

type Phase = 'soothe' | 'last round' | 'ribbon';
/** The rules begin a meeting and play it up to this point. The globe opens the screen then. */
async function playTo(game: Game, until: Phase, who: SpeciesId, details: Partial<PersonalSpawn> = {}) {
  await game.do(
    (g, { id, mood, soft, until, details }) => {
      const now = () => g.stores.game.getState().player.encounter!;
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id, details) }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: mood });
      const round = (best: boolean) => {
        const charm = now().charms.find((one) => soft.includes(one) === best) ?? now().charms[0]!;
        g.run({ type: 'purify.round', charm, score: best ? 1 : 0 });
      };
      if (until === 'last round') while (now().round < now().rounds) round(false);
      if (until === 'ribbon') while (now().phase === 'soothe') round(true);
    },
    { id: who, mood: known(who).mood, soft: softFor(who), until, details },
  );
  await game.at('encounter');
}
async function meetAt(
  game: Game,
  until: Phase,
  { who = 'snoozle', age = 'kid', helper, stopped, ...rest }: Meeting = {},
) {
  await game.open({ age, ...rest });
  await walk(game, helper);
  if (stopped) await stopTime(game);
  await playTo(game, until, who);
}
/** Like playTo(…, 'soothe'), and what only this one needs lies on the table. With three charms that is so about every second time. */
async function playToOwn(game: Game, who: SpeciesId) {
  const { mood, softSpot } = known(who);
  await game.do(
    (g, { id, mood, needs }) => {
      for (let i = 0; i < 30; i++) {
        g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id, { kind: 'stage' }) }, mode: 'steps' });
        g.run({ type: 'purify.feeling', guess: mood });
        if (g.stores.game.getState().player.encounter?.charms.includes(needs)) return;
        g.run({ type: 'purify.leave' });
      }
      throw new Error('It never lies there');
    },
    { id: who, mood, needs: softSpot!.needs },
  );
  await game.at('encounter');
}
const softFor = (who: SpeciesId): ElementId[] => ELEMENTS.filter((one) => effectOn(one, known(who)) === 'soft');

interface Spot {
  x: number;
  y: number;
}
async function boxOf(thing: Locator) {
  const box = await thing.boundingBox();
  if (!box) throw new Error('it is not on the screen');
  return box;
}
const middleOf = async (thing: Locator): Promise<Spot> => {
  const { x, y, width, height } = await boxOf(thing);
  return { x: x + width / 2, y: y + height / 2 };
};
async function liesOn(spot: Spot, thing: Locator): Promise<boolean> {
  const { x, y, width, height } = await boxOf(thing);
  return spot.x > x && spot.x < x + width && spot.y > y && spot.y < y + height;
}
/** Children touch everything twice, at the same place, and the second time something new may lie there. */
async function twice({ page }: Game, { x, y }: Spot) {
  await expect(page.getByTestId('first-moments')).toHaveCount(0);
  await page.mouse.click(x, y);
  await page.waitForTimeout(150);
  await page.mouse.click(x, y);
}

/** Names what it feels, as soon as the Mist has parted. */
const feel = (game: Game, mood: MoodId) => part(game, `feeling-${mood}`).click();

/** Takes a charm with this effect into the hand, and ends its game as soon as Wick says that it is enough. */
async function soothe(game: Game, who: SpeciesId, effect: 'soft' | 'plain' | 'prickly') {
  await expect(part(game, 'charm-table')).toBeVisible();
  const { charms } = (await encounter(game))!;
  const charm = charms.find((one) => effectOn(one, known(who)) === effect);
  expect(charm, `a ${effect} charm should lie on the table`).toBeDefined();
  await part(game, `charm-${charm}`).click();
  await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
  return charm!;
}

/** More rounds with the right charm, until there is nothing left to do but the ribbon. The answers end by themselves. */
async function sootheTheRest(game: Game, who: SpeciesId) {
  while ((await encounter(game))?.phase === 'soothe') {
    await soothe(game, who, 'soft');
    await expect(part(game, /^answer-/)).toBeVisible();
  }
  await expect(part(game, 'ribbon-glass')).toBeVisible();
}

test('a new friend, from the Mist to the page in the album', async ({ game }) => {
  test.setTimeout(150_000);
  await meet(game, { stopped: true });
  await game.do((g) => g.give([{ type: 'item', id: 'popcorn', qty: 2 }]));
  await expect(game.text('Somebody is in there.')).toBeVisible();
  // whoever only hears the screen asks for its heading first
  const heading = (name: string) => game.page.getByRole('heading', { name, exact: true });
  await expect(heading('Somebody in the Mist')).toHaveCount(1);
  await game.picture('meet', { also: ['small'] });

  // a second touch comes when a face lies there already, and that is not an answer
  const { feelings } = (await encounter(game))!;
  const other = feelings.findIndex((one) => one !== 'sleepy');
  const face = { x: 65 + 130 * other, y: 695 };
  await twice(game, face);
  await expect(part(game, 'feeling-question')).toBeVisible();
  await game.picture('feel', { also: ['small'] });
  expect(await liesOn(face, part(game, `feeling-${feelings[other]}`))).toBe(true);
  expect(await encounter(game)).toMatchObject({ phase: 'feel' });
  await part(game, 'feeling-sleepy').click();
  await expect(game.text('Yes! Sleepy.')).toBeVisible();
  expect(await encounter(game)).toMatchObject({ phase: 'soothe', feeling: 'right', mist: 80 });
  await game.picture('found', { languages: ['en'] });

  await goOn(game);
  await expect(part(game, 'charm-table')).toBeVisible();
  await stopTime(game);
  // the second touch does not put it back
  await twice(game, await middleOf(part(game, 'treat-popcorn')));
  await game.picture('soothe', { also: ['small'] });
  await goOn(game);
  await soothe(game, 'snoozle', 'soft');
  await stopTime(game);
  await expect(part(game, 'answer-soft')).toBeVisible();
  // fingers that still play do not tap it away before its heart has come
  await twice(game, await middleOf(part(game, 'encounter-on')));
  await game.picture('answer', { also: ['small'] });
  await expect(part(game, 'answer-soft')).toBeVisible();
  await goOn(game);

  // nobody has to touch anything to go on
  await expect(part(game, 'answer-soft')).toBeHidden();
  await sootheTheRest(game, 'snoozle');
  await game.picture('ribbon');
  await drawRibbon(game, known('snoozle').seal);
  // the rules know it at once: whoever closes the game now has this friend all the same
  await expect.poll(() => encounter(game)).toBeNull();
  await expect(part(game, 'encounter-name')).toBeVisible();
  // its voice is the last thing before the end of this moment
  await expect.poll(async () => (await game.do((g) => g.diary())).sounds).toContain('voice-happy');
  await stopTime(game);
  await game.picture('true-colours', { also: ['small', 'tablet'] });
  // whoever cannot wait touches the picture. The second touch does not close the card, although its big button lies there now
  const below = { x: 195, y: 780 };
  await twice(game, below);
  await goOn(game);

  await expect(game.text('A new page in your album')).toBeVisible();
  await expect(heading(known('snoozle').name)).toHaveCount(1);
  await expect(heading('Somebody in the Mist')).toHaveCount(0);
  await game.picture('card', { also: ['small', 'tablet'] });
  expect(await liesOn(below, part(game, 'encounter-go-on'))).toBe(true);
  await game.tap('We talked about it');
  await expect(game.text(`${known('snoozle').name} heard every word.`)).toBeVisible();
  await game.picture('card-talked', { languages: ['es'] });
  const { player } = await game.state();
  expect(player.album.snoozle).toMatchObject({ purified: 1, talked: true });
  expect(player.bag.popcorn).toBe(1);

  const { sounds } = await game.do((g) => g.diary());
  const heard = [
    'voice-sleepy',
    'feeling-right',
    'soft-spot',
    'mist-thins',
    'mist-clears',
    'true-colours',
    'ribbon-perfect',
  ];
  expect([...new Set(sounds.filter((one) => heard.includes(one)))]).toEqual(heard);
  expect(sounds).toEqual(expect.arrayContaining(['voice-happy', 'new-page', 'heart-up']));
  await game.tap('On we go');
  await game.at('globe');
});

test('a face that does not fit lies down, and Wick says what the body does', async ({ game }) => {
  await meet(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  // children touch what they love, and it answers
  const voices = async () => (await game.do((g) => g.diary())).sounds.filter((one) => one === 'voice-sleepy').length;
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  expect(await voices()).toBe(1);
  await game.page.mouse.click(195, 300);
  await expect.poll(voices).toBe(2);
  const others = (await encounter(game))!.feelings.filter((one) => one !== 'sleepy');
  await feel(game, others[0]!);
  await expect(game.text(/Its head goes down, and down/)).toBeVisible();
  await game.picture('hint', { also: ['small'] });
  // only the first touch counts. Everything after it is only for the child
  await part(game, `feeling-${others[1]}`).click();
  await expect(part(game, `feeling-${others[0]}`)).toBeVisible();
  expect(await encounter(game)).toMatchObject({ phase: 'soothe', feeling: 'helped', mist: 100 });
  await part(game, 'feeling-sleepy').click();
  await expect(game.text('Yes! Sleepy.')).toBeVisible();
  await expect(part(game, 'charm-table')).toBeVisible();
  expect((await game.do((g) => g.diary())).sounds.filter((one) => one === 'feeling-hint')).toHaveLength(2);
});

test('a face that was touched still lies there after a few steps', async ({ game }) => {
  await meet(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  const other = (await encounter(game))!.feelings.find((one) => one !== 'sleepy')!;
  await feel(game, other);
  const hint = game.text(/Its head goes down, and down/);
  await expect(hint).toBeVisible();
  await game.do((g) => g.walk(12));
  await expect(game.text('First we stand still. Then we play.')).toBeVisible();
  await expect(part(game, 'feeling-question')).toHaveCount(0);
  await expect(hint).toBeVisible({ timeout: 20_000 * PATIENCE });
  await expect(part(game, `feeling-${other}`)).toBeDisabled();
  await feel(game, 'sleepy');
  await expect(game.text('Yes! Sleepy.')).toBeVisible();
  await expect(part(game, 'charm-table')).toBeVisible();
});

test('without the 3D picture the painted friend answers what a game asks of the stage', async ({ game }) => {
  await meet(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  // the Mist around it is one picture, and what is blown away a second one
  const pictures = (many: number) =>
    game.page.waitForFunction(
      (wanted) => document.querySelectorAll('[data-testid="painted-friend"] canvas').length === wanted,
      many,
    );
  await pictures(1);
  const blown = pictures(2);
  await game.do((g) => g.cue({ cue: 'mistPuff' }));
  await blown;
  await pictures(1);
});

test('a charm that makes it grumble, and the next round has others', async ({ game }) => {
  await game.open({ age: 'kid' });
  await walk(game, 'explorer');
  const chart = Object.fromEntries(
    ELEMENTS.map((of) => [of, ELEMENTS.find((one) => charmEffect(one, of) === 'prickly')!]),
  );
  // the first one that has its grumble on the table
  const who = await game.do((g, grumbles) => {
    for (const { id, element, mood } of g.stores.game.getState().content.species) {
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id, { kind: 'stage' }) }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: mood });
      if (g.stores.game.getState().player.encounter?.charms.includes(grumbles[element]!)) return id;
      g.run({ type: 'purify.leave' });
    }
    throw new Error('Nobody has it');
  }, chart);
  await game.at('encounter');
  await expect(part(game, 'charm-table')).toBeVisible();
  await game.picture('five-charms', { also: ['small', 'tablet'] });
  await goOn(game);
  await soothe(game, who, 'prickly');
  await stopTime(game);
  await expect(part(game, 'answer-prickly')).toBeVisible();
  await expect(game.page.getByRole('alert')).toHaveCount(0);
  await game.picture('grumble', { also: ['small'] });
  // whoever has seen it touches the picture, long before it ends by itself
  await takeTime(game, 3);
  await part(game, 'encounter-on').click();
  await expect(part(game, 'answer-prickly')).toBeHidden({ timeout: 1_000 });
  await goOn(game);
  await expect(part(game, 'encounter-rounds')).toHaveAttribute('aria-label', /2 of 4|2 of 3/, {
    timeout: 20_000 * PATIENCE,
  });
  expect(await encounter(game)).toMatchObject({ phase: 'soothe', round: 2 });
  await expect(game.text('What else does it need?')).toBeVisible();
  // explorers find out by themselves, or ask
  await game.tap('A hint');
  await expect(game.text('What else does it need?')).toBeHidden();
  await game.tap('A hint');
  await expect(game.control('A hint')).toHaveCount(0);
  await game.picture('hint-and-glow', { languages: ['es'] });
});

test('Wick knows what only this one needs, and says why', async ({ game }) => {
  // explorers have five charms, and the own soft spot is always among them
  await meetAt(game, 'soothe', { who: 'flaplet', helper: 'explorer' });
  const { needs, because } = known('flaplet').softSpot!;
  await expect(part(game, 'charm-table')).toBeVisible();
  await expect(game.text(because)).toBeHidden();
  await game.tap('A hint');
  await expect(game.text(because)).toBeVisible();
  await game.picture('own-hint', { also: ['small'] });
  await part(game, `charm-${needs}`).click();
  await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
  await stopTime(game);
  await expect(part(game, 'answer-soft')).toBeVisible();
  await expect(game.text(because)).toBeVisible();
  await game.picture('own-reason', { also: ['small', 'tablet'] });
});

test('the longest reason leaves room for the face, also above five charms', async ({ game }) => {
  await meetAt(game, 'soothe', { who: 'sockrates', helper: 'explorer' });
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.page.setViewportSize({ width: 320, height: 568 });
  await part(game, 'encounter-help').click();
  await game.settled();
  expect((await part(game, 'encounter-friend').boundingBox())!.height).toBeGreaterThan(60);
  await game.picture('long-reason', { also: ['small'] });
  // with the largest letters on the phone that most people have
  await game.do((g) => {
    g.give([{ type: 'item', id: 'popcorn', qty: 2 }]);
    g.letters(2);
  });
  await game.page.setViewportSize({ width: 360, height: 740 });
  await game.settled();
  expect((await boxOf(part(game, 'encounter-friend'))).height).toBeGreaterThan(100);
  await game.picture('long-reason-large', { languages: ['es'] });
});

/** The sixty letters that a reason may have. */
const LONGEST = 'Una pregunta tan grande pide una buena piedra para sentarse.';

test('a little one drums on the longest reason, in Spanish on the smallest phone', async ({ game }) => {
  await game.open({ age: 'little', size: 'small' });
  await walk(game);
  await game.do((g) => {
    g.give([{ type: 'item', id: 'popcorn', qty: 2 }]);
    g.stores.device.getState().change({ locale: 'es' });
  });
  await noMoreNotes(game);
  await playToOwn(game, 'sockrates');
  // question and reason stand in one bubble, above three charms and the treats, and the friend still has a face
  await expect(game.text(new RegExp(LONGEST))).toBeVisible();
  await game.settled();
  const friend = await boxOf(part(game, 'encounter-friend'));
  expect(friend.height).toBeGreaterThan(60);
  const treats = await boxOf(part(game, 'encounter-treats'));
  expect(treats.y + treats.height).toBeLessThan(568);
  await game.picture('little-longest', { languages: ['es'] });
  // two at once and once more: one of them is in the hand, and nobody has to begin again
  const { charms } = (await encounter(game))!;
  const own = known('sockrates').softSpot!.needs;
  const [mine, other] = [part(game, `charm-${own}`), part(game, `charm-${charms.find((one) => one !== own)}`)];
  const [here, there] = [await middleOf(mine), await middleOf(other)];
  for (const { x, y } of [here, there, here]) await game.page.mouse.click(x, y);
  await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
  await expect(part(game, 'answer-soft')).toBeVisible();
  await expect(game.text(LONGEST)).toBeVisible();
  await game.picture('little-answer', { languages: ['es'] });
  await twice(game, { x: 160, y: 200 });
  await expect(part(game, 'answer-soft')).toBeHidden({ timeout: 20_000 * PATIENCE });
  expect((await encounter(game))?.softHits).toBe(1);
});

test('whoever only listens hears the reason that belongs to this one', async ({ game }) => {
  const spoken = await listen(game);
  const last = async () => (await spoken()).at(-1);
  await game.open({ age: 'kid' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await walk(game, 'explorer');
  await playTo(game, 'soothe', 'flaplet');
  const { needs, because } = known('flaplet').softSpot!;
  await game.tap('A hint');
  await expect.poll(last).toBe(because);
  await part(game, `charm-${needs}`).click();
  await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
  await expect(part(game, 'answer-soft')).toBeVisible();
  await expect.poll(last).toBe(because);
});

for (const letters of [1.3, 2])
  test(`with letters of ${letters} words, charms, treats and ribbon have their places on the smallest phone`, async ({
    game,
  }) => {
    await game.open({ age: 'adult', size: 'small', letters });
    await walk(game);
    await game.do((g) => {
      g.give([{ type: 'item', id: 'popcorn', qty: 2 }]);
      g.stores.device.getState().change({ bigButtons: true, locale: 'es' });
    });
    await noMoreNotes(game);
    await playToOwn(game, 'sockrates');
    await part(game, 'encounter-help').click();
    await game.settled();
    // nothing lies over what Wick says: a finger on the first line finds the words
    const words = game.text(LONGEST);
    await expect(words).toBeVisible();
    const line = await boxOf(words);
    const on = await game.page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.textContent, {
      x: line.x + 40,
      y: line.y + 16 * letters,
    });
    expect(on).toBe(LONGEST);
    expect((await boxOf(part(game, 'encounter-friend'))).height).toBeGreaterThan(48);
    const treats = await boxOf(part(game, 'encounter-treats'));
    expect(treats.y + treats.height).toBeLessThan(568);
    expect(await unlikeOnAPhone(game.page), 'on a phone the treats take no more room between the charms').toEqual([]);
    await game.picture(`letters-${letters * 10}-help`, { languages: ['es'] });

    await game.tap('Más tarde');
    await game.tap('Ahora vuelvo');
    await game.at('globe');
    await playTo(game, 'ribbon', 'sockrates');
    await expect(part(game, 'ribbon-hold-1')).toBeVisible();
    await game.settled();
    expect((await boxOf(part(game, 'ribbon-glass'))).height).toBeGreaterThan(140);
    await game.picture(`letters-${letters * 10}-hold`, { languages: ['es'] });
  });

test('it needs a little walk when the last round was not enough', async ({ game }) => {
  await meetAt(game, 'last round', { who: 'hushabye' });
  await expect(part(game, 'encounter-rounds')).toHaveAttribute('aria-label', 'Lantern 4 of 4');
  const { charms } = (await encounter(game))!;
  await soothe(
    game,
    'hushabye',
    charms.some((one) => effectOn(one, known('hushabye')) === 'plain') ? 'plain' : 'prickly',
  );
  await expect(game.text(/It needs a little walk. 150 metres, and it will wait for you/)).toBeVisible({
    timeout: 30_000 * PATIENCE,
  });
  await expect(part(game, 'walk-way')).toBeVisible();
  await game.picture('walk', { also: ['small', 'tablet'] });
  const { player } = await game.state();
  expect(player.encounter).toBeNull();
  expect(player.trails).toMatchObject([{ speciesId: 'hushabye' }]);
  // nothing is offered, and nothing asks whether they are sure
  await expect(game.control('Later')).toHaveCount(0);
  await game.tap('On we go');
  await game.at('globe');
});

test('it waits for later, and somebody may change their mind', async ({ game }) => {
  await meetAt(game, 'soothe');
  const speak = (locale: 'en' | 'es') => game.do((g, locale) => g.stores.device.getState().change({ locale }), locale);
  /** An open question keeps the language in which it was asked, so it is asked twice. */
  const almostGo = async (picture: string, also: Size[] = []) => {
    await game.tap('Later');
    await expect(game.text('Shall it wait here for you?')).toBeVisible();
    await game.picture(picture, { also, languages: ['en'] });
    await game.tap('I’ll stay');
    await speak('es');
    await game.tap('Más tarde');
    await game.picture(picture, { also, languages: ['es'] });
    await game.tap('Me quedo');
    await speak('en');
  };
  await expect(part(game, 'charm-table')).toBeVisible();
  await almostGo('later', ['small']);
  await part(game, `charm-${(await encounter(game))!.charms[0]}`).click();
  await expect(part(game, 'charm-table')).toBeHidden();
  // a game waits behind the question as well
  await almostGo('later-in-a-game');
  await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
  await expect(part(game, 'answer-soft').or(part(game, 'answer-plain')).or(part(game, 'answer-prickly'))).toBeVisible();

  await game.tap('Later');
  const { mist } = (await encounter(game))!;
  await game.tap('See you soon');
  await game.at('globe');
  const { player } = await game.state();
  expect(player.encounter).toBeNull();
  expect(player.personal).toMatchObject([{ speciesId: 'snoozle' }]);
  expect(mist).toBeLessThan(100);
});

test('whoever goes on takes the whole meeting along: nothing of it lies over the globe for a blink', async ({
  game,
}) => {
  await meetAt(game, 'ribbon');
  await drawRibbon(game, known('snoozle').seal);
  await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 20_000 * PATIENCE });
  await game.page.evaluate(() => {
    const left: string[] = [];
    Object.assign(globalThis, { leftBehind: left });
    // in a browser the library goes on with a copy of what fades out (src/fx/take-along.ts)
    new MutationObserver((changes) => {
      for (const { addedNodes } of changes)
        for (const one of addedNodes as NodeListOf<HTMLElement & { isDummy?: boolean }>) {
          if (!one.isDummy || !one.checkVisibility({ opacityProperty: true })) continue;
          const { width, height } = one.getBoundingClientRect();
          if (height > innerHeight / 2) left.push(`${width} x ${height}`);
        }
    }).observe(document.body, { childList: true, subtree: true });
  });
  await part(game, 'encounter-go-on').click();
  await game.at('globe');
  await expect(game.page.getByTestId('screen-encounter')).toHaveCount(0);
  await game.settled(400);
  expect(await game.page.evaluate(() => (globalThis as unknown as { leftBehind: string[] }).leftBehind)).toEqual([]);
});

test('goes on where it was after the game was closed', async ({ game }) => {
  test.setTimeout(120_000);
  await meet(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  await game.reopen();
  await game.at('encounter');
  await expect(game.text('Somebody is in there.')).toBeVisible();
  await feel(game, 'sleepy');
  await expect(part(game, 'charm-table')).toBeVisible();
  await game.reopen();
  await game.at('encounter');
  await sootheTheRest(game, 'snoozle');
  await game.reopen();
  await game.at('encounter');
  await drawRibbon(game, known('snoozle').seal);
  await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 20_000 * PATIENCE });
});

test('after hours in a pocket the globe comes first, and nobody touches a question that has no answer any more', async ({
  game,
}) => {
  await meet(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  // it was a long walk: as soon as its steps arrive, the meeting goes on
  await game.do((g) => g.setTime('19:10'));
  await game.at('globe');
  expect(await encounter(game)).toMatchObject({ phase: 'feel' });
  await game.do((g) => g.run({ type: 'walk', meters: 5_000, ms: 90 * 60_000, mode: 'steps', ring: 0 }));
  await game.at('encounter');
  await expect(part(game, 'feeling-question')).toBeVisible();
  // it was not: the question "Shall it wait here for you?" may still be open
  await game.tap('Later');
  await game.do((g) => g.setTime('23:30'));
  await game.tap('I’ll stay');
  await game.at('globe');
  await game.do((g) => g.passTime(60_000));
  await game.at('globe');
  const { player } = await game.state();
  expect(player).toMatchObject({ outing: null, encounter: null, personal: [{ speciesId: 'snoozle' }] });
});

/** The round ribbon of Fortling, or a part of it: 0 = above, 1 = once around. */
const circle = (from: number, to: number) =>
  Array.from({ length: 41 }, (_, i) => from + ((to - from) * i) / 40).map((turn) => ({
    x: 0.5 + 0.42 * Math.sin(turn * Math.PI * 2),
    y: 0.5 - 0.42 * Math.cos(turn * Math.PI * 2),
  }));

test('a ribbon may be shaky, unfinished and begun again: the third one is always good', async ({ game }) => {
  await meetAt(game, 'ribbon', { who: 'fortling' });
  await expect(game.text('Draw along the light.')).toBeVisible();
  await drawLine(game, [
    { x: 0.1, y: 0.1 },
    { x: 0.9, y: 0.2 },
    { x: 0.1, y: 0.3 },
    { x: 0.9, y: 0.4 },
  ]);
  await expect(game.text('Lovely. Once more, slowly.')).toBeVisible();
  await game.picture('ribbon-again', { also: ['small'] });
  await drawLine(game, circle(0, 0.4));
  await expect(game.text('Go on from the light.')).toBeVisible();
  await game.picture('ribbon-more', { also: ['small'] });
  await drawLine(game, circle(0.4, 1));
  await expect.poll(() => encounter(game)).toBeNull();
  await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 20_000 * PATIENCE });
});

test('a touch throws no half ribbon away, and the thumb that holds the phone takes no line', async ({ game }) => {
  await meetAt(game, 'ribbon', { who: 'fortling', size: 'small' });
  await drawLine(game, circle(0, 0.4));
  const waits = game.text('Go on from the light.');
  await expect(waits).toBeVisible();
  const place = await places(game);
  // on the friend behind the glass, and on the light itself
  for (const spot of [{ x: 0.5, y: 0.5 }, circle(0.4, 1)[0]!]) {
    await twice(game, place(spot));
    await game.page.waitForTimeout(500);
    await expect(waits).toBeVisible();
  }
  await game.picture('ribbon-touched', { languages: ['en'] });
  await drawBesideThumb(game, circle(0.4, 1));
  await expect.poll(() => encounter(game)).toBeNull();
  await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 20_000 * PATIENCE });
});

test('whoever cannot stop touching sees its name all the same', async ({ game }) => {
  await meetAt(game, 'ribbon', { who: 'fortling' });
  await drawRibbon(game, known('fortling').seal);
  const { width, height } = game.page.viewportSize()!;
  await expect(async () => {
    await game.page.mouse.click(width / 2, height - 60);
    expect(await part(game, 'encounter-name').isVisible()).toBe(true);
  }).toPass({ intervals: [140], timeout: 20_000 });
});

test('it waits while somebody walks on, and half a ribbon is still there afterwards', async ({ game }) => {
  await meetAt(game, 'ribbon', { who: 'fortling' });
  // with the finger still on the glass
  await drawLine(game, circle(0, 0.4), { lifts: false });
  await stopTime(game);
  await game.do((g) => g.walk(12));
  await expect(game.text('First we stand still. Then we play.')).toBeVisible();
  // nothing is left to touch but the way out
  await expect(game.control('Draw together')).toHaveCount(0);
  await expect(game.control('Later')).toBeVisible();
  await game.page.mouse.up();
  await game.picture('stand-still', { also: ['small', 'tablet'] });
  await goOn(game);
  await expect(game.text('Go on from the light.')).toBeVisible();
  await drawLine(game, circle(0.4, 1));
  await expect.poll(() => encounter(game)).toBeNull();
});

test('two people draw it together', async ({ game }) => {
  await meetAt(game, 'ribbon', { who: 'blankito' });
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  // the second touch does not send one of them away again
  await twice(game, await middleOf(part(game, 'ribbon-hands')));
  await expect(game.text('One light for each of you.')).toBeVisible();
  await game.picture('ribbon-duet', { also: ['small', 'tablet'] });
  await part(game, 'ribbon-hands').click();
  await drawDuet(game, known('blankito').seal);
  await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 20_000 * PATIENCE });
  await expect(game.text('Drawn together')).toBeVisible();
  await game.picture('card-together', { also: ['small'] });
  // on the smallest phone too the question is there at once, for both of them
  await game.page.setViewportSize({ width: 320, height: 568 });
  await game.settled();
  const question = await boxOf(game.text(known('blankito').askTogether));
  expect(question.y + question.height).toBeLessThan((await boxOf(part(game, 'encounter-talked'))).y);
  expect((await game.do((g) => g.diary())).sounds).toContain('duet-joined');
});

test('big buttons: the ribbon draws itself as long as somebody holds one', async ({ game }) => {
  await meetAt(game, 'ribbon', { who: 'plumpo', age: 'adult' });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true }));
  await expect(part(game, 'ribbon-hold-1')).toBeVisible();
  await game.picture('ribbon-hold', { also: ['small', 'tablet'] });
  await game.hold(['Hold'], 900);
  // letting go only pauses
  await game.page.waitForTimeout(600);
  expect(await encounter(game)).not.toBeNull();
  await game.hold(['Hold'], 3_000);
  await expect.poll(() => encounter(game)).toBeNull();
  await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 20_000 * PATIENCE });
});

test('little ones are helped at once', async ({ game }) => {
  await meet(game, { who: 'blockle', age: 'little' });
  await expect(part(game, 'feeling-question')).toBeVisible();
  await game.picture('little-feel', { also: ['small', 'tablet'] });
  await part(game, 'feeling-grumpy').click();
  await expect(part(game, 'charm-table')).toBeVisible();
  // no number for somebody who cannot read, but as many lanterns as rounds
  await expect(part(game, 'encounter-rounds')).toHaveAttribute('aria-label', 'Lantern 1 of 4');
  await expect(part(game, 'encounter-rounds')).not.toContainText(/\d/);
  await expect(game.control('A hint')).toHaveCount(0, { timeout: 10_000 * PATIENCE });
  await game.picture('little-soothe', { also: ['small', 'tablet'] });
});

test('somebody who is known already has a present instead of the question', async ({ game }) => {
  await game.open({ age: 'kid' });
  await walk(game);
  await game.do((g) => {
    g.befriend('snoozle');
    g.run({ type: 'talk', speciesId: 'snoozle' });
  });
  await noMoreNotes(game);
  await playTo(game, 'ribbon', 'snoozle', { prismatic: true });
  await drawRibbon(game, known('snoozle').seal);
  await expect(game.text('How nice to see you again!')).toBeVisible({ timeout: 20_000 * PATIENCE });
  await expect(game.text(known('snoozle').gift)).toBeVisible();
  await expect(game.control('We talked about it')).toHaveCount(0);
  await game.picture('card-again', { also: ['small'] });
});

test('whoever only listens hears the name, the page and the answer, and the voice leaves together with the card', async ({
  game,
}) => {
  const spoken = await listen(game);
  const last = async () => (await spoken()).at(-1);
  await game.open({ age: 'kid' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await walk(game);
  await playTo(game, 'ribbon', 'snoozle');
  await expect.poll(last).toBe('Draw along the light.');
  const { name, seal, moment, askTogether } = known('snoozle');
  await drawRibbon(game, seal);
  await expect
    .poll(last, { timeout: 20_000 * PATIENCE })
    .toBe(`${name}. A new page in your album. ${moment} ${askTogether}`);
  // the second touch lies on the words that have moved there, and does not begin all over again
  await twice(game, await middleOf(game.control('We talked about it')));
  await expect.poll(last).toBe(`${name} heard every word.`);
  await game.tap('On we go');
  await expect.poll(last).toBeNull();
});

// one test for each: on a machine without a graphics card every scenery takes its time
test.describe('with the 3D picture', () => {
  test.setTimeout(160_000);
  /** Everybody is there, the camera stands still, and somebody has begun to breathe. */
  const complete = async (game: Game) =>
    expect(await game.do((g) => g.stage(80_000, 1)), 'the scene should be there').toBe(true);
  const onStage = async (game: Game, until: Phase, who: Meeting = {}) => {
    await meetAt(game, until, who);
    await game.reopen({ stage: true });
    await goOn(game);
    await expect(part(game, until === 'ribbon' ? 'ribbon-glass' : 'charm-table')).toBeVisible({
      timeout: 60_000 * PATIENCE,
    });
    await complete(game);
  };
  /** Holds the big button until the ribbon has drawn itself. A finger needs fifty steps, and here each one waits for a picture of the stage. */
  const holdRibbon = async (game: Game) => {
    await game.do((g) => g.stores.device.getState().change({ bigButtons: true }));
    await part(game, 'ribbon-hold-1').hover();
    await game.page.mouse.down();
    await expect.poll(() => encounter(game), { timeout: 60_000 * PATIENCE }).toBeNull();
    await game.page.mouse.up();
  };

  test('the Mist, and the face in it', async ({ game }) => {
    await meet(game, { stage: true, stopped: true });
    await complete(game);
    await game.picture('stage-meet', { languages: ['en'] });
    await part(game, 'encounter-on').click();
    await complete(game);
    await game.picture('stage-feel', { languages: ['es'] });
  });

  test('what it needs', async ({ game }) => {
    await onStage(game, 'soothe', { age: 'little' });
    await game.picture('stage-soothe', { languages: ['en'] });
  });

  test('the ribbon, and the colours', async ({ game }) => {
    await onStage(game, 'ribbon');
    await game.picture('stage-ribbon', { languages: ['en'] });
    await stopTimeAt(game, 'encounter-name');
    await holdRibbon(game);
    await expect(part(game, 'encounter-name')).toBeVisible({ timeout: 40_000 * PATIENCE });
    await game.picture('stage-true-colours', { languages: ['es'] });
  });

  // for example on a new phone that is taken for a walk at once
  test('somebody whose model has not come yet is painted, and nobody has to ask an egg how it feels', async ({
    game,
  }) => {
    const packs = '**/v1/assets/**';
    await game.page.route(packs, (route) => route.abort());
    await onStage(game, 'ribbon', { who: 'azulolly' });
    const painted = part(game, 'painted-friend');
    await expect(painted).toBeVisible();
    await game.picture('stage-painted', { languages: ['es'] });
    // the app asks for the model a few times. Once the clock stands still, a try that waits for the next one would wait for ever, and ours with it
    await expect.poll(() => game.do((g) => g.services.assets.pack('ice-pop-parade').state)).toBe('missing');
    await stopTimeAt(game, 'encounter-name');
    await holdRibbon(game);
    await expect(part(game, 'encounter-name')).toBeVisible({ timeout: 40_000 * PATIENCE });
    // the model comes in the middle of the light. It has not heard of it, so the painted friend shines until the end
    await game.page.unroute(packs);
    await game.do((g) => g.services.assets.ensure('ice-pop-parade'));
    expect(await game.do((g) => g.services.assets.model('azulolly') !== null)).toBe(true);
    await game.picture('stage-painted-colours', { languages: ['en'] });
    await expect(painted).toBeVisible();
    await goOn(game);
    await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 60_000 * PATIENCE });
    await expect(painted).toHaveCount(0);
  });

  test('the card', async ({ game }) => {
    await onStage(game, 'ribbon');
    await holdRibbon(game);
    await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 60_000 * PATIENCE });
    await game.do((g) => g.stores.device.getState().change({ bigButtons: false }));
    await complete(game);
    await game.picture('stage-card');
  });
});
