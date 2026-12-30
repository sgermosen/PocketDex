/** What the support team gives: small things alone, large ones with a second person, and never by a way around. */
import { randomUUID } from 'node:crypto';
import type { Grant } from '@game/core';
import { BALANCE, DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compareLedger } from '../../src/services/ledger.ts';
import { noticesOf } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { Colleague } from '../support/staff.ts';
import { colleague } from '../support/staff.ts';
import { untilOthersWait, watchCircles, whileChanging } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { change, office, signInAgain, statuses } from './support.ts';

const { items, amount } = BALANCE.support;
const REASON = 'Lost on the way home';
const buttons = (n: number): Grant[] => [{ type: 'buttons', amount: n }];

let world: World;
let mia: Colleague;
let tom: Colleague;
let boss: Colleague;
beforeAll(async () => {
  world = await startWorld();
  mia = await colleague(world, 'support');
  tom = await colleague(world, 'support');
  boss = await colleague(world, 'owner');
});
afterAll(() => world?.close());

const give = (to: { id: string }, grants: Grant[], who = mia, reason = REASON) =>
  who.phone.call('POST /admin/api/players/:id/grant', { params: { id: to.id }, body: { grants, reason } });
const decide = (id: string, approve: boolean, who = tom) =>
  who.phone.call('POST /admin/api/grants/:id', { params: { id }, body: { approve } });
const stateOf = async (phone: Phone) => (await phone.ok('GET /v1/player')).state;
const walletOf = async (phone: Phone) => (await stateOf(phone)).wallet.buttons;
/** Requests for this player, as the page of the grants shows them. */
const waitingFor = async ({ id }: { id: string }) =>
  (await tom.phone.ok('GET /admin/api/grants')).filter((g) => g.playerId === id);
/** Asks for something large and says under which number it waits. */
async function ask(to: Phone, grants: Grant[] = [{ type: 'pot' }], who = mia): Promise<string> {
  expect((await give(to, grants, who)).body).toEqual({ status: 'pending' });
  return (await waitingFor(to))[0]!.id;
}
const linesAbout = (target: string) =>
  world.db.query<{ staff_id: string; action: string; detail: { reason: string; requestedBy?: string } }>(
    'SELECT staff_id, action, detail FROM audit WHERE target = $1 ORDER BY id',
    [target],
  );
/** What somebody owns is what the books say, whatever was tried. */
const booksAgree = async (phone: Phone): Promise<void> =>
  expect(await compareLedger(world.db, phone.id, await stateOf(phone))).toEqual([]);

describe('something small', () => {
  it('arrives at once, with its reason in the books and in the log', async () => {
    const parent = await world.parent();
    const before = await stateOf(parent);
    const grants: Grant[] = [
      { type: 'item', id: 'popcorn', qty: items },
      ...(['buttons', 'thread', 'light', 'xp'] as const).map((type) => ({ type, amount: 20 })),
    ];
    const heard = await noticesOf(world, async () => {
      expect(await give(parent, grants)).toMatchObject({ status: 200, body: { status: 'granted' } });
    });
    // the phone in front of the family shows it without being asked
    expect(heard).toEqual([{ topic: 'state', players: [parent.id] }]);
    const after = await stateOf(parent);
    expect(after.wallet.buttons).toBe(before.wallet.buttons + 20);
    expect(after.bag['popcorn']).toBe((before.bag['popcorn'] ?? 0) + items);
    expect(
      await world.db.query('SELECT currency, delta FROM ledger WHERE player_id = $1 AND reason = $2 ORDER BY id', [
        parent.id,
        `support:${REASON}`,
      ]),
    ).toEqual(expect.arrayContaining([{ currency: 'buttons', delta: 20 }]));
    expect(await linesAbout(parent.id)).toEqual([
      { staff_id: mia.id, action: 'player.grant', detail: { grants, reason: REASON, status: 'granted' } },
    ]);
    expect(await waitingFor(parent)).toEqual([]);
    await booksAgree(parent);
  });

  it('also arrives while somebody is paused', async () => {
    const parent = await world.parent();
    const before = await walletOf(parent);
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [parent.id]);
    expect((await give(parent, buttons(5))).body).toEqual({ status: 'granted' });
    await world.db.query('UPDATE players SET suspended = FALSE WHERE id = $1', [parent.id]);
    expect(await walletOf(parent)).toBe(before + 5);
  });

  it('is refused when the rules do not know it, and nothing is written down', async () => {
    const parent = await world.parent();
    const { rev } = await parent.ok('GET /v1/player');
    const wrong: Grant[][] = [
      [{ type: 'item', id: 'no-such-thing', qty: 1 }],
      [{ type: 'item', id: '\u0000', qty: 1 }],
      [{ type: 'item', id: '__proto__', qty: 1 }],
      [...buttons(5), { type: 'creature', speciesId: 'nobody' }],
      [{ type: 'cosmetic', id: 'crown' }],
      [{ type: 'seed', speciesId: '\ud83d', meters: 100 }],
      [{ type: 'meet', speciesId: 'popcorn' }],
    ];
    for (const grants of wrong)
      expect(await give(parent, grants), JSON.stringify(grants)).toMatchObject({
        status: 400,
        error: 'invalid',
        body: { message: expect.stringMatching(/^Unknown/) },
      });
    expect((await parent.ok('GET /v1/player')).rev).toBe(rev);
    expect([await linesAbout(parent.id), await waitingFor(parent)]).toEqual([[], []]);
    expect(await give({ id: randomUUID() }, buttons(1))).toMatchObject({ status: 404, error: 'notFound' });
  });
});

