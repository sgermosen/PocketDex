/** What becomes of a trade: the end by itself, the last trace after 90 days, the export, and somebody who leaves. */
import { BALANCE, DAY, HOUR } from '@game/core';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { removeExpired, removeOld } from '../../src/jobs/cleaning.ts';
import { rollUpMetrics } from '../../src/jobs/metrics.ts';
import { befriend, confirmAddress, noticesOf, questionsOf, sign } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import {
  answer,
  change,
  creaturesOf,
  good,
  guests,
  leave,
  neighbours,
  nod,
  nodded,
  offer,
  seen,
  shown,
  statusOf,
} from './support.ts';

const { tradeDays } = BALANCE.limits;

let world: World;
beforeEach(async () => {
  world = await startWorld();
});
afterEach(() => world?.close());

const everyFewMinutes = () => removeExpired(world.services.base);
const everyNight = () => removeOld(world.services.base);
const count = async (table: string): Promise<number> =>
  (await world.db.query<{ n: number }>(`SELECT count(*) AS n FROM ${table}`))[0]!.n;

it('what is out of time is written down in silence, and nobody is asked any more', async () => {
  const { one, two } = await neighbours(world);
  const [ada, ben] = [one.kid, two.kid];
  const old = await nodded(world, ada, ben);
  await sign(world, ada);
  world.clock.advance(DAY);
  const [young, waiting] = [await shown(world, ben, ada), await nodded(world, ben, ada)];
  // the job comes three hours late, and the time ran out when it ran out
  world.clock.advance((tradeDays - 1) * DAY + 3 * HOUR);
  const before = await seen(old.id, ada, ben);
  expect(before.status).toBe('expired');

  world.mails.length = 0;
  const heard = await noticesOf(world, async () => {
    expect(await everyFewMinutes()).toMatch(/ 1 trades out of time$/);
    expect(await everyFewMinutes()).toMatch(/ 0 trades out of time$/);
  });
  expect(heard).toEqual([]);
  await world.settled();
  expect(world.mails).toEqual([]);

  // everybody saw it like this already
  expect(await seen(old.id, ada, ben)).toEqual(before);
  expect(
    await world.db.query('SELECT status, ended_at - expires_at AS late FROM trades WHERE id = $1', [old.id]),
  ).toEqual([{ status: 'expired', late: 0 }]);
  // and nothing else was touched
  expect(await statusOf(young.id, ada, ben)).toBe('answered');
  expect(await statusOf(waiting.id, ada, ben)).toBe('waitingParent');
  for (const kid of [ada, ben]) expect(await questionsOf(world, kid)).toHaveLength(1);
});

// the embedded database has one connection, so nobody can ever be busy there
it.runIf(process.env['TEST_DATABASE_URL'])('the job goes past a table where somebody is busy', async () => {
  const { one, two } = await neighbours(world);
  const [busy, quiet] = [await nodded(world, one.kid, two.kid), await nodded(world, two.kid, one.kid)];
  world.clock.advance(tradeDays * DAY);
  let held = (): void => {};
  let leaves = (): void => {};
  const isHeld = new Promise<void>((resolve) => {
    held = resolve;
  });
  const hasLeft = new Promise<void>((resolve) => {
    leaves = resolve;
  });
  const somebody = world.db.tx(async (t) => {
    await t.query('SELECT 1 FROM trades WHERE id = $1 FOR UPDATE', [busy.id]);
    held();
    await hasLeft;
  });
  await isHeld;
  const said = await everyFewMinutes().finally(leaves);
  await somebody;
  expect(said).toMatch(/ 1 trades out of time$/);
  const statusInTheTable = async (id: string) =>
    (await world.db.query<{ status: string }>('SELECT status FROM trades WHERE id = $1', [id]))[0]!.status;
  expect([await statusInTheTable(busy.id), await statusInTheTable(quiet.id)]).toEqual(['waitingParent', 'expired']);
  expect(await everyFewMinutes()).toMatch(/ 1 trades out of time$/);
  expect(await count("approvals WHERE kind = 'trade'")).toBe(0);
});

it('is one trade in the numbers of the day, also when nobody has played', async () => {
  const [mia, tom] = [await world.parent(), await world.parent()];
  await befriend(world, mia, tom);
  const { id } = await nodded(world, mia, tom);
  expect(await statusOf(id, mia, tom)).toBe('done');
  await good(leave(mia, (await shown(world, mia, tom)).id));
  await rollUpMetrics(world.services.base);
  const days = await world.db.query('SELECT day, trades FROM metrics_days WHERE trades > 0');
  expect(days).toEqual([{ day: '2027-03-10', trades: 1 }]);
});

