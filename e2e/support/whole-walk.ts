/**
 * One whole afternoon, played by fingers. Nothing in here sends a command to the rules: only feet and time come from outside. Everything is found by
 * its mark and not by its words, so it plays in every language, with big buttons and for both hands.
 *
 *   const memory = await remember(game);                                  before game.open()
 *   await game.open({ as: 'new' });
 *   await throughTheAttic(game, { age: 'little', friend: 'plumpo' });
 *   await twoThumbs(game);
 *   await walkToSomebody(game);
 *   await meet(game, { plays: true });
 *   await untilSunset(game);
 *   await tellTheDay(game);
 *   await lookBack(game, memory, { friends: 2 });                         what is true at the end of every walk
 */
import { content } from '@game/content';
import type { AgeBand, CharmEffect, ElementId, PlayerState, Species, SpeciesId } from '@game/core';
import { BALANCE, effectOn, MINUTE, miniGameFor, questDone } from '@game/core';
import type { Translator } from '@game/i18n';
import { createTranslator } from '@game/i18n';
import type { Locator } from '@playwright/test';
import type { GameControls } from '../../apps/mobile/src/debug/controls.ts';
import { homeIsTheBiggest, turnCard } from './campfire.ts';
import { unreachable } from './friendly.ts';
import type { Game } from './game.ts';
import { expect, PATIENCE } from './game.ts';
import { holdTime, letTimeRun, play } from './games.ts';
import { drawDuet, drawRibbon } from './meet.ts';

export const known = (id: SpeciesId): Species => content.speciesById.get(id)!;
export const part = (game: Game, id: string | RegExp): Locator => game.page.getByTestId(id).filter({ visible: true });
export const playerOf = async (game: Game): Promise<PlayerState> => (await game.state()).player;
export const encounterOf = async (game: Game) => (await playerOf(game)).encounter;
/** The words of the game in the language that is on. */
export const wordsOf = async (game: Game): Promise<Translator> => createTranslator((await game.state()).device.locale);
const nameOf = async (thing: Locator): Promise<string> => (await thing.getAttribute('aria-label')) ?? '';
/** What has just come hears nobody for a blink. A tap waits for that by itself, a finger that does not wait has to be told. */
const hears = (game: Game): Promise<void> =>
  expect(game.page.getByTestId('first-moments').filter({ visible: true })).toHaveCount(0);
/** Something that moves all the time is never still enough for a tap. */
const touchAsItMoves = async (game: Game, thing: Locator): Promise<void> => {
  await expect(thing).toBeVisible();
  await hears(game);
  await thing.click({ force: true });
};

// ------------------------------------------------------------------------------------------------ what was said and heard

type Diary = ReturnType<GameControls['diary']>;
/** From one opening of the app to the next. */
export interface Life {
  diary: Diary;
  /** Every note that somebody could read, in this order. */
  notes: string[];
}
export interface Memory {
  /** The last one is now. */
  lives(): Promise<Life[]>;
  /** Closes the app and opens it again. A new page begins a new diary, so the old one is kept here. */
  reopen(): Promise<void>;
}

/** Call it before `game.open()`. */
export async function remember(game: Game): Promise<Memory> {
  await game.page.addInitScript(() => {
    const notes: string[] = [];
    Object.assign(globalThis, { notesShown: notes });
    let before: string | null = null;
    new MutationObserver(() => {
      const now = document.querySelector('[data-testid=toast]')?.getAttribute('aria-label') ?? null;
      if (now !== before && now) notes.push(now);
      before = now;
    }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] });
  });
  const over: Life[] = [];
  const life = async (): Promise<Life> => ({
    diary: await game.do((g) => g.diary()),
    notes: await game.page.evaluate(() => (globalThis as unknown as { notesShown: string[] }).notesShown),
  });
  return {
    lives: async () => [...over, await life()],
    async reopen() {
      over.push(await life());
      await game.reopen();
    },
  };
}