describe('something large', () => {
  const large: Grant[][] = [
    [{ type: 'item', id: 'popcorn', qty: items + 1 }],
    [
      { type: 'item', id: 'popcorn', qty: items },
      { type: 'item', id: 'warm-milk', qty: 1 },
    ],
    buttons(amount + 1),
    [...buttons(amount), ...buttons(1)],
    [{ type: 'creature', speciesId: 'snoozle' }],
    [{ type: 'meet', speciesId: 'snoozle' }],
    [{ type: 'seed', speciesId: 'snoozle', meters: 1 }],
    [{ type: 'item', id: 'seed-grand', qty: 1 }],
    [{ type: 'cosmetic', id: 'hat-sun' }],
    [{ type: 'pot' }],
    [{ type: 'pass', days: 1 }],
  ];
  it.each(large)('waits for a second person: %o', async (...grants) => {
    const looks = [...world.services.live.content.cosmeticById.keys()];
    const real = grants.map((g) => (g.type === 'cosmetic' ? { ...g, id: looks[0]! } : g));
    const parent = await world.parent();
    const before = await parent.ok('GET /v1/player');
    expect((await give(parent, real)).body).toEqual({ status: 'pending' });
    expect(await parent.ok('GET /v1/player')).toEqual(before);
    expect(await waitingFor(parent)).toEqual([
      {
        id: expect.any(String),
        playerId: parent.id,
        requestedBy: mia.email,
        createdAt: world.clock.now(),
        grants: real,
        reason: REASON,
      },
    ]);
    const [request] = await waitingFor(parent);
    expect((await decide(request!.id, true)).body).toEqual({ ok: true });
    expect((await parent.ok('GET /v1/player')).rev).toBe(before.rev + 1);
    expect(await waitingFor(parent)).toEqual([]);
    expect((await linesAbout(parent.id)).map((l) => [l.staff_id, l.action, l.detail])).toEqual([
      [mia.id, 'player.grant', { grants: real, reason: REASON, status: 'pending' }],
      [tom.id, 'grant.approve', { grants: real, reason: REASON, requestedBy: mia.id }],
    ]);
    await booksAgree(parent);
  });

  it('is shown newest first, and the log names both colleagues', async () => {
    const parent = await world.parent();
    const first = await ask(parent);
    world.clock.advance(1_000);
    const second = await ask(parent, buttons(5_000), tom);
    expect((await waitingFor(parent)).map((g) => [g.id, g.requestedBy])).toEqual([
      [second, tom.email],
      [first, mia.email],
    ]);
    await decide(second, false, mia);
    const { rows } = await boss.phone.ok('GET /admin/api/audit');
    expect(rows[0]).toMatchObject({
      actor: mia.email,
      action: 'grant.reject',
      target: parent.id,
      detail: { requestedBy: tom.email },
    });
  });
});