it('ninety days after the end nothing is left of a trade, and those that are not over stay', async () => {
  const { one, two } = await neighbours(world);
  const [ada, ben] = [one.kid, two.kid];
  await nodded(world, ada, ben);
  await sign(world, ada);
  await sign(world, ben);
  await good(leave(ben, (await shown(world, ada, ben)).id));
  await shown(world, ada, ben);
  world.clock.advance(tradeDays * DAY);
  await everyFewMinutes();
  expect(await count('trades')).toBe(3);

  // two have ended on the first day and one a week later
  world.clock.advance((90 - tradeDays) * DAY);
  expect(await everyNight()).toMatch(/, 0 trades, /);
  world.clock.advance(1);
  expect(await everyNight()).toMatch(/, 2 trades, /);
  expect(await count("approvals WHERE kind = 'trade'")).toBe(0);
  world.clock.advance(tradeDays * DAY);
  expect(await everyNight()).toMatch(/, 1 trades, /);
  expect(await count('trades')).toBe(0);
});

it('is in the export of the family: what lay there, without anything that was not shown', async () => {
  const { one, two } = await neighbours(world);
  const [ada, ben] = [one.kid, two.kid];
  await two.parent.ok('PATCH /v1/family', { body: { name: 'Quagga456' } });
  const [[give], [get]] = [await guests(world, ada, 'soxolo'), await guests(world, ben, 'fortling')];
  await ben.play({ type: 'creature.rename', uid: get!, nickname: 'Zebra123' });
  await change(world, ada, give!, { level: 3 });
  const { id } = await good(offer(ada, ben, give!, { wants: 'fortling' }));
  // somebody else lay there for a moment, and only the own family is told
  const [other] = await guests(world, ben, 'blanketeer');
  for (const uid of [other!, get!]) await good(answer(ben, id, uid));
  await good(nod(ada, id, get!));
  await good(nod(ben, id, give!));
  await sign(world, ada);
  await sign(world, ben);
  world.clock.advance(DAY);
  const [another] = await guests(world, ben, 'soxolo');
  await good(offer(ben, ada, another!));

  const read = async (parent: Phone, kid: Phone) => {
    const { players } = (await parent.ok('GET /v1/account/export')) as { players: Array<Record<string, unknown>> };
    return players.find(({ playerId }) => playerId === kid.id)!.trades as Array<Record<string, unknown>>;
  };
  const [soxolo, fortling] = [
    { speciesId: 'soxolo', level: 3, prismatic: false, size: 'normal', metRealm: expect.any(String) },
    { speciesId: 'fortling', level: 1, prismatic: false, size: 'normal', metRealm: expect.any(String) },
  ];
  const time = expect.stringMatching(/^2027-03-1\dT/);
  const [first, second] = ['2027-03-10', '2027-03-11'];
  const done = { nodded: true, status: 'done', endedOn: first, movedOn: first };
  const open = { nodded: false, status: 'open', endedOn: null, movedOn: null };
  expect(await read(one.parent, ada)).toEqual([
    { with: 'Brave Marmot', day: first, beganAt: time, wishedFor: 'fortling', gave: soxolo, got: fortling, ...done },
    // that the other child was there on this day is what the screen says, too. At what time is not in here
    { with: 'Brave Marmot', day: second, showed: [], gave: null, got: { ...soxolo, level: 1 }, ...open },
  ]);
  expect(await read(two.parent, ben)).toEqual([
    { with: 'Brave Marmot', day: first, showed: ['blanketeer', 'fortling'], gave: fortling, got: soxolo, ...done },
    {
      with: 'Brave Marmot',
      day: second,
      beganAt: time,
      wishedFor: null,
      gave: { ...soxolo, level: 1 },
      got: null,
      ...open,
    },
  ]);
  const text = JSON.stringify(await one.parent.ok('GET /v1/account/export'));
  for (const word of ['Zebra123', 'Quagga456', 'blanketeer', get!]) expect(text).not.toContain(word);
});

it('goes with either of the two, and the other family is not asked about it any more', async () => {
  const { one, two } = await neighbours(world);
  const [ada, ben] = [one.kid, two.kid];
  const { get } = await nodded(world, ada, ben);
  expect(await two.parent.ok('GET /v1/approvals')).toHaveLength(1);
  await confirmAddress(world, one.parent);
  await one.parent.ok('DELETE /v1/family/players/:id', {
    params: { id: ada.id },
    body: { password: one.parent.password },
  });
  expect(await count('trades')).toBe(0);
  expect(await ben.ok('GET /v1/trades')).toEqual([]);
  expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);
  expect((await two.parent.ok('GET /v1/me')).pendingApprovals).toBe(0);
  // nobody has moved, and the friend is free to show it to somebody else
  expect(Object.keys(await creaturesOf(ben))).toContain(get);
  await good(offer(ben, two.parent, get));

  // no foreign key leads from the question to the trade: the job finds it
  const [question] = await questionsOf(world, ben);
  const late = await two.parent.call('POST /v1/approvals/:id', {
    params: { id: question!.id },
    body: { approve: true },
  });
  expect(late.error).toBe('notFound');
  await everyFewMinutes();
  expect(await questionsOf(world, ben)).toEqual([]);
});