/** Notes come one after the other, and they lie in every picture. */
export async function afterAllNotes(game: Game): Promise<void> {
  const note = part(game, 'toast');
  const another = () =>
    note.waitFor({ timeout: 1_500 }).then(
      () => true,
      () => false,
    );
  do await expect(note).toHaveCount(0, { timeout: 20_000 * PATIENCE });
  while (await another());
}

/** What a family would miss, or would be happy to get twice. */
export async function belongings(game: Game) {
  const { wallet, light, bag, xp, level, album, creatures, buddy, quests, walkGoal, personal, trails, trail, ...rest } =
    await playerOf(game);
  const { outing, encounter, stats, wardrobe, flags, profile } = rest;
  return {
    ...{ wallet, light: light.current, bag, xp, level, album, creatures, buddy, quests, walkGoal, trails, trail },
    ...{ encounter, stats, wardrobe, flags, profile },
    visitors: personal.map(({ id, speciesId }) => `${id} ${speciesId}`),
    walk: outing && {
      metres: outing.meters,
      together: outing.together,
      purified: outing.purified,
      wells: outing.wells,
      sunset: outing.sunset,
      extended: outing.extended,
    },
  };
}

// ------------------------------------------------------------------------------------------------ the attic

/** Beat 1: spark, spark, flame. */
export async function wake(game: Game): Promise<void> {
  for (let touches = 0; touches < 3; touches++) await part(game, 'wake').click();
  await part(game, 'welcome-next').click();
}
/** Beats 2 and 3: who plays, and the keeper as it is. */
export async function become(game: Game, age: AgeBand): Promise<void> {
  await part(game, `age-${age}`).click();
  await part(game, 'keeper-done').click();
}
/** Beat 4: the story, from its first bubble to its last. */
export async function hearTheStory(game: Game): Promise<void> {
  await expect(part(game, 'beat-4')).toBeVisible();
  while (await part(game, 'beat-4').isVisible()) {
    const next = part(game, 'story-next');
    if (await next.isVisible()) await next.click({ force: true });
    await game.page.waitForTimeout(200);
  }
}
/** Beat 5. The friend is one of the three that sit there: fortling, plumpo or snoozle. */
export async function choose(game: Game, friend: SpeciesId): Promise<void> {
  await part(game, `friend-${friend}`).click();
  await part(game, 'friends-come').click();
}
/** Beat 6: the first meeting, up to the first page of the album. */
export async function comfortTheFirst(game: Game, friend: SpeciesId, how: How = {}): Promise<void> {
  const { guess, charms: [charm] = [], plays, ribbon } = how;
  await nameTheFeeling(game, friend, guess);
  await giveACharm(game, friend, { effect: charm, plays });
  await expect(part(game, 'ribbon-glass')).toBeVisible({ timeout: 20_000 * PATIENCE });
  await tieTheRibbon(game, friend, ribbon);
  await expect(part(game, 'first-page')).toBeVisible({ timeout: 20_000 * PATIENCE });
  // the sticker lands a moment later, and nobody turns a page before that
  await expect.poll(() => game.do((g) => g.diary().sounds)).toContain('new-page');
}
/** From the first page to the door. */
export async function turnTheFirstPage(game: Game, { talks = true }: Pick<How, 'talks'> = {}): Promise<void> {
  if (talks) await part(game, 'meeting-talked').click();
  await part(game, 'meeting-go-on').click();
  await expect(part(game, 'door')).toBeVisible();
}
/** All beats of the welcome, up to the door. */
export async function throughTheAttic(
  game: Game,
  { age, friend, ...how }: { age: AgeBand; friend: SpeciesId } & How,
): Promise<void> {
  await wake(game);
  await become(game, age);
  await hearTheStory(game);
  await choose(game, friend);
  await comfortTheFirst(game, friend, how);
  await turnTheFirstPage(game, how);
}

// ------------------------------------------------------------------------------------------------ out of the door