describe('small pieces of something large', () => {
  it('are small together or not at all, whoever of the team gives them', () =>
    office(async ({ clock, ...own }) => {
      const [ada, ben] = [await colleague({ clock, ...own }, 'support'), await colleague({ clock, ...own }, 'support')];
      const parent = await own.parent();
      const before = await walletOf(parent);
      const said = async (who: Colleague, grants: Grant[]) => (await give(parent, grants, who)).body.status;
      const start = clock.now();
      expect(await said(ada, buttons(amount - 100))).toBe('granted');
      clock.advance(HOUR);
      expect(await said(ben, buttons(100))).toBe('granted');
      expect(await said(ada, buttons(1))).toBe('pending');
      expect(await said(ben, buttons(1))).toBe('pending');
      // another kind has its own measure
      expect(await said(ada, [{ type: 'thread', amount }])).toBe('granted');
      expect(await walletOf(parent)).toBe(before + amount);

      // a session lasts a working day, and a gift counts for a whole one
      clock.set(start + BALANCE.support.hours * HOUR - 60_000);
      await signInAgain(ada);
      clock.set(start + BALANCE.support.hours * HOUR - 1);
      expect(await said(ada, buttons(amount - 100))).toBe('pending');
      clock.advance(1);
      expect(await said(ada, buttons(amount - 100 + 1))).toBe('pending');
      expect(await said(ada, buttons(amount - 100))).toBe('granted');
      expect(await walletOf(parent)).toBe(before + 2 * amount - 100);
      expect(await compareLedger(own.db, parent.id, await stateOf(parent))).toEqual([]);
    }));

  it('do not count when a second person has looked at them', async () => {
    const parent = await world.parent();
    await decide(await ask(parent, buttons(5_000)), true);
    await decide(await ask(parent, buttons(3_000)), false);
    await ask(parent, buttons(2_000));
    expect((await give(parent, buttons(amount))).body.status).toBe('granted');
  });

  it('do not count for somebody else', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    for (const phone of [parent, kid]) expect((await give(phone, buttons(amount))).body.status).toBe('granted');
  });

  it('at the same moment are counted one after the other', async () => {
    const parent = await world.parent();
    const before = await walletOf(parent);
    const answers = await Promise.all(
      Array.from({ length: 20 }, (_, i) => give(parent, buttons(amount / 10), i % 2 ? mia : tom)),
    );
    const said = answers.map((a) => a.body.status);
    expect(said.filter((s) => s === 'granted')).toHaveLength(10);
    expect(said.filter((s) => s === 'pending')).toHaveLength(10);
    expect(await walletOf(parent)).toBe(before + amount);
    expect(await waitingFor(parent)).toHaveLength(10);
    await booksAgree(parent);
  });
});

