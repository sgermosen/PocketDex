/**
 * Families with an account on the test server, on as many phones as a test likes.
 *
 *   test('a child asks for a trade', async ({ game: mum, anotherPhone }) => {
 *     await mum.open({ age: 'adult' });
 *     await signUp(mum);
 *     const kid = await anotherPhone({ age: 'kid' });
 *     await pair(kid, await addKid(mum));
 */
import { randomInt, randomUUID } from 'node:crypto';
import { content } from '@game/content';
import type { AgeBand, Command, Creature } from '@game/core';
import { charmEffect, DEFAULT_AVATAR, nickname } from '@game/core';
import type { Locator } from '@playwright/test';
import { LEGAL } from '../../apps/mobile/src/generated/legal.ts';
import type { Game } from './game.ts';
import { expect } from './game.ts';

/**
 * Phones with an account live in the real time: the server refuses whatever is older than a week, and open() goes to a day in May.
 * It is always about three in the afternoon where a pretend phone lives.
 */
export const inRealTime = (game: Game): Promise<void> =>
  game.do((g) => g.setTime(new Date(Date.now() + g.services.clock.tz() * 60_000).toISOString()));

/**
 * Makes the guest on this phone the first grown-up of a new family, and confirms the address with the link of the mail.
 * confirmed: false leaves the letter unopened. Until confirm() there is no child, no code and no purchase.
 */
export async function signUp(
  game: Game,
  { confirmed = true }: { confirmed?: boolean } = {},
): Promise<{ email: string; password: string }> {
  await inRealTime(game);
  const [email, password] = [`${randomUUID()}@family.test`, 'three little lanterns'];
  await game.do((g, me) => g.stores.session.getState().register({ ...me, birthYear: 1985 }), { email, password });
  if (confirmed) await confirm(game, email);
  return { email, password };
}

/** Opens the link of the mail in a browser, as a person would do. */
export async function confirm(game: Game, email: string): Promise<void> {
  // the secret of the link stands behind the #, other links of the mail have none
  const link = /https?:\/\/\S+#\S+/.exec(game.mail(email))?.[0];
  if (!link) throw new Error('The mail contains no link');
  const browser = await game.page.context().newPage();
  const confirmed = browser.waitForResponse((reply) => reply.url().endsWith('/v1/auth/verify-email') && reply.ok());
  await browser.goto(link);
  await browser.getByRole('button', { name: 'This is my address' }).click();
  await confirmed;
  await browser.close();
  await game.do((g) => g.stores.session.getState().refresh());
}

/** The second grown-up of a family that exists already. */
export async function joinAsGrownUp(first: Game, second: Game): Promise<{ email: string }> {
  const { code } = await first.do((g) => {
    g.parent(true);
    return g.services.net.call('POST /v1/family/invite');
  });
  const email = `${randomUUID()}@family.test`;
  await inRealTime(second);
  await second.do((g, me) => g.stores.session.getState().register({ ...me, birthYear: 1983 }), {
    email,
    password: 'three little lanterns',
    familyCode: code,
  });
  await first.do((g) => g.stores.session.getState().refresh());
  return { email };
}

/** Adds a child on the phone of a grown-up. The code brings a second phone into the family. Names come from the word lists of the game. */
export async function addKid(
  game: Game,
  { name = nickname(randomInt(1e9)), ageBand = 'kid' }: { name?: string; ageBand?: Exclude<AgeBand, 'adult'> } = {},
): Promise<{ id: string; name: string; code: string }> {
  const added = await game.do(
    async (g, kid) => {
      g.parent(true);
      const { net } = g.services;
      const { playerId: id } = await net.call('POST /v1/family/kids', { body: kid });
      const { code } = await net.call('POST /v1/family/players/:id/pair-code', { params: { id } });
      await g.stores.session.getState().refresh();
      return { id, code };
    },
    { nickname: name, ageBand, avatar: DEFAULT_AVATAR, consentVersion: LEGAL.en['parental-consent'].version },
  );
  return { ...added, name };
}

export async function pair(game: Game, { code }: { code: string }): Promise<void> {
  await inRealTime(game);
  await game.do((g, word) => g.stores.session.getState().pair(word), code);
}

/** Two grown-ups of different families, both with an account and a confirmed address: one asks, and the other one says yes. */
export async function becomeFriends(first: Game, second: Game): Promise<void> {
  const code = await first.do((g) => g.stores.session.getState().friendCode!);
  await second.do((g, code) => g.services.net.call('POST /v1/friends', { body: { code } }), code);
  const id = await second.do((g) => g.state().session.playerId!);
  await first.do((g, id) => g.services.net.call('POST /v1/friends/:id/accept', { params: { id } }), id);
}

/**
 * Somebody who may move to another family. Friends from the time as a guest never may, so the free cloud of the week brings a visitor to a phone
 * with an account, and the whole encounter is played by the rules. Needs the real time.
 */
export async function befriendOnServer(game: Game): Promise<Creature> {
  const run = (command: Command) =>
    game.do((g, command) => {
      const result = g.run(command);
      if (!result.ok) throw new Error(`${command.type}: ${result.error} (${result.message})`);
      return g.state().player;
    }, command);
  await run({ type: 'outing.start', together: true });
  const { personal, creatures: before } = await run({ type: 'item.use', item: 'cloud-ride' });
  const visitor = personal.at(-1)!;
  const { mood, element } = content.speciesById.get(visitor.speciesId)!;
  await run({ type: 'purify.start', from: { kind: 'personal', id: visitor.id }, mode: 'steps' });
  let { encounter } = await run({ type: 'purify.feeling', guess: mood });
  while (encounter?.phase === 'soothe') {
    const charm = encounter.charms.find((one) => charmEffect(one, element) === 'soft') ?? encounter.charms[0]!;
    ({ encounter } = await run({ type: 'purify.round', charm, score: 1 }));
  }
  const { creatures } = await run({ type: 'purify.seal', quality: 1 });
  // a new friend sits down in the team by itself, and nobody from the team can be traded
  await run({ type: 'creature.team', uids: [] });
  await game.do(async (g) => {
    await g.stores.game.getState().syncNow();
    g.nav.reset('globe');
  });
  // the praise waits until the meeting is over: one note after the other, with a breath in between. It would hang over the next page
  const notes = game.page.getByTestId('toast');
  await expect(async () => {
    for (let look = 0; look < 10; look++) {
      expect(await notes.count()).toBe(0);
      await game.page.waitForTimeout(120);
    }
  }).toPass({ timeout: 40_000 });
  return Object.values(creatures).find(({ uid }) => !before[uid])!;
}

/**
 * A hand that trembles: it touches once, and goes on at the same place in every picture of the next third of a second. Whatever comes to lie
 * there by then was not meant. next = the mark of what the first touch brings, when that takes a while.
 */
export async function tremble(control: Locator, next?: string): Promise<void> {
  await control.click({ trial: true });
  await control.evaluate(async (one: HTMLElement, mark) => {
    const { x, y, width, height } = one.getBoundingClientRect();
    const picture = () => new Promise(requestAnimationFrame);
    one.click();
    while (mark && !document.querySelector(`[data-testid="${mark}"]`)) await picture();
    for (const end = performance.now() + 300; performance.now() < end; await picture())
      (document.elementFromPoint(x + width / 2, y + height / 2) as HTMLElement | null)?.click();
  }, next);
}