/** From the sleeping globe, or from the door of the welcome, to the handshake. */
export async function toTheHandshake(game: Game): Promise<void> {
  const [door, globe] = [part(game, 'door-lets-go'), part(game, 'start-walk')];
  await door.or(globe).click({ timeout: 20_000 * PATIENCE });
  await game.at('handshake');
}
/** Two thumbs, until the globe is there. With big buttons it is one touch for each of them. */
export async function twoThumbs(game: Game): Promise<void> {
  if ((await game.state()).screen !== 'handshake') await toTheHandshake(game);
  const thumbs = [part(game, 'thumb-big'), part(game, 'thumb-small')];
  if ((await game.state()).device.settings.bigButtons) for (const thumb of thumbs) await thumb.click();
  else {
    const names = await Promise.all(thumbs.map(nameOf));
    await game.hold(names, () => expect.poll(async () => (await playerOf(game)).outing).not.toBeNull());
  }
  await outside(game, true);
}
/** For whoever may: "I walk alone today". */
export async function walkAlone(game: Game): Promise<void> {
  if ((await game.state()).screen !== 'handshake') await toTheHandshake(game);
  await part(game, 'handshake-alone').click();
  await outside(game, false);
}
async function outside(game: Game, together: boolean): Promise<void> {
  await game.at('globe');
  await expect(part(game, 'metres')).toBeVisible();
  expect((await playerOf(game)).outing).toMatchObject({ together, sunset: false });
}

const STRETCH_M = 20;
/** To the north-east, a few steps at a time, until this can be seen. */
async function walkUntil(game: Game, there: () => Promise<boolean>, what: string, most: number): Promise<number> {
  for (let walked = 0; ; walked += STRETCH_M) {
    // what has just come along is drawn a moment later
    await game.page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    if (await there()) return walked;
    if (walked >= most) throw new Error(`After ${walked} metres there is still nothing of this: ${what}`);
    await game.do((g, metres) => g.walk(metres, 45), STRETCH_M);
  }
}
/** Walks on until somebody can be greeted, and stands still. */
export async function walkToSomebody(game: Game, { most = 900 } = {}): Promise<void> {
  const hello = part(game, 'say-hello');
  await walkUntil(game, () => hello.isVisible(), 'somebody to greet', most);
  await expect(hello).toBeEnabled();
}
/** Walks on until a well is within reach, stands still and opens it. Somebody may stand beside it: then its button is the small one. */
export async function openAWell(game: Game, { most = 900 } = {}): Promise<void> {
  const words = await wordsOf(game);
  const well = game.control(words('home.well.open'));
  const isHere = () =>
    game.do((g, reach) => {
      const { wells, pos } = g.stores.world.getState();
      return wells.some(
        (one) =>
          one.restsUntil === undefined &&
          (one.at.kind === 'walkby' || Math.hypot(one.pos.x - pos.x, one.pos.y - pos.y) <= reach),
      );
    }, BALANCE.reach.interactM);
  await walkUntil(game, isHere, 'a well', most);
  // whoever still walks is only told to stand still
  await expect(well).toBeVisible();
  const { wells } = (await playerOf(game)).outing!;
  await well.click();
  await expect(game.text(words('home.well.found'))).toBeVisible();
  expect((await playerOf(game)).outing!.wells).toBe(wells + 1);
}
/** Walks on until the round button of the board says that a present waits, and collects it there. Returns the quest. */
export async function collectAPresent(game: Game, { most = 1_500 } = {}): Promise<string> {
  const board = part(game, 'quests');
  await walkUntil(game, async () => /\d/.test(await nameOf(board)), 'a present on the board', most);
  await board.click();
  await game.at('quests');
  const waiting = async () => {
    const { walk, family } = (await playerOf(game)).quests;
    return [...walk, ...family].filter((quest) => questDone(quest) && !quest.claimed).map(({ id }) => id);
  };
  const before = await waiting();
  await part(game, 'collect').click();
  await expect.poll(async () => (await waiting()).length).toBe(before.length - 1);
  const after = await waiting();
  await part(game, 'back').click();
  await game.at('globe');
  return before.find((id) => !after.includes(id))!;
}