describe('the second person', () => {
  it('is never the one who has asked, whatever the role', async () => {
    const parent = await world.parent();
    const before = await parent.ok('GET /v1/player');
    for (const who of [mia, boss]) {
      const id = await ask(parent, [{ type: 'creature', speciesId: 'snoozle' }], who);
      expect(await decide(id, true, who)).toMatchObject({
        status: 403,
        error: 'forbidden',
        body: { message: 'A second person has to approve this' },
      });
      expect(await decide(id.toUpperCase(), true, who)).toMatchObject({ status: 403 });
      expect((await waitingFor(parent)).map((g) => g.id)).toEqual([id]);
      // but taking it back is allowed
      expect((await decide(id, false, who)).status).toBe(200);
      expect(await waitingFor(parent)).toEqual([]);
      expect((await linesAbout(parent.id)).at(-1)).toMatchObject({ staff_id: who.id, action: 'grant.reject' });
    }
    expect(await parent.ok('GET /v1/player')).toEqual(before);
    expect((await linesAbout(parent.id)).map((l) => l.action)).not.toContain('grant.approve');
  });

  it('is still somebody else after the first one has got a new role, a new password or no account', async () => {
    const parent = await world.parent();
    const eve = await colleague(world, 'support');
    const id = await ask(parent, buttons(1_000), eve);
    await change(boss, eve.id, { role: 'owner' });
    await signInAgain(eve);
    expect(await decide(id, true, eve)).toMatchObject({ status: 403, error: 'forbidden' });
    await change(boss, eve.id, { disabled: true });
    expect((await waitingFor(parent))[0]!.requestedBy).toBe(eve.email);
    expect((await decide(id, true)).status).toBe(200);
  });

  it('decides once, also when several do it at the same moment', async () => {
    const parent = await world.parent();
    const before = await walletOf(parent);
    const yes = await ask(parent, buttons(1_000));
    const twice = await Promise.all([decide(yes, true, tom), decide(yes, true, boss), decide(yes, true, tom)]);
    expect(statuses(twice)).toEqual([200, 404, 404]);
    expect(await walletOf(parent)).toBe(before + 1_000);

    const both = await ask(parent, buttons(1_000));
    const answers = await Promise.all([decide(both, true, tom), decide(both, false, boss), decide(both, false, mia)]);
    expect(statuses(answers)).toEqual([200, 404, 404]);
    const [last] = (await linesAbout(parent.id)).slice(-1);
    expect(last!.action).toBe(answers[0]!.status === 200 ? 'grant.approve' : 'grant.reject');
    expect(await walletOf(parent)).toBe(before + (answers[0]!.status === 200 ? 2_000 : 1_000));
    expect(await decide(both, true)).toMatchObject({
      status: 404,
      error: 'notFound',
      body: { message: 'Somebody has decided about this already' },
    });
    await booksAgree(parent);
  });

  it('comes too late for a player who is just leaving', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const id = await ask(kid, buttons(1_000));
    // as services/farewell.ts does it: the ledger lets nobody go by mistake
    const leave = `WITH erase AS (SELECT set_config('game.erase', 'on', TRUE)) DELETE FROM players USING erase WHERE id = $1`;
    await whileChanging(world.db, [leave, [kid.id]], async () => {
      expect(await decide(id, true)).toMatchObject({ status: 404, error: 'notFound' });
    });
    expect(await decide(id, false)).toMatchObject({ status: 404 });
    expect(await decide(randomUUID(), true)).toMatchObject({ status: 404 });
    expect((await linesAbout(kid.id)).map((l) => l.action)).toEqual(['player.grant']);
  });

  it('never waits in a circle with a family that is just leaving', async () => {
    const parent = await world.parent();
    const id = await ask(parent, buttons(1_000));
    const { family } = await parent.ok('GET /v1/me');
    let held = (): void => {};
    const isHeld = new Promise<void>((resolve) => {
      held = resolve;
    });
    const circles = watchCircles(world.db);
    const leaving = world.db.tx(async (t) => {
      // the first thing that eraseFamily does with the players, and the requests go with them
      await t.query('SELECT 1 FROM players WHERE family_id = $1 ORDER BY id FOR UPDATE', [family.id]);
      held();
      await untilOthersWait(world.db, t);
      await world.services.farewell.eraseFamily(t, family.id);
    });
    await isHeld;
    const [answer] = await Promise.all([decide(id, true), leaving]);
    expect(circles()).toBe(0);
    expect(answer).toMatchObject({ status: 404, error: 'notFound' });
    expect((await linesAbout(parent.id)).map((l) => l.action)).toEqual(['player.grant']);
  });

  it('hears what the rules refuse now, and the request goes on waiting', async () => {
    const parent = await world.parent();
    const before = await parent.ok('GET /v1/player');
    const id = await ask(parent, [...buttons(1_000), { type: 'item', id: 'popcorn', qty: 1 }]);
    // as if a new version of the content had no popcorn any more
    await world.db.query('UPDATE pending_grants SET grants = $2 WHERE id = $1', [
      id,
      JSON.stringify([...buttons(1_000), { type: 'item', id: 'pop-corn', qty: 1 }]),
    ]);
    expect(await decide(id, true)).toMatchObject({
      status: 400,
      error: 'invalid',
      body: { message: 'Unknown item' },
    });
    expect(await parent.ok('GET /v1/player')).toEqual(before);
    expect(await waitingFor(parent)).toHaveLength(1);
    expect((await linesAbout(parent.id)).map((l) => l.action)).toEqual(['player.grant']);
    expect((await decide(id, false)).status).toBe(200);
  });
});

it('a day has as many hours as the rule thinks', () => {
  expect(BALANCE.support.hours * HOUR).toBe(DAY);
});
