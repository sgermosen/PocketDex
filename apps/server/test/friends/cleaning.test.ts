/** What is over between families disappears after 90 days (docs/legal/DATA_MAP.md, part E). A friendship stays. */
import { DAY } from '@game/core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { removeOld } from '../../src/jobs/cleaning.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { accept, ask, befriend, end, family, noticesOf, questionsOf, seenBy, sign } from './support.ts';

let world: World;
beforeEach(async () => {
  world = await startWorld();
});
afterEach(() => world?.close());

const clean = () => removeOld(world.services.base);
const count = async (table: string): Promise<number> =>
  (await world.db.query<{ n: number }>(`SELECT count(*) AS n FROM ${table}`))[0]!.n;

it('friends stay, opened gifts and answers go', async () => {
  const [{ kid: ada }, { kid: ben }] = [await family(world), await family(world)];
  await befriend(world, ada, ben);
  const give = () => ada.ok('POST /v1/gifts', { body: { to: ben.id, emote: 'heart' } });
  await give();
  world.clock.advance(DAY);
  await give();
  const [first] = await ben.ok('GET /v1/gifts');
  await ben.ok('POST /v1/gifts/:id/open', { params: { id: first!.id } });

  world.clock.advance(89 * DAY);
  expect(await clean()).toMatch(/ 0 gifts, 0 requests, 0 questions, /);
  // two grown-ups answered on the first day
  expect([await count('gifts'), await count('approvals')]).toEqual([2, 2]);
  world.clock.advance(1);
  expect(await clean()).toMatch(/ 0 gifts, 0 requests, 2 questions, /);
  world.clock.advance(DAY);
  expect(await clean()).toMatch(/ 1 gifts, 0 requests, 0 questions, /);

  world.clock.advance(400 * DAY);
  await clean();
  // what nobody has opened still waits: rest never costs anything
  expect(await count('gifts')).toBe(1);
  expect(await count('friendships')).toBe(1);
});

it('who was friends with whom goes 90 days after the end, and in silence', async () => {
  const [{ kid: ada }, { kid: ben }] = [await family(world), await family(world)];
  await befriend(world, ada, ben);
  world.clock.advance(200 * DAY);
  await end(ada, ben);
  world.clock.advance(90 * DAY);
  expect(await clean()).toMatch(/ 0 friendships that have ended/);
  world.clock.advance(1);
  expect(await noticesOf(world, async () => expect(await clean()).toMatch(/ 1 friendships that have ended/))).toEqual(
    [],
  );
  expect(await count('ended_friendships')).toBe(0);
});

it('a request that nobody has finished goes in silence, with its question', async () => {
  const [one, two, three] = [await family(world), await family(world), await family(world)];
  await ask(one.kid, two.kid);
  await ask(one.kid, three.kid);
  await sign(world, one.kid);
  await accept(two.kid, one.kid);
  world.clock.advance(90 * DAY);
  await clean();
  expect(await count('friendships')).toBe(2);
  expect(await questionsOf(world, two.kid)).toHaveLength(1);
  world.clock.advance(1);
  world.mails.length = 0;
  expect(await noticesOf(world, clean)).toEqual([]);
  await world.settled();
  expect(world.mails).toEqual([]);
  expect([await count('friendships'), await count('approvals')]).toEqual([0, 0]);
});

describe('every side has 90 days of its own', () => {
  const later = async (days: number) => {
    world.clock.advance(days * DAY + 1);
    await clean();
  };

  it('so a fresh request does not go with an old one that nobody could see', async () => {
    const [one, two] = [await family(world), await family(world)];
    await ask(one.kid, two.kid);
    await later(80);
    await ask(two.kid, one.kid);
    await later(10);
    // the first child is asked again when it asks again, and the other one has not lost its place
    expect(await seenBy(one.kid, two.kid)).toBeNull();
    expect(await questionsOf(world, one.kid)).toEqual([]);
    expect(await seenBy(two.kid, one.kid)).toBe('waitingParent');
    expect(await questionsOf(world, two.kid)).toHaveLength(1);
    await sign(world, two.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('incoming');
    await accept(one.kid, two.kid);
    await sign(world, one.kid);
    expect(await seenBy(two.kid, one.kid)).toBe('friend');
  });

  it('from the last yes, and whoever asks again afterwards is asked again as well', async () => {
    const [one, two] = [await family(world), await family(world)];
    await ask(one.kid, two.kid);
    await later(89);
    await sign(world, one.kid);
    await later(80);
    expect((await accept(two.kid, one.kid)).body.status).toBe('waitingParent');
    await later(10);
    expect(await seenBy(one.kid, two.kid)).toBeNull();
    expect(await seenBy(two.kid, one.kid)).toBe('waitingParent');
    expect((await ask(one.kid, two.kid)).body.status).toBe('waitingParent');
    expect(await questionsOf(world, one.kid)).toHaveLength(1);
    await sign(world, one.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('outgoing');
    await sign(world, two.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('friend');
  });
});

it('a question about somebody who has been deleted goes at the next cleaning', async () => {
  const [one, two] = [await family(world), await family(world)];
  await ask(one.kid, two.kid);
  await two.parent.ok('DELETE /v1/family/players/:id', {
    params: { id: two.kid.id },
    body: { password: two.parent.password },
  });
  expect(await seenBy(one.kid, two.kid)).toBeNull();
  expect(await one.parent.ok('GET /v1/approvals')).toEqual([]);
  expect((await one.parent.ok('GET /v1/me')).pendingApprovals).toBe(0);
  expect(await count('approvals')).toBe(1);
  await clean();
  expect(await count('approvals')).toBe(0);
});