// ------------------------------------------------------------------------------------------------ a meeting

/** What a meeting can stop at, so that a test can look, or close the phone. */
export type Phase = 'meet' | 'soothe' | 'answer' | 'ribbon' | 'card' | 'walk';
export interface How {
  /** The first face that is touched. Default: the right one. */
  guess?: 'right' | 'wrong';
  /** What the charm of each round does. The last word counts for all rounds after it. Default: soft. Only soft ones are always there. */
  charms?: CharmEffect[];
  /** Plays the game of the first round to its end, as a child does. All others end with "That is enough". */
  plays?: boolean;
  ribbon?: 'drawn' | 'held' | 'duet';
  /** "We talked about it" */
  talks?: boolean;
  /** Called whenever something new has come, before anybody touches it. */
  look?(phase: Phase): Promise<void>;
}
export interface Met {
  who: SpeciesId;
  /** It needed a little walk, and waits further on. */
  slipped: boolean;
  /** What the charms have really done. */
  effects: CharmEffect[];
  /** What notes have to tell about it afterwards, on the globe. */
  news: string[];
}

/** Whoever stands there is greeted. */
export async function sayHello(game: Game): Promise<SpeciesId> {
  await part(game, 'say-hello').click();
  await game.at('encounter');
  return (await encounterOf(game))!.speciesId;
}

/** Touches a face as soon as the Mist has parted. After a wrong one Wick says what the body does, and then the right one is found. */
export async function nameTheFeeling(game: Game, who: SpeciesId, guess: How['guess'] = 'right'): Promise<void> {
  const { mood } = known(who);
  const question = part(game, 'feeling-question');
  await expect(question).toBeVisible();
  if (guess === 'wrong') {
    await question
      .getByTestId(new RegExp(`^feeling-(?!${mood}$)`))
      .first()
      .click();
    await expect(game.text((await wordsOf(game))(`encounter.hint.${mood}`))).toBeVisible();
  }
  await part(game, `feeling-${mood}`).click();
}

/** Best first: when the wished one does not lie there, the next worse or better one is taken. */
const NEXT_BEST: Record<CharmEffect, CharmEffect[]> = {
  soft: ['soft'],
  plain: ['plain', 'prickly', 'soft'],
  prickly: ['prickly', 'plain', 'soft'],
};
/** One round: takes a charm that does this, and plays its game or says that it is enough. Returns what the charm really does. */
export async function giveACharm(
  game: Game,
  who: SpeciesId,
  { effect = 'soft', plays = false }: { effect?: CharmEffect | undefined; plays?: boolean | undefined } = {},
): Promise<CharmEffect> {
  await expect(part(game, 'charm-table')).toBeVisible();
  const charms = await charmsOn(game);
  const [really, charm] = NEXT_BEST[effect]
    .map((wish) => [wish, charms.find((one) => effectOn(one, known(who)) === wish)] as const)
    .find(([, one]) => one)!;
  // the one that helps begins to shine for a small child, and does not lie still any more
  await touchAsItMoves(game, part(game, `charm-${charm}`));
  if (plays) await playTheGame(game, who);
  else await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
  return really;
}
/** Wick says what the charm did, from the first word to the last. Only then it is clear what comes next: one more charm, the ribbon, or a little walk. */
export async function hearTheAnswer(game: Game, look: () => Promise<void> = async () => {}): Promise<void> {
  const answer = part(game, /^answer-/);
  await expect(answer).toBeVisible();
  await look();
  await expect(answer).toHaveCount(0, { timeout: 20_000 * PATIENCE });
}
/** They come one after the other, and whoever counts at once finds none. */
async function charmsOn(game: Game): Promise<ElementId[]> {
  const look = async () =>
    (await part(game, /^charm-(?!table$)/).evaluateAll((all) => all.map((one) => one.dataset.testid ?? ''))).join();
  let seen = '';
  await expect
    .poll(async () => {
      const before = seen;
      seen = await look();
      return seen !== '' && seen === before;
    })
    .toBe(true);
  return seen.split(',').map((id) => id.replace('charm-', '') as ElementId);
}
/** The whole game, by a hand that does what a child does. It knows the English names of the toys. */
async function playTheGame(game: Game, who: SpeciesId): Promise<void> {
  const glass = part(game, 'game-glass');
  await expect(glass).toBeVisible();
  const { mood, rarity } = known(who);
  const { player, device } = await game.state();
  const helper = player.encounter ? player.profile.helper : 'little';
  // the hands were made for a clock that waits for them. Everything else of the meeting runs on
  await holdTime(game);
  for await (const _ of play(game, { spec: miniGameFor(mood, helper, rarity), big: device.settings.bigButtons }));
  await letTimeRun(game);
}

