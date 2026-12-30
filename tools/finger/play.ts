/** The first day of a family with this app, and the next time that they open it. Every chapter begins where the one before it has ended. */
import { setTimeout as sleep } from 'node:timers/promises';
import { BALANCE } from '@game/core';
import { createTranslator } from '@game/i18n';
import { comfort } from './meeting.ts';
import type { Player } from './player.ts';

const AGE = 'kid';
const FRIEND = 'snoozle';
/** Three heartbeats and some. A phone that is still painting sees both thumbs only when they are gone, so they stay longer the next time. */
const HOLD_MS = [9_000, 25_000, 60_000];
/** Somebody has to come within so many steps. */
const MOST_STEPS = 1_500;
/** The first four steps only show that somebody walks. */
const LEAST = 0.85;
/** After so many the app has to show the first metres. */
const FIRST_STEPS = 120;

/** "310 m", "1.2 km", "1,2 km" */
export function metres(words: string): number {
  const [, number = '', unit] = words.replace(/\s/g, ' ').match(/([\d.,]+) ?(km|m)\b/) ?? [];
  return Number(number.replace(',', '.')) * (unit === 'km' ? 1_000 : 1);
}

async function attic(p: Player): Promise<void> {
  await p.see('wake');
  await p.picture('attic');
  // spark, spark, flame
  for (let touches = 0; touches < 3; touches++) await p.tap('wake');
  if (!(await p.within(20_000, 'welcome-next'))) await p.tap('wake', 'welcome-next');
  await p.picture('awake');
  await p.tap('welcome-next', `age-${AGE}`);
  await p.picture('who-plays');
  await p.tap(`age-${AGE}`, 'keeper-done');
  await p.picture('keeper');
  await p.tap('keeper-done', 'story-next');
  await p.picture('story');
  const friend = `friend-${FRIEND}`;
  for (let now = await p.see(friend, 'story-next'); now.id !== friend; now = await p.see(friend, 'story-next')) {
    await p.touch(now);
    await p.within(1_000, friend);
  }
  await p.picture('friends');
  await p.tap(friend, 'friends-come');
}

async function firstFriend(p: Player): Promise<void> {
  await p.tap('friends-come', /^meeting-/);
  await comfort(p, 'first-page');
  await p.picture('first-page');
  await p.tap('meeting-talked');
  await p.tap('meeting-go-on', 'door');
  await p.see('door-lets-go');
  await p.picture('door');
}

async function thumbs(p: Player): Promise<void> {
  await p.tap('door-lets-go', 'thumb-big');
  await p.picture('two-thumbs');
  for (const ms of HOLD_MS) {
    await p.hold(ms, 'thumb-big', 'thumb-small');
    // a busy phone needs a minute from the last heartbeat to the globe. The thumbs are gone before that
    if (await p.within(p.phone.patience / 3, 'metres')) break;
    if (!(await p.there('thumb-big'))) break;
  }
  await p.see('metres');
  await p.picture('globe');
}

/** What the app has counted. A busy phone draws the last steps long after the feet stand still, and a look at it is old when it comes. */
async function countedOf(p: Player, walked: number): Promise<number> {
  for (const end = Date.now() + p.phone.patience; ; await sleep(1_000)) {
    const counted = metres(await p.words('metres'));
    if (counted >= walked * LEAST || Date.now() > end) return counted;
  }
}

async function walk(p: Player): Promise<void> {
  p.legs.walk();
  while (!(await p.within(5_000, 'say-hello'))) {
    const steps = p.legs.steps();
    if (steps > MOST_STEPS) p.stuck(`nobody has come within ${MOST_STEPS} steps`);
    if (steps > FIRST_STEPS && !metres(await p.words('metres'))) p.stuck(`it has not counted one of ${steps} steps`);
  }
  await p.picture('somebody');
  await p.legs.stand();
  const walked = p.legs.steps() * BALANCE.movement.strideM[AGE];
  const counted = await countedOf(p, walked);
  p.say(`  · ${p.legs.steps()} steps are ${Math.round(walked)} m, and the app says ${counted} m`);
  if (counted >= walked * LEAST && counted <= walked * 1.1) return;
  for (const line of p.phone.felt()) p.say(`    ${line}`);
  p.stuck('it has not counted what was walked');
}

