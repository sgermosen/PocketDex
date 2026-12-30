/**
 * The eight pictures of docs/store/PICTURES.md, one state each. A state that looks poor gets another hour, other friends or another place for the
 * camera, never another rule: everything here can be played.
 */
import { randomInt } from 'node:crypto';
import { content } from '@game/content';
import type { SpeciesId } from '@game/core';
import { nickname, strandsOf } from '@game/core';
import type { Locator } from '@playwright/test';
import { EDGE } from '../../apps/mobile/src/meet/edge.ts';
import { addKid, signUp } from '../support/family.ts';
import type { Game } from '../support/game.ts';
import { expect, test } from '../support/game.ts';
import { goOn, stopTime } from '../support/meet.ts';
import type { Finger } from './shoot.ts';
import { shoot, shootKitchen } from './shoot.ts';

const known = (id: SpeciesId) => content.speciesById.get(id)!;
const part = (game: Game, id: string | RegExp): Locator => game.page.getByTestId(id).filter({ visible: true });

/** Out for a walk together, in front of the painted sky: the 3D picture comes when everything is ready for it. */
async function outside(game: Game, at: string): Promise<void> {
  await game.open({ age: 'adult', at });
  await game.do(async (g) => {
    g.sandbox(true);
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
}
/** The same phone, now with the 3D picture in its best quality. */
async function lightsOn(game: Game): Promise<void> {
  await game.reopen({ stage: true });
  await game.do((g) => {
    g.sandbox(true);
    g.quality('high');
  });
}
/** Somebody sits in the Mist. calm = it has got everything it needs, and only the ribbon is missing. */
async function meet(game: Game, who: SpeciesId, { calm = false } = {}): Promise<void> {
  await game.do(
    (g, { id, mood, calm }) => {
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      if (!calm) return;
      g.run({ type: 'purify.feeling', guess: mood });
      const now = () => g.stores.game.getState().player.encounter;
      while (now()?.phase === 'soothe') g.run({ type: 'purify.round', charm: now()!.charms[0]!, score: 1 });
    },
    { id: who, mood: known(who).mood, calm },
  );
  await game.at('encounter');
}

test('1 · born from a sock', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await meet(game, 'soxolo', { calm: true });
  await lightsOn(game);
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await game.everythingOnStage();
  // the big button draws the ribbon by itself: a finger needs fifty steps, and each of them waits for a picture of the stage
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true }));
  await part(game, 'ribbon-hold-1').hover();
  await game.page.mouse.down();
  await expect.poll(async () => (await game.state()).player.encounter).toBeNull();
  await game.page.mouse.up();
  await expect(part(game, 'encounter-card')).toBeVisible();
  await stopTime(game);
  await game.do((g) => g.stores.device.getState().change({ bigButtons: false }));
  await game.everythingOnStage({ longer: 2 });
  await shoot(game, 1);
});

test('2 · the globe', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await game.do(async (g) => {
    await g.place(400);
    g.parent(false);
    await g.walk(40, 30);
    g.call('plumpo');
    g.call('mallowink', { placeSeed: 11 });
    g.well();
  });
  await lightsOn(game);
  await game.everythingOnStage({ longer: 2 });
  await shoot(game, 2);
});

test('3 · the campfire', async ({ game }) => {
  await outside(game, '2026-05-30T20:30');
  await game.do(async (g) => {
    await g.walk(840, 45);
    for (const id of ['bedgehog', 'mallowink', 'lampkin', 'soxolo']) g.befriend(id);
  });
  await lightsOn(game);
  await game.do((g) => g.nav.push('campfire'));
  await expect(part(game, 'campfire-home')).toBeVisible();
  await game.everythingOnStage({ longer: 2 });
  await shoot(game, 3);
});

test('4 · how it feels', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await meet(game, 'creakle');
  await lightsOn(game);
  await expect(part(game, 'feeling-question')).toBeVisible();
  await game.everythingOnStage({ longer: 2 });
  await shoot(game, 4);
});

/** Two fingers begin at their ends of the ribbon and stop in the middle of their way. They stay on the glass. */
async function halfADuet(game: Game, who: SpeciesId, share: number): Promise<Finger[]> {
  await part(game, 'ribbon-hands').click();
  const glass = part(game, 'ribbon-glass');
  await expect(glass).toBeVisible();
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await game.page.waitForTimeout(1_000);
  const { x: left, y: top, width } = (await glass.boundingBox())!;
  const size = width - EDGE * 2;
  const ways = strandsOf(known(who).seal, true).map((line) =>
    line.map(({ x, y }) => ({ x: left + EDGE + x * size, y: top + EDGE + y * size })),
  );
  const at = (step: number) =>
    ways.map((way, id) => ({ ...way[Math.round(((way.length - 1) * share * step) / STEPS)]!, id }));
  const hand = await game.page.context().newCDPSession(game.page);
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0).slice(0, 1) });
  await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0) });
  for (let step = 1; step <= STEPS; step++)
    await hand.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(step) });
  // one big, one small
  return at(STEPS).map(({ x, y }, i) => ({ x, y, radius: i ? 22 : 34 }));
}
const STEPS = 14;

test('5 · one ribbon, two fingers', async ({ game }) => {
  await outside(game, '2026-05-30T17:30');
  await meet(game, 'bedgehog', { calm: true });
  await lightsOn(game);
  await expect(part(game, 'ribbon-glass')).toBeVisible();
  await game.everythingOnStage({ longer: 2 });
  const fingers = await halfADuet(game, 'bedgehog', 0.6);
  await stopTime(game);
  await shoot(game, 5, { fingers });
  await goOn(game);
});

test('6 · a real kitchen', async ({ page }) => {
  await shootKitchen(page);
});

test('7 · a festival', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do(async (g) => {
    await g.festival('home-lights');
    g.run({ type: 'flag', key: 'seen:festival:home-lights', value: Number(g.time().slice(0, 4)) });
    g.nav.push('festival');
  });
  await game.at('festival');
  await shoot(game, 7);
});

test('8 · the rules', async ({ game }) => {
  await game.open({ age: 'adult' });
  await signUp(game);
  const { id } = await addKid(game, { name: nickname(randomInt(1e9)) });
  await game.do((g, playerId) => {
    g.grownUp('yes');
    g.nav.push('safety', { playerId });
  }, id);
  await expect(part(game, 'rule-day')).toBeVisible();
  await shoot(game, 8);
});