/** Drawn with a finger, held with a big button, or drawn by two. */
export async function tieTheRibbon(game: Game, who: SpeciesId, way: How['ribbon'] = 'drawn'): Promise<void> {
  const glass = part(game, 'ribbon-glass');
  await expect(glass).toBeVisible();
  if (way === 'drawn') return drawRibbon(game, known(who).seal);
  if (way === 'duet') return drawDuet(game, known(who).seal);
  const hold = part(game, 'ribbon-hold-1');
  await game.hold([await nameOf(hold)], () => expect(glass).toHaveCount(0, { timeout: 15_000 * PATIENCE }));
}

/** Everything from "Say hello" to the globe. */
export async function meet(game: Game, how: How = {}): Promise<Met> {
  const { charms = ['soft'], plays = false, ribbon, talks = false, look = async () => {} } = how;
  const before = await playerOf(game);
  const who = await sayHello(game);
  await look('meet');
  await nameTheFeeling(game, who, how.guess);
  const effects: CharmEffect[] = [];
  while ((await encounterOf(game))?.phase === 'soothe') {
    await expect(part(game, 'charm-table')).toBeVisible();
    await look('soothe');
    const round = effects.length;
    effects.push(await giveACharm(game, who, { effect: charms[round] ?? charms.at(-1), plays: plays && round === 0 }));
    await hearTheAnswer(game, () => look('answer'));
  }
  const slipped = (await encounterOf(game)) === null;
  if (slipped) await expect(part(game, 'walk-way')).toBeVisible();
  else {
    await expect(part(game, 'ribbon-glass')).toBeVisible();
    await look('ribbon');
    await tieTheRibbon(game, who, ribbon);
    // the rules know it at once: whoever closes the game now has this friend all the same
    await expect.poll(() => encounterOf(game)).toBeNull();
    await expect(part(game, 'encounter-card')).toBeVisible({ timeout: 20_000 * PATIENCE });
  }
  await look(slipped ? 'walk' : 'card');
  if (talks && !slipped) await part(game, 'encounter-talked').click();
  const news = await newsBetween(game, before, await playerOf(game));
  await part(game, 'encounter-go-on').click();
  await game.at('globe');
  return { who, slipped, effects, news };
}

/** What a family has to hear of when it comes back from a screen that tells everything by itself. */
async function newsBetween(game: Game, before: PlayerState, after: PlayerState): Promise<string[]> {
  const words = await wordsOf(game);
  const doneIn = ({ quests }: PlayerState) => [...quests.walk, ...quests.family].filter(questDone).map(({ id }) => id);
  const fresh = doneIn(after).filter((id) => !doneIn(before).includes(id));
  const titles = await game.do(
    (g, ids) => ids.map((id) => g.stores.game.getState().content.questById.get(id)?.title ?? ''),
    fresh,
  );
  return [
    ...titles.map((quest) => words('shell.note.questDone', { quest })),
    ...(after.level > before.level ? [words('shell.note.levelUp', { level: after.level })] : []),
  ];
}

// ------------------------------------------------------------------------------------------------ home

