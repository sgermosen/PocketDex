/** What the second pair of eyes tried: to find out who waits, and to leave in the same moment. */
import { DAY, HOUR, Rng } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { accept, ask, end, family, noticesOf, questionsOf } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

interface Place {
  me: { parent: Phone; kid: Phone };
  /** A child whose grown-ups never answer. */
  other: { parent: Phone; kid: Phone };
  third: Phone;
  /** Ids are random: people are called by what they are, everything else gets a number. */
  names: Map<string, string>;
}

async function place(): Promise<Place> {
  const [me, other, third] = [await family(world), await family(world), await world.parent()];
  const names = new Map([
    [me.kid.id, 'me'],
    [me.parent.id, 'my grown-up'],
    [(await me.parent.ok('GET /v1/me')).family.id, 'my family'],
    [other.kid.id, 'other'],
    [third.id, 'third'],
  ]);
  return { me, other, third, names };
}

async function answerFirst(grownUp: Phone, approve: boolean) {
  const [question] = await grownUp.ok('GET /v1/approvals');
  return question && grownUp.call('POST /v1/approvals/:id', { params: { id: question.id }, body: { approve } });
}

type Step = (place: Place) => Promise<{ status: number; body: unknown } | undefined>;

/** Everything that my family gets when somebody does this: the answer, what the phones hear, lists, questions, mails. */
async function gets(place: Place, step: Step): Promise<string> {
  const { me, names } = place;
  let answer: Awaited<ReturnType<Step>>;
  const notices = await noticesOf(world, async () => {
    answer = await step(place);
  });
  await world.settled();
  const mine = [me.kid.id, me.parent.id];
  const all = {
    answer: answer! && [answer.status, answer.body],
    heard: notices.flatMap((n) => {
      if (!('topic' in n)) return [];
      if (n.family) return names.get(n.family) === 'my family' ? [`${n.topic} for all`] : [];
      return n.players!.filter((id) => mine.includes(id)).map((id) => `${n.topic} for ${id}`);
    }),
    friends: await me.kid.ok('GET /v1/friends'),
    questions: await me.parent.ok('GET /v1/approvals'),
    waiting: (await me.parent.ok('GET /v1/me')).pendingApprovals,
    stored: await world.services.friends.stored(world.db, me.kid.id),
    mails: world.mails.filter((m) => m.to === me.parent.email).map((m) => m.subject),
  };
  return JSON.stringify(all, null, 1).replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (id) => {
    if (!names.has(id)) names.set(id, `number ${names.size}`);
    return names.get(id)!;
  });
}

describe('a child who is asked, while the grown-ups on the other side have not agreed yet', () => {
  it('does not see it in the order of the list', async () => {
    const [{ kid }, { kid: secret }] = [await family(world), await family(world)];
    const [first, last] = [await world.parent(), await world.parent()];
    await ask(secret, kid);
    for (const other of [first, secret, last]) {
      world.clock.advance(1_000);
      await ask(kid, other);
    }
    const others = (await kid.ok('GET /v1/friends')).filter((f) => !f.family);
    expect(others.map((f) => f.playerId)).toEqual([first.id, secret.id, last.id]);
  });

  /** Two children do the same at random, and only the first one is asked in secret. Both have to get the same. */
  it.each([1, 2])('gets nothing else that would tell it either (%i)', async (seed) => {
    const rng = new Rng(seed);
    const places = [await place(), await place()] as const;
    const steps: Record<string, Step> = {
      ask: ({ me, other }) => ask(me.kid, other.kid),
      'ask once more': ({ me, other }) => ask(me.kid, other.kid),
      'ask the third one': ({ me, third }) => ask(me.kid, third),
      'be asked by the third one': ({ me, third }) => ask(third, me.kid).then(() => undefined),
      accept: ({ me, other }) => accept(me.kid, other.kid),
      'accept the third one': ({ me, third }) => accept(me.kid, third),
      end: ({ me, other }) => end(me.kid, other.kid),
      'end by a grown-up': ({ me, other }) => end(me.parent, other.kid, { player: me.kid.id }),
      yes: ({ me }) => answerFirst(me.parent, true),
      'yes again': ({ me }) => answerFirst(me.parent, true),
      no: ({ me }) => answerFirst(me.parent, false),
      give: ({ me, other }) => me.kid.call('POST /v1/gifts', { body: { to: other.kid.id, emote: 'wow' } }),
    };
    const secretAt = rng.int(0, 4);
    const did: string[] = [];
    for (let i = 0; i < 16; i++) {
      if (i === secretAt) {
        const heard = await gets(places[0], ({ me, other }) => ask(other.kid, me.kid).then(() => undefined));
        expect(heard).toBe(await gets(places[1], async () => undefined));
      }
      const name = rng.pick(Object.keys(steps));
      did.push(name);
      const asked = await gets(places[0], steps[name]!);
      expect(asked, did.join(', ')).toBe(await gets(places[1], steps[name]!));
      world.clock.advance(rng.pick([1_000, HOUR, DAY, 5 * DAY]));
    }
  });
});

it('a grown-up who is deleted while the answer is on its way changes nothing any more', async () => {
  const [{ parent, kid }, other] = [await family(world), await world.parent()];
  const partner = await world.parent({ familyCode: (await parent.ok('POST /v1/family/invite')).code });
  await ask(kid, other);
  const { id, familyId } = (await questionsOf(world, kid))[0]!;
  await world.db.query('UPDATE accounts SET delete_after = 0 WHERE player_id = $1', [partner.id]);
  expect(await world.services.farewell.deleteDue()).toContain('1 single accounts');
  // the request had been let in before
  const answer = (yes: boolean) => world.services.approvals.answer({ playerId: partner.id, familyId }, id, yes);
  await expect(answer(false)).rejects.toMatchObject({ code: 'notFound' });
  await expect(answer(true)).rejects.toMatchObject({ code: 'emailUnverified' });
  expect(await parent.ok('GET /v1/approvals')).toMatchObject([{ id }]);
});