async function meeting(p: Player): Promise<void> {
  await p.tap('say-hello', /^beat-/);
  await p.picture('mist');
  await comfort(p, 'encounter-card', false);
  await p.picture('new-friend');
  await p.tap('encounter-go-on', 'to-campfire');
}

async function campfire(p: Player): Promise<void> {
  // a slow phone needs so long for one meeting that the light of the walk is used up. Then home is the big button, and nobody asks any more
  const way = await p.see('sunset-campfire', 'to-campfire');
  if (way.id === 'sunset-campfire') await p.tap('sunset-campfire', 'campfire-home');
  else {
    await p.tapOnce('to-campfire', 'dialog-yes');
    await p.tap('dialog-yes', 'campfire-home');
  }
  await p.picture('campfire');
  await p.tap('campfire-home', 'good-night');
  await p.picture('good-night');
  await p.tap('good-night', 'tab-globe');
}

/** Whoever closes the app and opens it on the next day finds everybody again. */
async function again(p: Player): Promise<void> {
  await p.phone.close();
  await p.phone.open();
  let first = await p.see('wake', 'tab-globe', 'encounter-later', 'to-campfire');
  if (first.id === 'wake') p.stuck('the phone has forgotten everything');
  await p.picture('opened-again');
  // somebody got stuck on the walk, so the app goes on in the middle of it. The rest of the day is worth a look all the same
  if (first.id === 'encounter-later') first = await p.tap('encounter-later', 'to-campfire');
  if (first.id === 'to-campfire') await campfire(p);
}

/** Closes what the chapter before has left open. */
async function tidy(p: Player): Promise<void> {
  if (!(await p.there('sheet-veil'))) return;
  await p.phone.back();
  await p.gone('sheet-veil');
}

async function garden(p: Player, made: number): Promise<void> {
  await tidy(p);
  await p.tap('tab-garden', 'everybody');
  await p.picture('garden');
  await p.tap('everybody', 'everybody-list');
  const friends = (await p.things()).filter((one) => one.id?.startsWith('friend-'));
  await p.picture('everybody');
  if (friends.length !== made) p.stuck(`${made} friends were made, and ${friends.length} live in the garden`);
  await p.phone.back();
  await p.see('everybody');
}

async function tabs(p: Player): Promise<void> {
  await tidy(p);
  for (const tab of ['album', 'saga', 'family', 'globe']) {
    await p.tap(`tab-${tab}`, `screen-${tab}`);
    await p.within(6_000);
    await p.picture(`tab-${tab}`);
  }
}

async function spanish(p: Player): Promise<void> {
  const t = createTranslator('es');
  await tidy(p);
  await p.tap('hud-keeper', 'settings-list');
  await p.picture('settings');
  await p.touch(await p.reach('language-es', p.phone.height));
  await p.within(4_000);
  await p.picture('ajustes');
  await p.phone.back();
  await p.see('tab-garden');
  await p.phone.close();
  await p.phone.open();
  await p.see('tab-garden');
  const words = await p.words('tab-garden');
  if (!words.includes(t('shell.tabs.garden'))) p.stuck(`the tab of the garden says "${words}"`);
  await p.picture('en-casa');
}

/** true = the whole day went well. */
export async function play(p: Player): Promise<boolean> {
  await p.phone.open();
  const first =
    (await p.chapter('the attic', () => attic(p))) && (await p.chapter('the first friend', () => firstFriend(p)));
  if (!first) return false;
  const second =
    (await p.chapter('two thumbs', () => thumbs(p))) &&
    (await p.chapter('a walk', () => walk(p))) &&
    (await p.chapter('somebody in the Mist', () => meeting(p)));
  const home = second && (await p.chapter('the campfire', () => campfire(p)));
  const back = await p.chapter('opened again', () => again(p));
  if (!back) return false;
  const all = [
    await p.chapter('everybody in the garden', () => garden(p, second ? 2 : 1)),
    await p.chapter('the five tabs', () => tabs(p)),
    await p.chapter('in Spanish, and still after a new start', () => spanish(p)),
  ];
  return home && all.every(Boolean);
}