/** Playing time goes by until the light of this walk is used up. */
export async function untilSunset(game: Game): Promise<void> {
  const home = part(game, 'sunset-campfire');
  for (let minutes = 0; !(await home.isVisible()) && minutes < 60; minutes += 5)
    await game.do((g, ms) => g.passTime(ms), 5 * MINUTE);
  await expect(home).toBeVisible();
}
/** To the fire, at sunset or before it. */
export async function toTheFire(game: Game): Promise<void> {
  const [late, early] = [part(game, 'sunset-campfire'), part(game, 'to-campfire')];
  if (await late.isVisible()) await late.click();
  else {
    await early.click();
    await part(game, 'dialog-yes').click();
  }
  await game.at('campfire');
  await expect(part(game, 'campfire-home')).toBeVisible();
}
export interface Evening {
  /** "We talked about it", if there is something left to talk about. */
  talks?: boolean;
  look?(card: number, cards: number): Promise<void>;
}
/** All cards of the campfire with their stories, then Home and "Good night, phone", and back on the globe. Home is the biggest button on every card. */
export async function tellTheDay(
  game: Game,
  { talks = false, look = async () => {} }: Evening = {},
): Promise<{ cards: number; story: boolean }> {
  await expect(part(game, 'campfire-home')).toBeVisible();
  const place = game.page.getByLabel(/^\d (of|de) \d$/).filter({ visible: true });
  const cards = Number((await nameOf(place)).at(-1));
  let story = false;
  for (let card = 1; card <= cards; card++) {
    if (card > 1) await turnCard(game);
    await expect(place).toHaveAttribute('aria-label', new RegExp(`^${card} `));
    await afterAllNotes(game);
    await homeIsTheBiggest(game);
    await look(card, cards);
    const talked = part(game, 'campfire-talked');
    if (talks && (await talked.isVisible()) && (await inTheMiddle(talked))) await talked.click();
    const told = part(game, 'campfire-story');
    if (!story && (await told.isVisible()) && (await inTheMiddle(told))) {
      await told.click();
      await hearItAll(game);
      story = true;
    }
  }
  await part(game, 'campfire-home').click();
  await goodNight(game);
  return { cards, story };
}
/** The card beside the one in the middle peeks out from the edge of the screen. */
async function inTheMiddle(thing: Locator): Promise<boolean> {
  const { x, width } = (await thing.boundingBox())!;
  const screen = thing.page().viewportSize()!.width;
  return x >= 0 && x + width <= screen;
}
/** A story on its own screen, up to its last bubble, and back to the fire. */
async function hearItAll(game: Game): Promise<void> {
  await game.at('story');
  while ((await game.state()).screen === 'story') {
    const next = part(game, 'story-next');
    if (await next.isVisible()) await next.click({ force: true });
    await game.page.waitForTimeout(200);
  }
  await game.at('campfire');
}
/** The last picture of the day. One touch, and the globe sleeps. */
export async function goodNight(game: Game): Promise<void> {
  await part(game, 'good-night').click();
  await game.at('globe');
  await expect(part(game, 'good-night')).toHaveCount(0);
}

// ------------------------------------------------------------------------------------------------ what is true at the end

/**
 * Every button is inside of the picture and under nothing else, or can be brought there by scrolling. A friend can be touched as well, but nobody
 * needs that to go on: on a small phone it looks out from behind its card.
 */
export async function everythingInReach(game: Game): Promise<void> {
  await hears(game);
  const friend = part(game, 'encounter-friend');
  const name = (await friend.count()) ? await nameOf(friend.first()) : null;
  const covered = await unreachable(game.page.locator('body'));
  expect(covered.filter((one) => !name || !one.endsWith(`over "${name}"`))).toEqual([]);
}

/** A number with a unit of time, or a clock. */
const TIME = /\d\s?(?:min|mins|minutes?|minutos?|sec|secs|seconds?|seg|segundos?|h|hours?|horas?)\b|\d:\d\d/i;
/** Rule of the charter: nothing on the globe counts down. No words about time, and no number that changes while everybody stands still. */
export async function noCountdown(game: Game): Promise<void> {
  await game.at('globe');
  const read = () =>
    game.page.evaluate(() => {
      const found: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const element = node.parentElement;
        const text = node.textContent?.trim() ?? '';
        if (!/\d/.test(text) || !element?.checkVisibility({ visibilityProperty: true })) continue;
        // a grown-up gives a quarter of an hour more there: nothing runs out
        if (element.closest('[data-testid=more-daylight], [data-testid=toast], script, style')) continue;
        found.push(text);
      }
      return found;
    });
  const before = await read();
  expect(before.filter((text) => TIME.test(text))).toEqual([]);
  await game.do((g, ms) => g.passTime(ms), MINUTE);
  expect(await read(), 'numbers on the globe after one more minute').toEqual(before);
}

/** What was kept back while a screen told everything by itself. Each note comes once. */
export async function everythingIsTold(memory: Memory, news: readonly string[]): Promise<void> {
  for (const note of news)
    await expect
      .poll(async () => (await memory.lives()).flatMap(({ notes }) => notes).filter((one) => one === note).length, {
        message: `"${note}" should be told once`,
        timeout: 40_000 * PATIENCE,
      })
      .toBe(1);
}

/** Things that happen once: whoever hears of them again wonders what is wrong. A star, a present for the feet or a heart may come twice. */
function onlyOnce(words: Translator): RegExp {
  const ANY = 'ANY';
  const texts = [
    words('shell.note.questDone', { quest: ANY }),
    words('shell.note.stageDone', { stage: ANY }),
    words('shell.note.joined', { name: ANY }),
    words('shell.note.levelUp', { level: ANY }),
    words('shell.note.dusk'),
  ];
  return new RegExp(texts.map((text) => `^${text.replace(/[.?!]/g, '\\$&').replace(ANY, '.+')}$`).join('|'));
}
const twice = (all: readonly string[]): string[] => all.filter((one, i) => all.indexOf(one) !== i);
/**
 * The themes one after the other. The diary writes the same one again whenever instruments join or leave and when it comes back after the silence of
 * the true colours, so this finds a wrong theme between two places, and not one that begins again.
 */
const placesIn = (music: readonly (string | null)[]): string =>
  music
    .filter((theme) => theme !== null)
    .filter((theme, i, all) => theme !== all[i - 1])
    .map((theme) => `${theme} `)
    .join('');

/**
 * What is true at the end of every walk, whoever was on it. friends = all who came along since the test began, pages = so many of them are new in the
 * album. reminders = what a grown-up has asked for (T-027), and nobody else is ever called back.
 */
export async function lookBack(
  game: Game,
  memory: Memory,
  { friends, pages = friends, reminders = 0 }: { friends: number; pages?: number; reminders?: number },
): Promise<void> {
  await afterAllNotes(game);
  const lives = await memory.lives();
  const heard = (sound: string) => lives.flatMap(({ diary }) => diary.sounds).filter((one) => one === sound);
  expect(heard('true-colours'), 'one great moment for each friend').toHaveLength(friends);
  expect(heard('new-page'), 'one new page for each new friend').toHaveLength(pages);
  const globe = await game.do((g) => {
    const { content: all, player } = g.stores.game.getState();
    return all.realmById.get(player.realm)!.theme.music;
  });
  const silences = lives.flatMap(({ diary }) => diary.music).filter((theme) => theme === null);
  expect(silences, 'the music only holds its breath for the great moment of a friend').toHaveLength(friends);
  for (const { diary } of lives) {
    expect(placesIn(diary.music), 'each place has its own music, in the order of the walk').toMatch(
      new RegExp(`^(main-theme )?(${globe} )?(campfire )?(${globe} )?$`),
    );
    expect(diary.notes, 'nobody is called back').toHaveLength(reminders);
  }
  const words = await wordsOf(game);
  const told = lives.flatMap(({ notes }) => notes).filter((note) => onlyOnce(words).test(note));
  expect(twice(told), `notes that came twice: ${told.join(' | ')}`).toEqual([]);
}
